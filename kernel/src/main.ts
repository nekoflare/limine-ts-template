import { asm } from "jsos:intrinsics";
import * as limine from "./limine.ts";
import { write32 } from "./memory.ts";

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
function fbPixel(fb: limine.Framebuffer, red: number, green: number, blue: number): number {
    return (
        (fbChannel(red, fb.redMaskSize, fb.redMaskShift) |
            fbChannel(green, fb.greenMaskSize, fb.greenMaskShift) |
            fbChannel(blue, fb.blueMaskSize, fb.blueMaskShift)) >>>
        0
    );
}

// Print a nice pattern to a framebuffer as an example.
function fbPattern(fb: limine.Framebuffer): void {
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

// Ensure the bootloader actually understands our base revision (see spec).
if (!limine.baseRevisionSupported) {
    hcf();
}

// Ensure we got a framebuffer.
const { response } = limine.framebufferRequest;
if (response === null || response.framebuffers.length < 1) {
    hcf();
}

// Print the pattern to every framebuffer.
for (const fb of response.framebuffers) {
    // Ensure the framebuffer has 32-bit RGB pixels, the only kind we handle.
    if (fb.memoryModel !== limine.FRAMEBUFFER_RGB || fb.bpp !== 32) {
        hcf();
    }

    fbPattern(fb);
}

// We're done, just hang...
hcf();
