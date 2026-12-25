import { asm } from "jsos:intrinsics";

// Memory that is not JavaScript's own.
//
// An address is a number like any other here. Those in the higher half are
// negative, as 64-bit integers with a sign are: 0xffff800000000000 is
// -(2 ** 47). That way they are exact, which a number is up to 2 ** 53.

// Read a value from memory.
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

export function read64(address: number): number {
    return asm.volatile("movq (%[address]), %[value]", {
        out: { value: ["=r", "i64"] },
        in: { address: ["r", "i64", address] },
    }).value;
}

// Write a 32-bit value to memory.
export function write32(address: number, value: number): void {
    asm.volatile("movl %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}
