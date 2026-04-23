const std = @import("std");
const httpz = @import("httpz");
const zqlite = @import("zqlite");
const Database = @import("database.zig").Database;

pub const App = struct {
    db: *Database,
    allocator: std.mem.Allocator,
    admin_token: []const u8,
    event_count: std.atomic.Value(u64) = std.atomic.Value(u64).init(0),

    pub fn notFound(_: *App, _: *httpz.Request, res: *httpz.Response) !void {
        res.status = 404;
        res.body = "{\"error\":\"Not Found\"}";
        res.content_type = .JSON;
    }

    pub fn uncaughtError(_: *App, _: *httpz.Request, res: *httpz.Response, _: anyerror) void {
        res.status = 500;
        res.body = "{\"error\":\"Internal Server Error\"}";
        res.content_type = .JSON;
    }

    pub fn checkAdminAuth(self: *App, req: *httpz.Request, res: *httpz.Response) !bool {
        // Allow if query has token
        const query = try req.query();
        if (query.get("token")) |token| {
            if (std.mem.eql(u8, token, self.admin_token)) {
                return true;
            }
        }
        
        // Allow if cookie has token
        const cookies = req.cookies();
        if (cookies.get("admin_token")) |cookie_token| {
            if (std.mem.eql(u8, cookie_token, self.admin_token)) {
                return true;
            }
        }
        
        // Block
        res.status = 403;
        res.body = "Forbidden - Admin Access Only";
        return false;
    }
};

// ============================================================
// Static file handlers (embedded at compile time)
// ============================================================

const page_html =
    \\<!doctype html>
    \\<html lang="th">
    \\<head>
    \\<meta charset="UTF-8">
    \\<meta name="viewport" content="width=device-width, initial-scale=1.0">
    \\<title>PhotoTime</title>
    \\<link rel="stylesheet" href="/assets/style.css">
    \\</head>
    \\<body>
    \\<div id="root"></div>
    \\<script type="module" src="/assets/app.js"></script>
    \\</body>
    \\</html>
;

fn serveIndex(_: *App, _: *httpz.Request, res: *httpz.Response) !void {
    res.content_type = .HTML;
    res.body = page_html;
}

fn serveAdmin(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    
    // Set cookie if accessing via token query
    res.header("Set-Cookie", try std.fmt.allocPrint(res.arena, "admin_token={s}; Path=/; HttpOnly; SameSite=Strict", .{app.admin_token}));
    
    res.content_type = .HTML;
    res.body = page_html;
}

fn serveReactJs(_: *App, _: *httpz.Request, res: *httpz.Response) !void {
    res.content_type = .JS;
    res.body = @embedFile("web_dist/assets/app.js");
}

fn serveReactCss(_: *App, _: *httpz.Request, res: *httpz.Response) !void {
    res.content_type = .CSS;
    res.body = @embedFile("web_dist/assets/style.css");
}

// ============================================================
// Photo file handler (served from disk)
// ============================================================

fn servePhoto(_: *App, req: *httpz.Request, res: *httpz.Response) !void {
    const path = req.url.path;
    const filename = if (std.mem.lastIndexOfScalar(u8, path, '/')) |idx|
        path[idx + 1 ..]
    else
        path;

    if (filename.len == 0) {
        res.status = 404;
        return;
    }

    var path_buf: [512]u8 = undefined;
    const full_path = std.fmt.bufPrint(&path_buf, "data/photos/{s}", .{filename}) catch {
        res.status = 404;
        return;
    };

    const file = std.fs.cwd().openFile(full_path, .{}) catch {
        res.status = 404;
        return;
    };
    defer file.close();

    const content = file.readToEndAlloc(res.arena, 10 * 1024 * 1024) catch {
        res.status = 500;
        return;
    };

    if (std.mem.endsWith(u8, filename, ".webp")) {
        res.header("Content-Type", "image/webp");
    } else if (std.mem.endsWith(u8, filename, ".png")) {
        res.header("Content-Type", "image/png");
    } else {
        res.content_type = .JPG;
    }
    res.body = content;
}

// ============================================================
// API: Employees
// ============================================================

