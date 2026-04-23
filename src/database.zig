const std = @import("std");
const zqlite = @import("zqlite");

pub const Database = @This();

conn: zqlite.Conn,

pub fn init() !Database {
    // Ensure data directory exists
    std.fs.cwd().makePath("data/photos") catch {};

    const flags = zqlite.OpenFlags.Create | zqlite.OpenFlags.EXResCode;
    var conn = try zqlite.open("data/phototime.db", flags);

    // Enable WAL mode for better concurrency
    conn.execNoArgs("PRAGMA journal_mode=WAL;") catch {};

    // Create tables
    try conn.execNoArgs(
        \\CREATE TABLE IF NOT EXISTS employees (
        \\    id INTEGER PRIMARY KEY AUTOINCREMENT,
        \\    name TEXT NOT NULL,
        \\    employee_code TEXT NOT NULL UNIQUE,
        \\    department TEXT DEFAULT '',
        \\    created_at TEXT DEFAULT (datetime('now','localtime'))
        \\);
    );

    try conn.execNoArgs(
        \\CREATE TABLE IF NOT EXISTS checkins (
        \\    id INTEGER PRIMARY KEY AUTOINCREMENT,
        \\    employee_id INTEGER NOT NULL,
        \\    photo_path TEXT DEFAULT '',
        \\    check_type TEXT NOT NULL DEFAULT 'in',
        \\    is_late INTEGER DEFAULT 0,
        \\    timestamp TEXT DEFAULT (datetime('now','localtime')),
        \\    source TEXT DEFAULT 'mobile',
        \\    FOREIGN KEY (employee_id) REFERENCES employees(id)
        \\);
    );

    try conn.execNoArgs(
        \\CREATE TABLE IF NOT EXISTS settings (
        \\    key TEXT PRIMARY KEY,
        \\    value TEXT NOT NULL
        \\);
    );

    try conn.execNoArgs(
        \\CREATE TABLE IF NOT EXISTS leaves (
        \\    id INTEGER PRIMARY KEY AUTOINCREMENT,
        \\    employee_id INTEGER NOT NULL,
        \\    leave_type TEXT NOT NULL,
        \\    start_date TEXT NOT NULL,
        \\    end_date TEXT NOT NULL,
        \\    reason TEXT,
        \\    status TEXT DEFAULT 'pending',
        \\    created_at TEXT DEFAULT (datetime('now','localtime')),
        \\    FOREIGN KEY (employee_id) REFERENCES employees(id)
        \\);
    );

    // Insert default settings if not exist
    conn.exec(
        "INSERT OR IGNORE INTO settings (key, value) VALUES (?1, ?2)",
        .{ "work_start_time", "09:00" },
    ) catch {};
    conn.exec(
        "INSERT OR IGNORE INTO settings (key, value) VALUES (?1, ?2)",
        .{ "late_threshold_minutes", "15" },
    ) catch {};

    return .{ .conn = conn };
}

pub fn deinit(self: *Database) void {
    self.conn.close();
}
