import { asm } from "jsos:intrinsics";

export function halt(): void {
    asm.volatile("wfi", { clobber: ["memory"] });
}

/** The table of limine.ts. */
export function limineRequests(): number {
    return asm("adrp %[at], limine_requests; add %[at], %[at], :lo12:limine_requests", { out: { at: ["=r", "i64"] } }).at;
}

export function read8(address: number): number {
    return asm.volatile("ldrb %w[value], [%[address]]", {
        out: { value: ["=r", "u8"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read16(address: number): number {
    return asm.volatile("ldrh %w[value], [%[address]]", {
        out: { value: ["=r", "u16"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read32(address: number): number {
    return asm.volatile("ldr %w[value], [%[address]]", {
        out: { value: ["=r", "u32"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read64(address: number): number {
    return asm.volatile("ldr %[value], [%[address]]", {
        out: { value: ["=r", "i64"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

/** The upper and the lower 32 bits, by one load. */
export function read64Halves(address: number): { high: number; low: number } {
    const { high, low } = asm.volatile("ldr %[low], [%[address]]; lsr %[high], %[low], #32; and %[low], %[low], #0xffffffff", {
        out: { high: ["=r", "u64"], low: ["=r", "u64"] },
        in: { address: ["r", "i64", address] },
    });
    return { high, low };
}

export function write8(address: number, value: number): void {
    asm.volatile("strb %w[value], [%[address]]", {
        in: { address: ["r", "i64", address], value: ["r", "u8", value] },
        clobber: ["memory"],
    });
}

export function write16(address: number, value: number): void {
    asm.volatile("strh %w[value], [%[address]]", {
        in: { address: ["r", "i64", address], value: ["r", "u16", value] },
        clobber: ["memory"],
    });
}

export function write32(address: number, value: number): void {
    asm.volatile("str %w[value], [%[address]]", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}

/** By one store. The halves are unsigned. */
export function write64Halves(address: number, high: number, low: number): void {
    asm.volatile("orr x9, %[low], %[high], lsl #32; str x9, [%[address]]", {
        in: { address: ["r", "i64", address], high: ["r", "u64", high], low: ["r", "u64", low] },
        clobber: ["x9", "memory"],
    });
}
