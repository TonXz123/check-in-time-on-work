const std = @import("std");

pub fn build(b: *std.Build) void {
    const target = b.standardTargetOptions(.{});
    const optimize = b.standardOptimizeOption(.{});

    const exe = b.addExecutable(.{
        .name = "phototime",
        .root_module = b.createModule(.{
            .root_source_file = b.path("src/main.zig"),
            .target = target,
            .optimize = optimize,
            .link_libc = true,
        }),
    });
    
    if (target.result.os.tag == .windows) {
        exe.subsystem = .Windows;
    }

    // --- httpz dependency ---
    const httpz_dep = b.dependency("httpz", .{
        .target = target,
        .optimize = optimize,
    });
    exe.root_module.addImport("httpz", httpz_dep.module("httpz"));

    // --- zqlite dependency ---
    const zqlite_dep = b.dependency("zqlite", .{
        .target = target,
        .optimize = optimize,
    });
    exe.root_module.addImport("zqlite", zqlite_dep.module("zqlite"));

    // --- SQLite3 amalgamation (bundled) ---
    exe.root_module.addCSourceFile(.{
        .file = b.path("lib/sqlite3.c"),
        .flags = &.{
            "-DSQLITE_DQS=0",
            "-DSQLITE_DEFAULT_WAL_SYNCHRONOUS=1",
            "-DSQLITE_THREADSAFE=1",
            "-DSQLITE_TEMP_STORE=3",
            "-DSQLITE_ENABLE_API_ARMOR=1",
            "-DSQLITE_OMIT_DECLTYPE=1",
            "-DSQLITE_OMIT_DEPRECATED=1",
            "-DSQLITE_OMIT_LOAD_EXTENSION=1",
            "-DSQLITE_OMIT_SHARED_CACHE",
            "-DSQLITE_OMIT_UTF16=1",
        },
    });

    // --- Webview C++ implementation ---
    exe.root_module.addIncludePath(b.path("lib"));
    exe.root_module.addCSourceFile(.{
        .file = b.path("lib/webview_impl.cc"),
        .flags = &.{
            "-std=c++17",
            "-DWEBVIEW_EDGE=1",
            "-IC:\\Users\\lovev\\Desktop\\my-phototime\\lib\\webview2\\build\\native\\include",
            "-IC:\\Program Files (x86)\\Windows Kits\\10\\Include\\10.0.26100.0\\winrt",
        },
    });
    exe.linkLibCpp();

    // --- Windows system libraries ---
    if (exe.rootModuleTarget().os.tag == .windows) {
        exe.root_module.linkSystemLibrary("advapi32", .{});
        exe.root_module.linkSystemLibrary("ole32", .{});
        exe.root_module.linkSystemLibrary("shell32", .{});
        exe.root_module.linkSystemLibrary("shlwapi", .{});
        exe.root_module.linkSystemLibrary("user32", .{});
        exe.root_module.linkSystemLibrary("version", .{});
    }

    b.installArtifact(exe);

    // --- Run step ---
    const run_cmd = b.addRunArtifact(exe);
    run_cmd.step.dependOn(b.getInstallStep());
    if (b.args) |args| {
        run_cmd.addArgs(args);
    }
    const run_step = b.step("run", "Run PhotoTime server");
    run_step.dependOn(&run_cmd.step);
}
