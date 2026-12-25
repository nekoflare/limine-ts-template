// `npm run build -- [--arch ARCH] [--hdd]`: the kernel, and an image of a CD or
// of a disk that boots it, in build/ARCH/. `--arch web`: a directory for a web
// server.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import * as esbuild from "esbuild";
import { ARCHS, FLAGS, type Arch } from "./arch.ts";
import { download } from "./download.ts";
import { ROOT, run } from "./run.ts";

process.chdir(ROOT);

const { CC = "clang", HOST_CC = "cc", CFLAGS = "-g -O2 -pipe", LDFLAGS = "" } = process.env;
const words = (flags: string) => flags.split(/\s+/).filter(Boolean);

export function options() {
    try {
        const { values, positionals } = parseArgs({
            allowPositionals: true,
            options: {
                arch: { type: "string", default: "x86_64" },
                hdd: { type: "boolean", default: false },
                bios: { type: "boolean", default: false },
            },
        });
        const targets = [...ARCHS, "web"] as const;
        const arch = targets.find((a) => a === values.arch);
        if (arch === undefined) {
            throw new Error(`--arch is one of ${targets.join(", ")}`);
        }
        if (values.bios && arch !== "x86_64") {
            throw new Error("--bios is x86_64's");
        }
        if (values.hdd && arch === "web") {
            throw new Error("There is no --hdd for the web");
        }
        return { ...values, arch, positionals };
    } catch (error) {
        console.error((error as Error).message);
        process.exit(1);
    }
}

/**
 * Makes a file by a command, unless it is there, newer than what it is made
 * from, and was made by the same command.
 */
async function make(output: string, inputs: string[], command: string[]): Promise<void> {
    const record = `${output}.command`;
    const read = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
    // What a C compiler says of the headers: "output: input input \".
    const headers = words(read(`${output}.d`).replaceAll("\\\n", " ")).slice(1);
    const time = (file: string) => fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs;
    const made = time(output);
    const fresh = (input: string) => (time(input) ?? Infinity) <= (made ?? -Infinity);
    if (read(record) === command.join("\n") && [...inputs, ...headers].every(fresh)) {
        return;
    }
    console.log(output);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.rmSync(record, { force: true });
    await run(command);
    fs.writeFileSync(record, command.join("\n"));
}

/** Does something with each item, as many at once as there are CPUs. */
async function parallel<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
    const queue = items.values();
    await Promise.all(
        Array.from({ length: os.availableParallelism() }, async () => {
            for (const item of queue) {
                await work(item);
            }
        }),
    );
}

async function checkTypes(): Promise<void> {
    await run(["node_modules/.bin/tsc", "-p", "kernel"]);
}

/** Vite, with vite.config.ts. */
export async function vite(...args: string[]): Promise<void> {
    await checkTypes();
    await run(["node_modules/.bin/vite", ...args]);
}

/** TypeScript to one file of JavaScript, npm packages included, and that to C. */
async function compileTypeScript(arch: Arch, build: string): Promise<string> {
    await checkTypes();
    const { outputFiles } = await esbuild.build({
        entryPoints: ["kernel/src/main.ts"],
        outfile: `${build}/main.js`,
        bundle: true,
        format: "esm",
        platform: "neutral",
        mainFields: ["module", "main"],
        target: "es2022",
        external: ["jsos:intrinsics"],
        alias: { arch: `./kernel/src/arch/${arch}/arch.ts` },
        sourcemap: true,
        write: false,
    });
    fs.mkdirSync(build, { recursive: true });
    for (const { path: file, text } of outputFiles) {
        if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text) {
            fs.writeFileSync(file, text);
        }
    }

    const output = `${build}/main.c`;
    const jsc = fs.globSync("kernel/deps/jsc/src/*.ts");
    await make(output, [`${build}/main.js`, `${build}/main.js.map`, ...jsc], [
        process.execPath, "kernel/deps/jsc/src/main.ts", "--arch", arch, "-g", `${build}/main.js`, "-o", output,
    ]);
    return output;
}

