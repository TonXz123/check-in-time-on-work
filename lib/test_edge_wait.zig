const std = @import("std");

pub fn main() !void {
    const win = struct {
        pub const SEE_MASK_NOCLOSEPROCESS = 0x00000040;
        pub const INFINITE = 0xFFFFFFFF;
        
        pub const SHELLEXECUTEINFOA = extern struct {
            cbSize: u32,
            fMask: u32,
            hwnd: ?*anyopaque,
            lpVerb: ?[*:0]const u8,
            lpFile: ?[*:0]const u8,
            lpParameters: ?[*:0]const u8,
            lpDirectory: ?[*:0]const u8,
            nShow: c_int,
            hInstApp: ?*anyopaque,
            lpIDList: ?*anyopaque,
            lpClass: ?[*:0]const u8,
            hkeyClass: ?*anyopaque,
            dwHotKey: u32,
            hIcon: ?*anyopaque,
            hProcess: ?*anyopaque,
        };

        extern "shell32" fn ShellExecuteExA(
            pExecInfo: *SHELLEXECUTEINFOA
        ) callconv(.winapi) c_int;

        extern "kernel32" fn WaitForSingleObject(
            hHandle: *anyopaque,
            dwMilliseconds: u32,
        ) callconv(.winapi) u32;

        extern "kernel32" fn CloseHandle(
            hObject: *anyopaque
        ) callconv(.winapi) c_int;
    };

    var info = std.mem.zeroes(win.SHELLEXECUTEINFOA);
    info.cbSize = @sizeOf(win.SHELLEXECUTEINFOA);
    info.fMask = win.SEE_MASK_NOCLOSEPROCESS;
    info.lpVerb = "open";
    info.lpFile = "msedge.exe";
    info.lpParameters = "--app=http://go.dev";
    info.nShow = 5;

    if (win.ShellExecuteExA(&info) != 0) {
        if (info.hProcess) |hProcess| {
            _ = win.WaitForSingleObject(hProcess, win.INFINITE);
            _ = win.CloseHandle(hProcess);
        }
    }
}
