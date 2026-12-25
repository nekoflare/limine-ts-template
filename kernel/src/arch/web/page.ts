// The screen, and the serial port, which is the console. The kernel runs in a
// worker, as it never returns.
export interface Screen {
    width: number;
    height: number;
    /** Red, green and blue, from the lowest byte on. */
    pixels: Uint32Array;
}

function show({ width, height, pixels }: Screen): void {
    const canvas = document.querySelector("canvas")!;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d")!;
    const image = new ImageData(width, height);
    const opaque = new Uint32Array(image.data.buffer);

    function draw(): void {
        for (let i = 0; i < opaque.length; i++) {
            opaque[i] = pixels[i]! | 0xff000000;
        }
        context.putImageData(image, 0, 0);
        requestAnimationFrame(draw);
    }
    draw();
}

if (crossOriginIsolated) {
    const kernel = new Worker(new URL("../../main.ts", import.meta.url), { type: "module" });
    kernel.onmessage = ({ data }: MessageEvent<Screen | string | Error>) => {
        if (typeof data === "string") {
            console.log(data);
        } else if (data instanceof Error) {
            reportError(data);
        } else {
            show(data);
        }
    };
} else {
    document.body.textContent =
        "The kernel's memory is a SharedArrayBuffer, which browsers have only on localhost or by HTTPS, and with the headers of vite.config.ts.";
}
