import { HHDM, memory } from "./bootloader.ts";

/** Nothing interrupts it, so for good. */
export function halt(): void {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
}

export { limineRequests } from "./bootloader.ts";

export function read8(address: number): number {
    return memory.getUint8(address - HHDM);
}

export function read16(address: number): number {
    return memory.getUint16(address - HHDM, true);
}

export function read32(address: number): number {
    return memory.getUint32(address - HHDM, true);
}

export function read64(address: number): number {
    return memory.getInt32(address - HHDM + 4, true) * 2 ** 32 + memory.getUint32(address - HHDM, true);
}

export function read64Halves(address: number): { high: number; low: number } {
    return { high: read32(address + 4), low: read32(address) };
}

export function write8(address: number, value: number): void {
    memory.setUint8(address - HHDM, value);
}

export function write16(address: number, value: number): void {
    memory.setUint16(address - HHDM, value, true);
}

export function write32(address: number, value: number): void {
    memory.setUint32(address - HHDM, value, true);
}

export function write64Halves(address: number, high: number, low: number): void {
    write32(address, low);
    write32(address + 4, high);
}