fn getEmployees(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    var rows = try app.db.conn.rows(
        "SELECT id, name, employee_code, department FROM employees ORDER BY name",
        .{},
    );
    defer rows.deinit();

    var parts = std.ArrayListUnmanaged(u8){};
    try parts.appendSlice(res.arena, "{\"employees\":[");

    var first = true;
    while (rows.next()) |row| {
        if (!first) try parts.appendSlice(res.arena, ",");
        first = false;
        const entry = try std.fmt.allocPrint(res.arena,
            "{{\"id\":{d},\"name\":\"{s}\",\"employee_code\":\"{s}\",\"department\":\"{s}\"}}",
            .{ row.int(0), row.text(1), row.text(2), row.text(3) },
        );
        try parts.appendSlice(res.arena, entry);
    }
    if (rows.err) |err| return err;

    try parts.appendSlice(res.arena, "]}");
    res.body = parts.items;
}

fn getPublicEmployees(app: *App, _: *httpz.Request, res: *httpz.Response) !void {
    res.content_type = .JSON;

    var rows = try app.db.conn.rows(
        "SELECT id, name, employee_code, department FROM employees ORDER BY name",
        .{},
    );
    defer rows.deinit();

    var parts = std.ArrayListUnmanaged(u8){};
    try parts.appendSlice(res.arena, "{\"employees\":[");

    var first = true;
    while (rows.next()) |row| {
        if (!first) try parts.appendSlice(res.arena, ",");
        first = false;
        const entry = try std.fmt.allocPrint(res.arena,
            "{{\"id\":{d},\"name\":\"{s}\",\"employee_code\":\"{s}\",\"department\":\"{s}\"}}",
            .{ row.int(0), row.text(1), row.text(2), row.text(3) },
        );
        try parts.appendSlice(res.arena, entry);
    }
    if (rows.err) |err| return err;

    try parts.appendSlice(res.arena, "]}");
    res.body = parts.items;
}

fn addEmployee(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    const body = req.body() orelse {
        res.status = 400;
        res.body = "{\"error\":\"ต้องส่งข้อมูล\"}";
        return;
    };

    const parsed = std.json.parseFromSlice(struct {
        name: []const u8,
        employee_code: []const u8,
        department: []const u8 = "",
    }, res.arena, body, .{}) catch {
        res.status = 400;
        res.body = "{\"error\":\"JSON ไม่ถูกต้อง\"}";
        return;
    };
    const data = parsed.value;

    app.db.conn.exec(
        "INSERT INTO employees (name, employee_code, department) VALUES (?1, ?2, ?3)",
        .{ data.name, data.employee_code, data.department },
    ) catch {
        res.status = 409;
        res.body = "{\"error\":\"รหัสพนักงานซ้ำ\"}";
        return;
    };

    const id = app.db.conn.lastInsertedRowId();
    res.body = try std.fmt.allocPrint(res.arena, "{{\"success\":true,\"id\":{d}}}", .{id});
}

fn deleteEmployee(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    const body = req.body() orelse {
        res.status = 400;
        res.body = "{\"error\":\"ต้องส่งข้อมูล\"}";
        return;
    };

    const parsed = std.json.parseFromSlice(struct { id: i64 }, res.arena, body, .{}) catch {
        res.status = 400;
        res.body = "{\"error\":\"JSON ไม่ถูกต้อง\"}";
        return;
    };

    const emp_id = parsed.value.id;

    // 1. Get all photo paths for this employee to delete files
    var rows = try app.db.conn.rows("SELECT photo_path FROM checkins WHERE employee_id = ?1", .{emp_id});
    while (rows.next()) |row| {
        const photo_path = row.text(0);
        if (photo_path.len > 0) {
            const full_path = std.fmt.allocPrint(res.arena, "data/photos/{s}", .{photo_path}) catch continue;
            std.fs.cwd().deleteFile(full_path) catch {};
        }
    }
    rows.deinit();

    // 2. Delete check-ins
    app.db.conn.exec("DELETE FROM checkins WHERE employee_id = ?1", .{emp_id}) catch {};

    // 3. Delete employee
    app.db.conn.exec("DELETE FROM employees WHERE id = ?1", .{emp_id}) catch {
        res.status = 500;
        res.body = "{\"error\":\"ลบไม่สำเร็จ\"}";
        return;
    };

    res.body = "{\"success\":true}";
}

