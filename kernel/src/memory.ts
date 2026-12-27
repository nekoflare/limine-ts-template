// Addresses are signed, so that a number holds them exactly:
// 0xffff800000000000 is -(2 ** 47).
import { read8, read64Halves, write64Halves } from "arch";

// read64() is for addresses and sizes: it is signed, and rounds what is beyond
// 2 ** 53 either way. readBig64() is for all else.
export { read8, read16, read32, read64, write8, write16, write32 } from "arch";

/** All 64 bits, unsigned: a page table's entry, for example. */
export function readBig64(address: number): bigint {
    const { high, low } = read64Halves(address);
    return (BigInt(high) << 32n) | BigInt(low);
}

/** Writes an integer, modulo 2 ** 64. */
export function write64(address: number, value: number | bigint): void {
    const bits = BigInt.asUintN(64, BigInt(value));
    write64Halves(address, Number(bits >> 32n), Number(bits & 0xffffffffn));
}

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
