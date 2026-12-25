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

export function write32(address: number, value: number): void {
    asm.volatile("st.w %[value], %[address], 0", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}
