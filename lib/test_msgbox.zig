const std = @import("std");

pub fn main() !void {
    const user32 = struct {
        extern "user32" fn MessageBoxA(
            hWnd: ?*anyopaque,
            lpText: [*:0]const u8,
            lpCaption: [*:0]const u8,
            uType: c_uint,
        ) callconv(.winapi) c_int;
    };
    
    _ = user32.MessageBoxA(null, "Server is running in background. Click OK to close server.", "PhotoTime", 0);
}
