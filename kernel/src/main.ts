import { asm } from "jsos:intrinsics";
import { LIMINE_FRAMEBUFFER_RGB, type LimineFramebuffer, framebuffers, read64, write32 } from "./limine.ts";

// Set the base revision to 6, this is recommended as this is the latest base
// revision described by the Limine boot protocol specification. See
// specification for further info.
asm.global(`
    .pushsection .limine_requests, "aw"
    .balign 8
    .globl limine_base_revision
limine_base_revision:
    .quad 0xf9562b2d5c95a6c8, 0x6a7b384944536bdc, 6
    .popsection
`);

// The Limine requests can be placed anywhere, in any module. They are memory
// that the bootloader finds and writes to, laid out as the specification has
// it: a request's ID, its revision, and the pointer to the response, which is
// the bootloader's to fill in.
asm.global(`
    .pushsection .limine_requests, "aw"
    .balign 8
    .globl framebuffer_request
framebuffer_request:
    .quad 0xc7b1dd30df4c8b88, 0x0a82e883a194f07b, 0x9d5827dcd881dd75, 0xa3148604f6fab11b
    .quad 0
    .quad 0
    .popsection
`);

// Finally, define the start and end markers for the Limine requests. These can
// also be moved anywhere, to any module, as seen fit.
asm.global(`
    .pushsection .limine_requests_start, "aw"
    .balign 8
    .quad 0xf6b8f4b39de7d1ae, 0xfab91a6940fcb9cf, 0x785c6ed015d3e316, 0x181e920a7852b9d9
    .popsection

    .pushsection .limine_requests_end, "aw"
    .balign 8
    .quad 0xadc0e0531bb10d03, 0x9572709f31764c62
    .popsection
`);

// Halt and catch fire function.
function hcf(): never {
    for (;;) {
        asm.volatile("hlt", { clobber: ["memory"] });
    }
}

// Scale an 8-bit colour channel value to the size the framebuffer gives the
// channel and move it into place within a pixel.
function fbChannel(value: number, maskSize: number, maskShift: number): number {
    const max = 2 ** maskSize - 1;
    return (Math.trunc((value * max) / 255) << maskShift) >>> 0;
}

// Build a pixel from 8-bit red, green, and blue values following the channel
// layout of the framebuffer.
function fbPixel(fb: LimineFramebuffer, red: number, green: number, blue: number): number {
    return (
        (fbChannel(red, fb.redMaskSize, fb.redMaskShift) |
            fbChannel(green, fb.greenMaskSize, fb.greenMaskShift) |
            fbChannel(blue, fb.blueMaskSize, fb.blueMaskShift)) >>>
        0
    );
}

// Print a nice pattern to a framebuffer as an example.
function fbPattern(fb: LimineFramebuffer): void {
    for (let y = 0; y < fb.height; y++) {
        for (let x = 0; x < fb.width; x++) {
            const blue = Math.trunc((x * 255) / fb.width);
            const green = Math.trunc((y * 255) / fb.height);
            write32(fb.address + y * fb.pitch + x * 4, fbPixel(fb, 0, green, blue));
        }
    }
}

// The following will be our kernel's entry point: a module's top level is what
// runs. What comes before it, so that TypeScript can run at all, is in env/.

// Ensure the bootloader actually understands our base revision (see spec): it
// sets the last of the three numbers to 0.
const { baseRevision } = asm("lea limine_base_revision(%%rip), %[baseRevision]", { out: { baseRevision: ["=r", "i64"] } });
if (read64(baseRevision + 16) !== 0) {
    hcf();
}

// Ensure we got a framebuffer.
const { framebufferRequest } = asm("lea framebuffer_request(%%rip), %[framebufferRequest]", {
    out: { framebufferRequest: ["=r", "i64"] },
});
const fbs = framebuffers(framebufferRequest);
if (fbs.length < 1) {
    hcf();
}

// Print the pattern to every framebuffer.
for (const fb of fbs) {
    // Ensure the framebuffer has 32-bit RGB pixels, the only kind we handle.
    if (fb.memoryModel !== LIMINE_FRAMEBUFFER_RGB || fb.bpp !== 32) {
        hcf();
    }

    fbPattern(fb);
}

// We're done, just hang...
hcf();
