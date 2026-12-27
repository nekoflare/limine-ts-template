import { asm } from "jsos:intrinsics";

export function halt(): void {
    asm.volatile("idle 0", { clobber: ["memory"] });
}

/** The table of limine.ts. */
export function limineRequests(): number {
    return asm("la.pcrel %[at], limine_requests", { out: { at: ["=r", "i64"] } }).at;
}

export function read8(address: number): number {
    return asm.volatile("ld.bu %[value], %[address], 0", {
        out: { value: ["=r", "u8"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read16(address: number): number {
    return asm.volatile("ld.hu %[value], %[address], 0", {
        out: { value: ["=r", "u16"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read32(address: number): number {
    return asm.volatile("ld.w %[value], %[address], 0", {
        out: { value: ["=r", "u32"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

export function read64(address: number): number {
    return asm.volatile("ld.d %[value], %[address], 0", {
        out: { value: ["=r", "i64"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

/** The upper and the lower 32 bits, by one load. */
export function read64Halves(address: number): { high: number; low: number } {
    const { high, low } = asm.volatile("ld.d %[low], %[address], 0; bstrpick.d %[high], %[low], 63, 32; bstrpick.d %[low], %[low], 31, 0", {
        out: { high: ["=r", "u64"], low: ["=r", "u64"] },
        in: { address: ["r", "i64", address] },
    });
    return { high, low };
}

export function write8(address: number, value: number): void {
    asm.volatile("st.b %[value], %[address], 0", {
        in: { address: ["r", "i64", address], value: ["r", "u8", value] },
        clobber: ["memory"],
    });
}

export function write16(address: number, value: number): void {
    asm.volatile("st.h %[value], %[address], 0", {
        in: { address: ["r", "i64", address], value: ["r", "u16", value] },
        clobber: ["memory"],
    });
}

export function write32(address: number, value: number): void {
    asm.volatile("st.w %[value], %[address], 0", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}

/** By one store. The halves are unsigned. */
export function write64Halves(address: number, high: number, low: number): void {
    asm.volatile("slli.d $r12, %[high], 32; or $r12, $r12, %[low]; st.d $r12, %[address], 0", {
        in: { address: ["r", "i64", address], high: ["r", "u64", high], low: ["r", "u64", low] },
        clobber: ["$r12", "memory"],
    });
}
