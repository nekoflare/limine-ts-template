// "jsos:intrinsics" on the web.
import { boot } from "./bootloader.ts";

export function print(value: unknown): void {
    postMessage(String(value));
}

// An exception that nobody caught: the page shows it.
addEventListener("error", (event) => {
    event.preventDefault();
    postMessage(event.error);
});

function none(): never {
    throw new Error("There is no inline assembly on the web");
}

export const asm = Object.assign(none, {
    volatile: none,
    goto: none,
    /** Only limine.ts's. */
    global: boot,
});