fn updateEmployee(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;
    const body = req.body() orelse {
        res.status = 400;
        res.body = "{\"error\":\"ต้องส่งข้อมูล\"}";
        return;
    };
    const parsed = std.json.parseFromSlice(struct {
        id: i64,
        name: []const u8,
        employee_code: []const u8,
        department: []const u8 = "",
    }, res.arena, body, .{}) catch {
        res.status = 400;
        res.body = "{\"error\":\"JSON ไม่ถูกต้อง\"}";
        return;
    };
    const data = parsed.value;
    app.db.conn.exec(
        "UPDATE employees SET name=?1, employee_code=?2, department=?3 WHERE id=?4",
        .{ data.name, data.employee_code, data.department, data.id },
    ) catch {
        res.status = 500;
        res.body = "{\"error\":\"แก้ไขไม่สำเร็จ\"}";
        return;
    };
    res.body = "{\"success\":true}";
}

// ============================================================
// API: Check-in
// ============================================================

fn addCheckin(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    res.content_type = .JSON;

    const body = req.body() orelse {
        res.status = 400;
        res.body = "{\"error\":\"ต้องส่งข้อมูล\"}";
        return;
    };

    const parsed = std.json.parseFromSlice(struct {
        employee_id: i64,
        photo: []const u8 = "",
        check_type: []const u8 = "in",
    }, res.arena, body, .{}) catch {
        res.status = 400;
        res.body = "{\"error\":\"JSON ไม่ถูกต้อง\"}";
        return;
    };
    const data = parsed.value;

    // Save photo if provided
    var photo_filename: []const u8 = "";

    if (data.photo.len > 0) {
        // Extract base64 data after "data:image/...;base64,"
        const base64_data = if (std.mem.indexOf(u8, data.photo, "base64,")) |idx|
            data.photo[idx + 7 ..]
        else
            data.photo;

        var ext: []const u8 = ".jpg";
        if (std.mem.indexOf(u8, data.photo, "image/webp") != null) {
            ext = ".webp";
        } else if (std.mem.indexOf(u8, data.photo, "image/png") != null) {
            ext = ".png";
        }

        // Generate filename
        const timestamp = std.time.timestamp();
        const fname = try std.fmt.allocPrint(res.arena, "{d}_{d}{s}", .{ data.employee_id, timestamp, ext });
        photo_filename = fname;
        const full_path = try std.fmt.allocPrint(res.arena, "data/photos/{s}", .{fname});

        // Calculate exact length 
        var padding: usize = 0;
        if (base64_data.len > 0 and base64_data[base64_data.len - 1] == '=') padding += 1;
        if (base64_data.len > 1 and base64_data[base64_data.len - 2] == '=') padding += 1;
        const exact_len = (base64_data.len / 4) * 3 - padding;
        
        const decoded = try res.arena.alloc(u8, exact_len);
        std.base64.standard.Decoder.decode(decoded, base64_data) catch {
            res.status = 400;
            res.body = "{\"error\":\"รูปภาพ base64 ไม่ถูกต้อง\"}";
            return;
        };

        // Write file
        const file = std.fs.cwd().createFile(full_path, .{}) catch {
            res.status = 500;
            res.body = "{\"error\":\"บันทึกรูปไม่ได้\"}";
            return;
        };
        defer file.close();
        file.writeAll(decoded) catch {
            res.status = 500;
            res.body = "{\"error\":\"เขียนไฟล์ไม่ได้\"}";
            return;
        };
    }

    // Calculate if late
    var is_late: i64 = 0;
    if (std.mem.eql(u8, data.check_type, "in")) {
        is_late = calculateLate(app);
    }

    app.db.conn.exec(
        "INSERT INTO checkins (employee_id, photo_path, check_type, is_late, source) VALUES (?1, ?2, ?3, ?4, 'mobile')",
        .{ data.employee_id, photo_filename, data.check_type, is_late },
    ) catch {
        res.status = 500;
        res.body = "{\"error\":\"บันทึกไม่สำเร็จ\"}";
        return;
    };

    if (is_late == 1) {
        res.body = "{\"success\":true,\"is_late\":true}";
    } else {
        res.body = "{\"success\":true,\"is_late\":false}";
    }

    // Trigger SSE event
    _ = app.event_count.fetchAdd(1, .monotonic);
}

