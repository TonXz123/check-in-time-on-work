const std = @import("std");
pub fn main() !void {
    const b64 = "SGVsbG8=";
    var buf: [100]u8 = undefined;
    const Decoder = std.base64.standard.Decoder;
    const len = Decoder.calcSizeUpperBound(b64.len) catch 0;
    std.debug.print("len: {d}\n", .{len});
    const res = Decoder.decode(&buf, b64);
    std.debug.print("res type: {s}\n", .{@typeName(@TypeOf(res))});
}
