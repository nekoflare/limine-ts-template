// What Limine is elsewhere: it has the memory, and puts its responses there, laid
// out as the protocol says.
import type { Screen } from "./page.ts";

const MEMORY = 64 * 2 ** 20;
const WIDTH = 1280;
const HEIGHT = 800;
const PITCH = WIDTH * 4;
const FRAMEBUFFER = MEMORY - PITCH * HEIGHT;

/** Where memory is mapped. All else is not: 0 is no address. */
export const HHDM = -(2 ** 47);
export const memory = new DataView(new SharedArrayBuffer(MEMORY));

const RESPONSES = 0x1000;
const RESPONSES_END = 0x10000;
let end = RESPONSES;

/** Puts bytes and 64-bit numbers one after the other, and says where. */
function put(...values: (number | Uint8Array)[]): number {
    const start = (end + 7) & ~7;
    end = start;
    for (const value of values) {
        const bytes = typeof value === "number" ? new Uint8Array(BigInt64Array.of(BigInt(value)).buffer) : value;
        new Uint8Array(memory.buffer).set(bytes, end);
        end += bytes.length;
    }
    return HHDM + start;
}

function text(string: string, size = string.length + 1): Uint8Array {
    return new TextEncoder().encode(string.padEnd(size, "\0"));
}

function responses(): Record<string, number> {
    // 32 bits, RGB, and each channel's size and shift.
    const format = Uint8Array.of(32, 0, 1, 8, 0, 8, 8, 8, 16, 0, 0, 0, 0, 0, 0, 0);
    const mode = put(PITCH, WIDTH, HEIGHT, format);
    const framebuffer = put(HHDM + FRAMEBUFFER, WIDTH, HEIGHT, PITCH, format, 0, 0, 1, put(mode));
    const memmap = [
        put(RESPONSES, RESPONSES_END - RESPONSES, 5),
        put(RESPONSES_END, FRAMEBUFFER - RESPONSES_END, 0),
        put(FRAMEBUFFER, MEMORY - FRAMEBUFFER, 7),
    ];
    return {
        bootloader_info: put(0, put(text("limine-ts-template")), put(text("web"))),
        hhdm: put(0, HHDM),
        framebuffer: put(1, 1, put(framebuffer)),
        memmap: put(0, memmap.length, put(...memmap)),
        date_at_boot: put(0, Math.floor(Date.now() / 1000)),
        entropy: put(0, 16, put(crypto.getRandomValues(new Uint8Array(128)))),
    };
}

let table = 0;

/** The table of limine.ts. */
export function limineRequests(): number {
    return table;
}

/** Responds to the requests that limine.ts has in its assembly. */
export function boot(assembly: string): void {
    const known = responses();
    const requests = [put(0, 0, 0), text("base_revision", 16)];
    for (const [, name = ""] of assembly.matchAll(/^\s*limine_request (\w+)/gm)) {
        requests.push(put(0, 0, 0, 0, 0, known[name] ?? 0), text(name, (name.length + 8) & ~7));
    }
    table = put(...requests, 0);

    const screen: Screen = { width: WIDTH, height: HEIGHT, pixels: new Uint32Array(memory.buffer, FRAMEBUFFER, WIDTH * HEIGHT) };
    postMessage(screen);
}
