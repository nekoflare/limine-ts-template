import { asm } from "jsos:intrinsics";

// The Limine boot protocol, as far as the kernel uses it: what limine.h is to
// a kernel in C. See the specification (kernel/limine-protocol/PROTOCOL.md)
// for the rest.
//
// An address is a number like any other here. Those in the higher half are
// negative, as 64-bit integers with a sign are: 0xffff800000000000 is -(2 **
// 47). That way they are exact, which a number is up to 2 ** 53.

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

export const LIMINE_FRAMEBUFFER_RGB = 1;

// struct limine_framebuffer
export class LimineFramebuffer {
    readonly address: number;
    readonly width: number;
    readonly height: number;
    readonly pitch: number;
    readonly bpp: number;
    readonly memoryModel: number;
    readonly redMaskSize: number;
    readonly redMaskShift: number;
    readonly greenMaskSize: number;
    readonly greenMaskShift: number;
    readonly blueMaskSize: number;
    readonly blueMaskShift: number;

    constructor(at: number) {
        this.address = read64(at);
        this.width = read64(at + 8);
        this.height = read64(at + 16);
        this.pitch = read64(at + 24);
        this.bpp = read16(at + 32);
        this.memoryModel = read8(at + 34);
        this.redMaskSize = read8(at + 35);
        this.redMaskShift = read8(at + 36);
        this.greenMaskSize = read8(at + 37);
        this.greenMaskShift = read8(at + 38);
        this.blueMaskSize = read8(at + 39);
        this.blueMaskShift = read8(at + 40);
    }
}

// The response to a request, or null if the bootloader gave none. Every
// request has the pointer to it after its ID and its revision.
function response(request: number): number | null {
    const at = read64(request + 40);
    return at === 0 ? null : at;
}

// struct limine_framebuffer_response: the framebuffers there are.
export function framebuffers(request: number): LimineFramebuffer[] {
    const at = response(request);
    if (at === null) {
        return [];
    }
    const count = read64(at + 8);
    const pointers = read64(at + 16);
    return Array.from({ length: count }, (_, i) => new LimineFramebuffer(read64(pointers + i * 8)));
}
