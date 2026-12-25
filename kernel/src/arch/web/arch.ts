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

export function write32(address: number, value: number): void {
    memory.setUint32(address - HHDM, value, true);
}