async function buildKernel(arch: Arch, build: string): Promise<string> {
    const clang = (await run([CC, "--version"], { quiet: true })).includes("clang");
    const flags = FLAGS[arch];
    const cflags = [
        ...words(CFLAGS),
        ...["-Wall", "-Wextra", "-Wno-unused-const-variable", "-std=gnu11", "-nostdinc", "-ffreestanding", "-fno-builtin"],
        ...["-fno-asynchronous-unwind-tables", "-fno-unwind-tables", "-fno-common", "-fno-strict-aliasing"],
        ...["-fno-stack-protector", "-fno-PIC", "-ffunction-sections", "-fdata-sections", "-fno-omit-frame-pointer"],
        // As JavaScript rounds: after every operation.
        ...["-fno-math-errno", "-ffp-contract=off"],
        ...flags.cflags,
        ...(clang ? ["-target", `${arch}-unknown-none-elf`, ...flags.clang] : ["-fno-stack-clash-protection", ...flags.gcc]),
        ...["-Ikernel/src/env", "-Ikernel/deps/jsc-freestnd-env/src", "-Ikernel/deps/limine-protocol/include"],
        ...["-isystem", "kernel/deps/freestanding-c-hdrs/include"],
    ];
    // Compilers call these by themselves, or do not see into their assembly.
    const noLto = /\/(memory|freestanding-lgrt|setjmp)\.c$/;

    const others = ARCHS.filter((a) => a !== arch).map((a) => `kernel/src/arch/${a}/`);
    const sources = [
        await compileTypeScript(arch, build),
        ...fs.globSync("kernel/{src,deps/jsc-freestnd-env/src,deps/freestanding-lgrt/src}/**/*.{c,S}").sort(),
    ].filter((source) => !others.some((directory) => source.startsWith(directory)));
    const object = (source: string) => (source.startsWith(build) ? `${source}.o` : `${build}/obj/${source}.o`);
    await parallel(sources, (source) =>
        make(object(source), [source], [
            CC, ...cflags, ...(noLto.test(source) ? ["-fno-lto"] : []), "-MD", "-MF", `${object(source)}.d`, "-c", source, "-o", object(source),
        ]),
    );

    const output = `${build}/kernel`;
    const script = `kernel/linker-scripts/${arch}.lds`;
    const ldflags = [
        ...["--build-id=sha1", "-z", "max-page-size=0x1000", "-z", "noexecstack", "--gc-sections", "-no-pie", "-T", script],
        ...flags.ldflags,
    ];
    await make(output, [script, ...sources.map(object)], [
        CC, ...cflags, ...(clang ? ["-target", `${arch}-linux-gnu`, "--no-default-config", "-fuse-ld=lld", "-Wno-unused-command-line-argument"] : ["-no-pie"]),
        "-nostdlib", "-static", ...ldflags.flatMap((flag) => ["-Xlinker", flag]), ...words(LDFLAGS), ...sources.map(object), "-o", output,
    ]);
    return output;
}

/** Limine's own utility, which makes images boot by BIOS. */
async function biosInstall(limine: string, image: string): Promise<void> {
    await make(`${limine}/limine`, [`${limine}/limine.c`], [HOST_CC, "-std=c99", "-O2", "-D_FILE_OFFSET_BITS=64", `${limine}/limine.c`, "-o", `${limine}/limine`]);
    await run([`${limine}/limine`, "bios-install", image], { quiet: true });
}

async function makeIso(arch: Arch, kernel: string, limine: string, image: string): Promise<void> {
    const root = `${path.dirname(image)}/iso`;
    fs.rmSync(root, { recursive: true, force: true });
    const bios = arch === "x86_64";
    const files = [
        [kernel, "boot/kernel"],
        ["limine.conf", "boot/limine/limine.conf"],
        ...["limine-uefi-cd.bin", ...(bios ? ["limine-bios.sys", "limine-bios-cd.bin"] : [])].map((f) => [`${limine}/${f}`, `boot/limine/${f}`]),
        ...FLAGS[arch].efi.map((f) => [`${limine}/${f}`, `EFI/BOOT/${f}`]),
    ];
    for (const [from = "", to = ""] of files) {
        fs.cpSync(from, `${root}/${to}`);
    }
    await run([
        ...["xorriso", "-as", "mkisofs", "-R", "-r", "-J"],
        ...(bios ? ["-b", "boot/limine/limine-bios-cd.bin", "-no-emul-boot", "-boot-load-size", "4", "-boot-info-table"] : []),
        ...["-hfsplus", "-apm-block-size", "2048", "--efi-boot", "boot/limine/limine-uefi-cd.bin", "-efi-boot-part"],
        ...["--efi-boot-image", "--protective-msdos-label", root, "-o", image],
    ], { quiet: true });
    if (bios) {
        await biosInstall(limine, image);
    }
}

async function makeHdd(arch: Arch, kernel: string, limine: string, image: string): Promise<void> {
    // In MiB: the image, and its partition, which leaves room for both GPTs.
    const size = 64;
    const start = 1;
    const sectors = (size - 2) * 2048;
    const bios = arch === "x86_64";
    fs.rmSync(image, { force: true });
    fs.writeFileSync(image, "");
    fs.truncateSync(image, size << 20);
    const partition = `1:${start * 2048}:${start * 2048 + sectors - 1}`;
    await run(["sgdisk", image, "-n", partition, "-t", "1:ef00", ...(bios ? ["-m", "1"] : [])], { quiet: true });
    if (bios) {
        await biosInstall(limine, image);
    }

    const fat = ["-i", `${image}@@${start}M`];
    await run(["mformat", ...fat, "-T", `${sectors}`, "-h", "64", "-s", "32", "::"], { quiet: true });
    await run(["mmd", ...fat, "::/EFI", "::/EFI/BOOT", "::/boot", "::/boot/limine"], { quiet: true });
    await run(["mcopy", ...fat, kernel, "::/boot"], { quiet: true });
    await run(["mcopy", ...fat, "limine.conf", ...(bios ? [`${limine}/limine-bios.sys`] : []), "::/boot/limine"], { quiet: true });
    await run(["mcopy", ...fat, ...FLAGS[arch].efi.map((f) => `${limine}/${f}`), "::/EFI/BOOT"], { quiet: true });
}

/** Builds an image, and says where it is. */
export async function build(arch: Arch, hdd: boolean): Promise<string> {
    const directory = `build/${arch}`;
    const kernel = await buildKernel(arch, directory);
    const limine = await download("limine-binary", "https://github.com/Limine-Bootloader/Limine/releases/latest/download/limine-binary.tar.gz");
    const image = `${directory}/template.${hdd ? "hdd" : "iso"}`;
    await (hdd ? makeHdd : makeIso)(arch, kernel, limine, image);
    console.log(image);
    return image;
}

if (import.meta.main) {
    const { arch, hdd } = options();
    await (arch === "web" ? vite("build") : build(arch, hdd));
}
