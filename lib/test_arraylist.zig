const std = @import("std");
pub fn main() !void {
    var gpa = std.heap.GeneralPurposeAllocator(.{}){};
    const alloc = gpa.allocator();
    var list = std.ArrayList(u8).init(alloc);
    try list.append(42);
    std.debug.print("len: {d}\n", .{list.items.len});
}
