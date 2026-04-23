const std = @import("std");
const builtin = @import("builtin");

pub fn main() !void {
    const shell32 = struct {
        extern "shell32" fn ShellExecuteA(
            hwnd: ?*anyopaque,
            lpOperation: ?[*:0]const u8,
            lpFile: [*:0]const u8,
            lpParameters: ?[*:0]const u8,
            lpDirectory: ?[*:0]const u8,
            nShowCmd: c_int,
        ) callconv(.winapi) isize;
    };
    
    _ = shell32.ShellExecuteA(null, "open", "msedge.exe", "--app=http://go.dev", null, 5);
}
