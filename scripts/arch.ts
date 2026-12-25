export const ARCHS = ["x86_64", "aarch64", "riscv64", "loongarch64"] as const;
export type Arch = (typeof ARCHS)[number];

interface Flags {
    cflags: string[];
    /** Those that only GCC has. */
    gcc: string[];
    /** Those that only Clang has. */
    clang: string[];
    ldflags: string[];
    /** Limine's EFI binaries. */
    efi: string[];
}

export const FLAGS: Record<Arch, Flags> = {
    x86_64: {
        cflags: ["-m64", "-march=x86-64", "-mno-red-zone", "-mcmodel=kernel", "-fcf-protection=none"],
        gcc: [],
        clang: [],
        ldflags: ["-m", "elf_x86_64"],
        efi: ["BOOTX64.EFI", "BOOTIA32.EFI"],
    },
    aarch64: {
        cflags: ["-mcpu=generic", "-march=armv8-a", "-mcmodel=small", "-mbranch-protection=none"],
        gcc: [],
        clang: [],
        // Only the linker can work around Cortex-A53 erratum 843419.
        ldflags: ["-m", "aarch64elf", "--fix-cortex-a53-843419"],
        efi: ["BOOTAA64.EFI"],
    },
    riscv64: {
        // Many cores trap unaligned accesses for the firmware to emulate.
        cflags: ["-mabi=lp64d", "-march=rv64gc_zicsr_zifencei", "-mcmodel=medlow", "-mstrict-align", "-fcf-protection=none"],
        gcc: [],
        clang: [],
        // Nothing sets gp up.
        ldflags: ["-m", "elf64lriscv", "--no-relax-gp"],
        efi: ["BOOTRISCV64.EFI"],
    },
    loongarch64: {
        cflags: ["-mabi=lp64d", "-march=loongarch64", "-mcmodel=normal"],
        gcc: ["-mdirect-extern-access"],
        clang: ["-fdirect-access-external-data"],
        ldflags: ["-m", "elf64loongarch"],
        efi: ["BOOTLOONGARCH64.EFI"],
    },
};
