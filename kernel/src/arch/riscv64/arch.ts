import { asm } from "jsos:intrinsics";

export function halt(): void {
    asm.volatile("wfi", { clobber: ["memory"] });
}

/** The table of limine.ts. */
export function limineRequests(): number {
    return asm("lla %[at], limine_requests", { out: { at: ["=r", "i64"] } }).at;
}

export function read8(address: number): number {
    return asm.volatile("lbu %[value], (%[address])", {
        out: { value: ["=r", "u8"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read16(address: number): number {
    return asm.volatile("lhu %[value], (%[address])", {
        out: { value: ["=r", "u16"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read32(address: number): number {
    return asm.volatile("lw %[value], (%[address])", {
        out: { value: ["=r", "u32"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read64(address: number): number {
    return asm.volatile("ld %[value], (%[address])", {
        out: { value: ["=r", "i64"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

/** The upper and the lower 32 bits, by one load. */
export function read64Halves(address: number): { high: number; low: number } {
    const { high, low } = asm.volatile("ld %[low], (%[address]); srli %[high], %[low], 32; slli %[low], %[low], 32; srli %[low], %[low], 32", {
        out: { high: ["=r", "u64"], low: ["=r", "u64"] },
        in: { address: ["r", "i64", address] },
    });
    return { high, low };
}

export function write8(address: number, value: number): void {
    asm.volatile("sb %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u8", value] },
        clobber: ["memory"],
    });
}

export function write16(address: number, value: number): void {
    asm.volatile("sh %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u16", value] },
        clobber: ["memory"],
    });
}

export function write32(address: number, value: number): void {
    asm.volatile("sw %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}

/** By one store. The halves are unsigned. */
export function write64Halves(address: number, high: number, low: number): void {
    asm.volatile("slli t0, %[high], 32; or t0, t0, %[low]; sd t0, (%[address])", {
        in: { address: ["r", "i64", address], high: ["r", "u64", high], low: ["r", "u64", low] },
        clobber: ["t0", "memory"],
    });
}
