const std = @import("std");
pub fn main() !void {
    var gpa = std.heap.GeneralPurposeAllocator(.{}){};
    const alloc = gpa.allocator();
    var list = std.ArrayListUnmanaged(u8){};
    try list.appendSlice(alloc, "hello");
    std.debug.print("list: {s}\n", .{list.items});
}
