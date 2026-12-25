// The Limine boot protocol, all of it that the kernel uses: what limine.h is to
// a kernel in C, and the names are the protocol's. The specification is in
// kernel/limine-protocol/PROTOCOL.md.
//
//     import * as limine from "./limine.ts";
//
//     limine.baseRevisionSupported
//     limine.framebufferRequest.response?.framebuffers
//
// To add a request: its data (the assembly below), a class for its response,
// and a line that exports it, as framebufferRequest has them.
import { asm } from "jsos:intrinsics";
import { read8, read16, read64 } from "./memory.ts";

// ------------------------------------------------------------ the requests' data

// The bootloader looks for the requests in the kernel's file, between two
// markers, and writes its answers there. So they have to be data that is there
// before anything runs, which is assembly's to make. A request is its ID (four
// numbers), its revision, and room for the pointer to the response.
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

/** A request, which was made when the kernel was built. */
export class Request<Response> {
    /** What the bootloader responded, or null if it did not. */
    readonly response: Response | null;

    constructor(address: number, Response: new (address: number) => Response) {
        const response = read64(address + 40);
        this.response = response === 0 ? null : new Response(response);
    }
}

/** An array of pointers, as responses have them: what each of them points to. */
function pointers<T>(address: number, count: number, T: new (address: number) => T): T[] {
    return Array.from({ length: count }, (_, i) => new T(read64(address + i * 8)));
}

// ----------------------------------------------------------------- base revision

const baseRevision = asm("lea limine_base_revision(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at;

/**
 * Whether the bootloader understands the base revision that the kernel asks
 * for: 6, the latest one that the specification describes. (It has set the last
 * of the three numbers to 0 then.)
 */
export const baseRevisionSupported: boolean = read64(baseRevision + 16) === 0;

// ------------------------------------------------------------------- framebuffer

/** `Framebuffer.memoryModel`: pixels are red, green and blue, where the masks say. */
export const FRAMEBUFFER_RGB = 1;

/** struct limine_framebuffer */
export class Framebuffer {
    readonly address: number;
    /** In pixels. */
    readonly width: number;
    readonly height: number;
    /** Bytes from one row to the next. */
    readonly pitch: number;
    /** Bits per pixel. */
    readonly bpp: number;
    readonly memoryModel: number;
    /** How many bits of a pixel a channel has, and where they begin. */
    readonly redMaskSize: number;
    readonly redMaskShift: number;
    readonly greenMaskSize: number;
    readonly greenMaskShift: number;
    readonly blueMaskSize: number;
    readonly blueMaskShift: number;

    constructor(address: number) {
        this.address = read64(address);
        this.width = read64(address + 8);
        this.height = read64(address + 16);
        this.pitch = read64(address + 24);
        this.bpp = read16(address + 32);
        this.memoryModel = read8(address + 34);
        this.redMaskSize = read8(address + 35);
        this.redMaskShift = read8(address + 36);
        this.greenMaskSize = read8(address + 37);
        this.greenMaskShift = read8(address + 38);
        this.blueMaskSize = read8(address + 39);
        this.blueMaskShift = read8(address + 40);
    }
}

/** struct limine_framebuffer_response */
export class FramebufferResponse {
    readonly revision: number;
    readonly framebuffers: readonly Framebuffer[];

    constructor(address: number) {
        this.revision = read64(address);
        this.framebuffers = pointers(read64(address + 16), read64(address + 8), Framebuffer);
    }
}

/** The framebuffers there are. */
export const framebufferRequest = new Request(
    asm("lea limine_framebuffer_request(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    FramebufferResponse,
);
