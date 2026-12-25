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

export function write32(address: number, value: number): void {
    asm.volatile("str %w[value], [%[address]]", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}
