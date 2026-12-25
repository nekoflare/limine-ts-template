import { asm } from "jsos:intrinsics";
import { read8, read16, read64 } from "./memory.ts";

// The Limine boot protocol, as far as the kernel uses it: what limine.h is to
// a kernel in C. See the specification (kernel/limine-protocol/PROTOCOL.md)
// for the rest.
//
// The requests have to be in the kernel's file, where the bootloader finds
// them between two markers and fills in the responses. So they are data in
// assembly, laid out as the specification has them. Another one goes with
// these: its ID, its revision, and room for the pointer to its response.
asm.global(`
    .pushsection .limine_requests_start, "aw"
    .quad 0xf6b8f4b39de7d1ae, 0xfab91a6940fcb9cf, 0x785c6ed015d3e316, 0x181e920a7852b9d9

    .section .limine_requests, "aw"
    .balign 8
    .globl limine_base_revision, limine_framebuffer_request
limine_base_revision:
    .quad 0xf9562b2d5c95a6c8, 0x6a7b384944536bdc, 6
limine_framebuffer_request:
    .quad 0xc7b1dd30df4c8b88, 0x0a82e883a194f07b, 0x9d5827dcd881dd75, 0xa3148604f6fab11b, 0, 0

    .section .limine_requests_end, "aw"
    .quad 0xadc0e0531bb10d03, 0x9572709f31764c62
    .popsection
`);

// Whether the bootloader understands our base revision. We ask for 6, which is
// the latest one that the specification describes; a bootloader that knows it
// puts a 0 in its place.
export function baseRevisionSupported(): boolean {
    const { at } = asm("lea limine_base_revision(%%rip), %[at]", { out: { at: ["=r", "i64"] } });
    return read64(at + 16) === 0;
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

// The framebuffers there are: none, too, if the bootloader did not respond.
export function framebuffers(): LimineFramebuffer[] {
    const { request } = asm("lea limine_framebuffer_request(%%rip), %[request]", { out: { request: ["=r", "i64"] } });
    const response = read64(request + 40);
    if (response === 0) {
        return [];
    }

    // struct limine_framebuffer_response: a revision, how many there are, and
    // an array of pointers to them.
    const count = read64(response + 8);
    const pointers = read64(response + 16);
    return Array.from({ length: count }, (_, i) => new LimineFramebuffer(read64(pointers + i * 8)));
}
