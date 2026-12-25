// `npm start -- [--arch ARCH] [--hdd] [--bios] [-- QEMU'S OPTIONS...]`: builds
// the image, and boots it in QEMU. `--arch web [-- VITE'S OPTIONS...]`: serves it
// to browsers, and again whenever a file changes.
import { build, options, vite } from "./build.ts";
import { download } from "./download.ts";
import { run } from "./run.ts";

const { arch, hdd, bios, positionals } = options();
if (arch === "web") {
    await vite(...positionals);
    process.exit();
}
const image = await build(arch, hdd);

const firmware = [];
if (!bios) {
    const ovmf = await download("edk2-ovmf-bins", "https://github.com/osdev0/edk2-ovmf-stable-bins/releases/latest/download/edk2-ovmf-bins.tar.gz");
    firmware.push("-drive", `if=pflash,unit=0,format=raw,file=${ovmf}/ovmf-code-${arch}.fd,readonly=on`);
}

// KVM if there is one, and otherwise an emulated CPU.
const native = { x64: "x86_64", arm64: "aarch64", riscv64: "riscv64", loong64: "loongarch64" } as Record<string, string>;
const accel = native[process.arch] === arch ? ["-accel", "kvm", "-accel", "tcg"] : ["-accel", "tcg"];

await run([
    `qemu-system-${arch}`,
    ...(arch === "x86_64" ? ["-M", "q35"] : ["-M", "virt", "-device", "ramfb"]),
    ...accel,
    ...["-cpu", "max", "-m", "2G", "-serial", "stdio"],
    ...["-device", "qemu-xhci", "-device", "usb-kbd", "-device", "usb-mouse"],
    ...firmware,
    ...(hdd ? ["-hda", image] : ["-cdrom", image, "-boot", "d"]),
    ...positionals,
]);
