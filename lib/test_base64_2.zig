const std = @import("std");
pub fn main() !void {
    var gpa = std.heap.GeneralPurposeAllocator(.{}){};
    const alloc = gpa.allocator();
    const b64 = "SGVsbG8=";
    const Decoder = std.base64.standard.Decoder;
    const max_len = try Decoder.calcSizeUpperBound(b64.len);
    var buf = try alloc.alloc(u8, max_len);
    try Decoder.decode(buf, b64);
    std.debug.print("decode success!\n", .{});
}