fn calculateLate(app: *App) i64 {
    const row = app.db.conn.row(
        "SELECT value FROM settings WHERE key = 'work_start_time'",
        .{},
    ) catch return 0;

    if (row) |r| {
        defer r.deinit();
        const start_time_str = r.text(0);

        const now = std.time.timestamp();
        const epoch_secs: u64 = @intCast(now);
        const day_secs = @mod(epoch_secs + 7 * 3600, 86400);
        const current_hour = day_secs / 3600;
        const current_min = (day_secs % 3600) / 60;

        if (start_time_str.len >= 5) {
            const start_hour = std.fmt.parseInt(u64, start_time_str[0..2], 10) catch return 0;
            const start_min = std.fmt.parseInt(u64, start_time_str[3..5], 10) catch return 0;

            const current_total = current_hour * 60 + current_min;
            const start_total = start_hour * 60 + start_min;

            var threshold: u64 = 15;
            const thresh_row = app.db.conn.row(
                "SELECT value FROM settings WHERE key = 'late_threshold_minutes'",
                .{},
            ) catch return 0;
            if (thresh_row) |tr| {
                defer tr.deinit();
                threshold = std.fmt.parseInt(u64, tr.text(0), 10) catch 15;
            }

            if (current_total > start_total + threshold) {
                return 1;
            }
        }
    }
    return 0;
}

fn getCheckins(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    res.content_type = .JSON;

    const query = try req.query();
    const date = query.get("date") orelse "";

    var rows: zqlite.Rows = undefined;
    if (date.len > 0) {
        rows = try app.db.conn.rows(
            \\SELECT c.id, e.name, c.check_type, c.timestamp, c.is_late, c.photo_path, c.source
            \\FROM checkins c JOIN employees e ON c.employee_id = e.id
            \\WHERE date(c.timestamp) = ?1
            \\ORDER BY c.timestamp DESC
        , .{date});
    } else {
        rows = try app.db.conn.rows(
            \\SELECT c.id, e.name, c.check_type, c.timestamp, c.is_late, c.photo_path, c.source
            \\FROM checkins c JOIN employees e ON c.employee_id = e.id
            \\WHERE date(c.timestamp) = date('now','localtime')
            \\ORDER BY c.timestamp DESC
        , .{});
    }
    defer rows.deinit();

    var parts = std.ArrayListUnmanaged(u8){};
    try parts.appendSlice(res.arena, "{\"checkins\":[");

    var first = true;
    while (rows.next()) |row| {
        if (!first) try parts.appendSlice(res.arena, ",");
        first = false;
        const entry = try std.fmt.allocPrint(res.arena,
            "{{\"id\":{d},\"name\":\"{s}\",\"check_type\":\"{s}\",\"timestamp\":\"{s}\",\"is_late\":{d},\"photo\":\"{s}\",\"source\":\"{s}\"}}",
            .{ row.int(0), row.text(1), row.text(2), row.text(3), row.int(4), row.text(5), row.text(6) },
        );
        try parts.appendSlice(res.arena, entry);
    }
    if (rows.err) |err| return err;

    try parts.appendSlice(res.arena, "]}");
    res.body = parts.items;
}

fn getStats(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    const query = try req.query();
    const date = query.get("date") orelse "";

    var total_employees: i64 = 0;
    var checked_in: i64 = 0;
    var late_count: i64 = 0;

    if (try app.db.conn.row("SELECT COUNT(*) FROM employees", .{})) |row| {
        defer row.deinit();
        total_employees = row.int(0);
    }

    if (date.len > 0) {
        if (try app.db.conn.row(
            "SELECT COUNT(DISTINCT employee_id) FROM checkins WHERE check_type='in' AND date(timestamp)=?1",
            .{date},
        )) |row| {
            defer row.deinit();
            checked_in = row.int(0);
        }
        if (try app.db.conn.row(
            "SELECT COUNT(DISTINCT employee_id) FROM checkins WHERE check_type='in' AND is_late=1 AND date(timestamp)=?1",
            .{date},
        )) |row| {
            defer row.deinit();
            late_count = row.int(0);
        }
    } else {
        if (try app.db.conn.row(
            "SELECT COUNT(DISTINCT employee_id) FROM checkins WHERE check_type='in' AND date(timestamp)=date('now','localtime')",
            .{},
        )) |row| {
            defer row.deinit();
            checked_in = row.int(0);
        }
        if (try app.db.conn.row(
            "SELECT COUNT(DISTINCT employee_id) FROM checkins WHERE check_type='in' AND is_late=1 AND date(timestamp)=date('now','localtime')",
            .{},
        )) |row| {
            defer row.deinit();
            late_count = row.int(0);
        }
    }

    const on_time = checked_in - late_count;
    const absent = total_employees - checked_in;

    res.body = try std.fmt.allocPrint(res.arena,
        "{{\"total\":{d},\"checked_in\":{d},\"on_time\":{d},\"late\":{d},\"absent\":{d}}}",
        .{ total_employees, checked_in, on_time, late_count, absent },
    );
}

