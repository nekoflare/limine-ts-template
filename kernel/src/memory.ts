// Addresses are signed, so that a number holds them exactly:
// 0xffff800000000000 is -(2 ** 47).
import { read8 } from "arch";

export { read8, read16, read32, read64, write32 } from "arch";

/** A copy of what's there. */
export function readBytes(address: number, size: number): Uint8Array {
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
        bytes[i] = read8(address + i);
    }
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
