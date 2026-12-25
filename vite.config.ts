// `--arch web`: the kernel in a browser.
import { defineConfig } from "vite";

const here = import.meta.dirname;
const web = `${here}/kernel/src/arch/web`;

// Shared memory needs them, from any server that has what is built.
const headers = {
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
};

export default defineConfig({
    root: web,
    base: "./",
    resolve: {
        alias: { arch: `${web}/arch.ts`, "jsos:intrinsics": `${web}/intrinsics.ts` },
    },
    server: {
        headers,
        fs: { allow: [here] },
        // What the kernel prints is shown in the terminal.
        forwardConsole: { logLevels: ["log"], unhandledErrors: true },
    },
    preview: { headers },
    worker: { format: "es" },
    build: { outDir: `${here}/build/web`, emptyOutDir: true, target: "es2024" },
});
