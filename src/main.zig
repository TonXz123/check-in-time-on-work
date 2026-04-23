const std = @import("std");
const Database = @import("database.zig").Database;
const Server = @import("server.zig");
const builtin = @import("builtin");

// Import webview C API
const webview = @cImport({
    @cInclude("webview.h");
});

// Thread function for running the HTTP server
fn runServerThread(allocator: std.mem.Allocator, db: *Database, admin_token: []const u8) !void {
    try Server.start(allocator, db, admin_token);
}

pub fn main() !void {
    var gpa = std.heap.GeneralPurposeAllocator(.{}){};
    defer _ = gpa.deinit();
    const allocator = gpa.allocator();

    // Data directory
    std.fs.cwd().makeDir("data") catch |err| switch (err) {
        error.PathAlreadyExists => {},
        else => return err,
    };
    std.fs.cwd().makeDir("data/photos") catch |err| switch (err) {
        error.PathAlreadyExists => {},
        else => return err,
    };

    // Initialize Database
    var db = try Database.init();
    defer db.deinit();

    // Generate secure admin token
    var token_bytes: [16]u8 = undefined;
    std.crypto.random.bytes(&token_bytes);
    var hex_buf: [32]u8 = undefined;
    const token = std.fmt.bytesToHex(token_bytes, .lower);
    @memcpy(&hex_buf, &token);
    const admin_token = hex_buf[0..];

    // Spawn server in a background thread
    const server_thread = try std.Thread.spawn(.{}, runServerThread, .{ allocator, &db, admin_token });
    server_thread.detach(); // Let it run independently

    // Wait a brief moment to let server initialize
    std.Thread.sleep(500 * std.time.ns_per_ms);

    if (builtin.os.tag == .windows) {
        // Create WebView2 Window natively
        const w = webview.webview_create(0, null);
        if (w != null) {
            webview.webview_set_title(w, "PhotoTime Admin");
            webview.webview_set_size(w, 1024, 768, 0); // 0 = WEBVIEW_HINT_NONE
            
            var url_buf: [128]u8 = undefined;
            const url = try std.fmt.bufPrintZ(&url_buf, "http://localhost:8080/admin?token={s}", .{admin_token});
            webview.webview_navigate(w, url);
            
            // Block and handle UI events naturally until the window is closed
            webview.webview_run(w);
            webview.webview_destroy(w);
        } else {
            // Fallback just in case
            std.Thread.sleep(5000000 * std.time.ns_per_ms);
        }
    } else {
        // Fallback for non-windows
        while (true) {
            std.Thread.sleep(1000 * std.time.ns_per_ms);
        }
    }
}