// ============================================================
// API: Settings
// ============================================================

fn getSettings(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    var rows = try app.db.conn.rows("SELECT key, value FROM settings", .{});
    defer rows.deinit();

    var parts = std.ArrayListUnmanaged(u8){};
    try parts.appendSlice(res.arena, "{");

    var first = true;
    while (rows.next()) |row| {
        if (!first) try parts.appendSlice(res.arena, ",");
        first = false;
        const entry = try std.fmt.allocPrint(res.arena,
            "\"{s}\":\"{s}\"",
            .{ row.text(0), row.text(1) },
        );
        try parts.appendSlice(res.arena, entry);
    }
    if (rows.err) |err| return err;
    try parts.appendSlice(res.arena, "}");
    res.body = parts.items;
}

fn updateSettings(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    const body = req.body() orelse {
        res.status = 400;
        res.body = "{\"error\":\"ต้องส่งข้อมูล\"}";
        return;
    };

    const parsed = std.json.parseFromSlice(struct {
        work_start_time: []const u8 = "",
        late_threshold_minutes: []const u8 = "",
    }, res.arena, body, .{}) catch {
        res.status = 400;
        res.body = "{\"error\":\"JSON ไม่ถูกต้อง\"}";
        return;
    };
    const data = parsed.value;

    if (data.work_start_time.len > 0) {
        app.db.conn.exec(
            "UPDATE settings SET value=?1 WHERE key='work_start_time'",
            .{data.work_start_time},
        ) catch {};
    }
    if (data.late_threshold_minutes.len > 0) {
        app.db.conn.exec(
            "UPDATE settings SET value=?1 WHERE key='late_threshold_minutes'",
            .{data.late_threshold_minutes},
        ) catch {};
    }
    res.body = "{\"success\":true}";
}

// ============================================================
// API: Leaves
// ============================================================

fn submitLeave(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    res.content_type = .JSON;

    const body = req.body() orelse {
        res.status = 400;
        res.body = "{\"error\":\"ต้องส่งข้อมูลการลา\"}";
        return;
    };

    const parsed = std.json.parseFromSlice(struct {
        employee_id: i64,
        leave_type: []const u8,
        start_date: []const u8,
        end_date: []const u8,
        reason: []const u8 = "",
    }, res.arena, body, .{}) catch {
        res.status = 400;
        res.body = "{\"error\":\"ข้อมูลการลาไม่ถูกต้อง\"}";
        return;
    };
    const data = parsed.value;

    app.db.conn.exec(
        "INSERT INTO leaves (employee_id, leave_type, start_date, end_date, reason) VALUES (?1, ?2, ?3, ?4, ?5)",
        .{ data.employee_id, data.leave_type, data.start_date, data.end_date, data.reason },
    ) catch {
        res.status = 500;
        res.body = "{\"error\":\"ไม่สามารถบันทึกข้อมูลได้\"}";
        return;
    };

    res.body = "{\"success\":true}";
}

fn getLeaves(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    var rows = try app.db.conn.rows(
        \\SELECT l.id, e.name, l.leave_type, l.start_date, l.end_date, l.reason, l.status, l.created_at
        \\FROM leaves l JOIN employees e ON l.employee_id = e.id
        \\ORDER BY l.created_at DESC
    , .{});
    defer rows.deinit();

    var parts = std.ArrayListUnmanaged(u8){};
    try parts.appendSlice(res.arena, "{\"leaves\":[");

    var first = true;
    while (rows.next()) |row| {
        if (!first) try parts.appendSlice(res.arena, ",");
        first = false;
        const entry = try std.fmt.allocPrint(res.arena,
            "{{\"id\":{d},\"name\":\"{s}\",\"leave_type\":\"{s}\",\"start_date\":\"{s}\",\"end_date\":\"{s}\",\"reason\":\"{s}\",\"status\":\"{s}\",\"created_at\":\"{s}\"}}",
            .{ row.int(0), row.text(1), row.text(2), row.text(3), row.text(4), row.text(5), row.text(6), row.text(7) },
        );
        try parts.appendSlice(res.arena, entry);
    }
    if (rows.err) |err| return err;

    try parts.appendSlice(res.arena, "]}");
    res.body = parts.items;
}

