// Addresses are signed, so that a number holds them exactly:
// 0xffff800000000000 is -(2 ** 47).
import { asm } from "jsos:intrinsics";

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

export function write32(address: number, value: number): void {
    asm.volatile("movl %[value], (%[address])", {
        in: { address: ["r", "i64", address], value: ["r", "u32", value] },
        clobber: ["memory"],
    });
}

/** A copy of what's there. */
export function readBytes(address: number, size: number): Uint8Array {
    const bytes = new Uint8Array(size);
    asm.volatile("rep movsb", {
        inout: { to: ["+D", "ptr", bytes], from: ["+S", "i64", address], size: ["+c", "u64", size] },
        clobber: ["memory"],
    });
    return bytes;
}

/** A string of C's, in ASCII. */
export function readString(address: number): string {
    let string = "";
    for (let c = read8(address); c !== 0; c = read8(++address)) {
        string += String.fromCharCode(c);
    }
    return string;
}
