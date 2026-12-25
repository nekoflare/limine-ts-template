import { asm } from "jsos:intrinsics";
import * as limine from "./limine.ts";
import { write32 } from "./memory.ts";

function hcf(): never {
    for (;;) {
        asm.volatile("hlt", { clobber: ["memory"] });
    }
}

// Scale an 8-bit colour channel and move it into place within a pixel.
function fbChannel(value: number, maskSize: number, maskShift: number): number {
    const max = 2 ** maskSize - 1;
    return (Math.trunc((value * max) / 255) << maskShift) >>> 0;
}

function fbPixel(fb: limine.Framebuffer, red: number, green: number, blue: number): number {
    return (
        (fbChannel(red, fb.redMaskSize, fb.redMaskShift) |
            fbChannel(green, fb.greenMaskSize, fb.greenMaskShift) |
            fbChannel(blue, fb.blueMaskSize, fb.blueMaskShift)) >>>
        0
    );
}

function fbPattern(fb: limine.Framebuffer): void {
    for (let y = 0; y < fb.height; y++) {
        for (let x = 0; x < fb.width; x++) {
            const blue = Math.trunc((x * 255) / fb.width);
            const green = Math.trunc((y * 255) / fb.height);
            write32(fb.address + y * fb.pitch + x * 4, fbPixel(fb, 0, green, blue));
        }
    }
}

// The kernel starts here.
if (!limine.baseRevisionSupported) {
    hcf();
}

const { response } = limine.framebufferRequest;
if (response === null || response.framebuffers.length < 1) {
    hcf();
}

for (const fb of response.framebuffers) {
    // 32-bit RGB is the only kind we handle.
    if (fb.memoryModel !== limine.FRAMEBUFFER_RGB || fb.bpp !== 32) {
        hcf();
    }

    fbPattern(fb);
}

hcf();