fn updateLeaveStatus(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    if (!(try app.checkAdminAuth(req, res))) return;
    res.content_type = .JSON;

    const body = req.body() orelse {
        res.status = 400;
        res.body = "{\"error\":\"ต้องส่งข้อมูล\"}";
        return;
    };

    const parsed = std.json.parseFromSlice(struct {
        id: i64,
        status: []const u8,
    }, res.arena, body, .{}) catch {
        res.status = 400;
        res.body = "{\"error\":\"JSON ไม่ถูกต้อง\"}";
        return;
    };
    const data = parsed.value;

    app.db.conn.exec(
        "UPDATE leaves SET status=?1 WHERE id=?2",
        .{ data.status, data.id },
    ) catch {
        res.status = 500;
        res.body = "{\"error\":\"อัปเดตไม่สำเร็จ\"}";
        return;
    };

    res.body = "{\"success\":true}";
}

// ============================================================
// API: Events (SSE)
// ============================================================

fn getEvents(app: *App, req: *httpz.Request, res: *httpz.Response) !void {
    // Publicly accessible for real-time updates on both admin and mobile pages
    res.header("Content-Type", "text/event-stream");
    res.header("Cache-Control", "no-cache");
    res.header("Connection", "keep-alive");

    const last_event_str = req.header("last-event-id") orelse "0";
    const last_event = std.fmt.parseInt(u64, last_event_str, 10) catch 0;
    
    var current_event = app.event_count.load(.monotonic);
    var attempts: u32 = 0;
    
    // Pseudo long-polling: wait up to 25 seconds for an event
    while (current_event <= last_event and attempts < 25) {
        std.Thread.sleep(1 * std.time.ns_per_s);
        current_event = app.event_count.load(.monotonic);
        attempts += 1;
    }

    // Send the current event ID and data. EventSource will reconnect and send Last-Event-ID
    res.body = try std.fmt.allocPrint(res.arena, "id: {d}\ndata: {{\"event_count\":{d}}}\n\n", .{current_event, current_event});
}

// ============================================================
// Server setup
// ============================================================
// ============================================================
// ============================================================

pub fn start(allocator: std.mem.Allocator, db: *Database, admin_token: []const u8) !void {
    var app = App{
        .db = db,
        .allocator = allocator,
        .admin_token = admin_token,
    };

    var server = try httpz.Server(*App).init(allocator, .{
        .address = .all(8080),
        .request = .{
            .max_body_size = 20 * 1024 * 1024,
        },
    }, &app);
    defer server.deinit();

    var router = try server.router(.{});

    // Static pages
    router.get("/", serveIndex, .{});
    router.get("/admin", serveAdmin, .{});
    router.get("/assets/app.js", serveReactJs, .{});
    router.get("/assets/style.css", serveReactCss, .{});

    // Photo serving
    router.get("/photos/*", servePhoto, .{});

    // API: Employees
    router.get("/api/employees", getEmployees, .{});
    router.get("/api/public/employees", getPublicEmployees, .{});
    router.post("/api/employees", addEmployee, .{});
    router.post("/api/employees/delete", deleteEmployee, .{});
    router.post("/api/employees/update", updateEmployee, .{});

    // API: Check-in
    router.post("/api/checkin", addCheckin, .{});
    router.get("/api/checkins", getCheckins, .{});

    // API: Stats
    router.get("/api/stats", getStats, .{});

    // API: Settings
    router.get("/api/settings", getSettings, .{});
    router.post("/api/settings", updateSettings, .{});

    // API: Leaves
    router.post("/api/leaves", submitLeave, .{});
    router.get("/api/leaves", getLeaves, .{});
    router.post("/api/leaves/update", updateLeaveStatus, .{});

    // API: Events
    router.get("/api/events", getEvents, .{});

    // std.log.info("HTTP Server listening on http://0.0.0.0:8080", .{}); // Avoid panic in Windows Subsystem
    try server.listen();
}
