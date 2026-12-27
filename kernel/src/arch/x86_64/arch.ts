import { asm } from "jsos:intrinsics";

export function halt(): void {
    asm.volatile("hlt", { clobber: ["memory"] });
}

/** The table of limine.ts. */
export function limineRequests(): number {
    return asm("lea limine_requests(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at;
}

export function read8(address: number): number {
    return asm.volatile("movb (%[address]), %[value]", {
        out: { value: ["=r", "u8"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read16(address: number): number {
    return asm.volatile("movw (%[address]), %[value]", {
        out: { value: ["=r", "u16"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read32(address: number): number {
    return asm.volatile("movl (%[address]), %[value]", {
        out: { value: ["=r", "u32"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read64(address: number): number {
    return asm.volatile("movq (%[address]), %[value]", {
        out: { value: ["=r", "i64"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

/** The upper and the lower 32 bits, by one load. */
export function read64Halves(address: number): { high: number; low: number } {
    const { high, low } = asm.volatile("movq (%[address]), %[low]; movq %[low], %[high]; shrq $32, %[high]; movl %k[low], %k[low]", {
        out: { high: ["=r", "u64"], low: ["=r", "u64"] },
        in: { address: ["r", "i64", address] },
    });
    return { high, low };
}

export function write8(address: number, value: number): void {
    asm.volatile("movb %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u8", value] },
        clobber: ["memory"],
    });
}

export function write16(address: number, value: number): void {
    asm.volatile("movw %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u16", value] },
        clobber: ["memory"],
    });
}

export function write32(address: number, value: number): void {
    asm.volatile("movl %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}

/** By one store. The halves are unsigned. */
export function write64Halves(address: number, high: number, low: number): void {
    asm.volatile("movq %[high], %%rax; shlq $32, %%rax; orq %[low], %%rax; movq %%rax, (%[address])", {
        in: { address: ["r", "i64", address], high: ["r", "u64", high], low: ["r", "u64", low] },
        clobber: ["rax", "memory"],
    });
}
