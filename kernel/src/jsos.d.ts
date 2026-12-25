// What jsc has for a kernel besides JavaScript.
declare module "jsos:intrinsics" {
    /** Writes a line of text (env/env.c: to the serial port). */
    export function print(value: unknown): void;

    /**
     * An operand's C type: integers (from numbers, truncated, modulo 2^n; to
     * numbers, exact below 2^53), floats, and pointers (a number, or an
     * ArrayBuffer's or a view's data; to a number).
     */
    export type AsmType = "u8" | "u16" | "u32" | "u64" | "i8" | "i16" | "i32" | "i64" | "f32" | "f64" | "ptr";
    /** An output: [constraint (`=...`), type]. */
    export type AsmOut = readonly [constraint: string, type: AsmType];
    /** An input, or (`inout`) an operand that's read and written, `+...`: [constraint, type, value]. */
    export type AsmIn = readonly [constraint: string, type: AsmType, value: number | ArrayBufferLike | ArrayBufferView];
    export interface AsmOperands<O extends Record<string, AsmOut>, IO extends Record<string, AsmIn>> {
        out?: O;
        in?: Record<string, AsmIn>;
        inout?: IO;
        clobber?: readonly string[];
    }
    /** The outputs, by name. */
    export type AsmResult<O, IO> = { [K in keyof O | keyof IO]: number };
    /**
     * Inline assembly, as GNU C's extended asm: the template's `%[name]`s are
     * the operands, constraints and clobbers are GNU's, and the call gives the
     * outputs by name. Everything but the inputs' values is a literal.
     *
     *     const { value } = asm.volatile("inb %w[port], %b[value]", {
     *         out: { value: ["=a", "u8"] },
     *         in: { port: ["Nd", "u16", port] },
     *     });
     */
    export const asm: {
        <O extends Record<string, AsmOut> = {}, IO extends Record<string, AsmIn> = {}>(
            template: string,
            operands?: AsmOperands<O, IO>,
        ): AsmResult<O, IO>;
        /** `asm volatile`: never removed, nor moved across other volatile asm. */
        volatile<O extends Record<string, AsmOut> = {}, IO extends Record<string, AsmIn> = {}>(
            template: string,
            operands?: AsmOperands<O, IO>,
        ): AsmResult<O, IO>;
        /** `asm goto`: the label (`%l[name]`) it went to, or undefined if it fell through. */
        goto<const L extends string>(
            template: string,
            operands: { in?: Record<string, AsmIn>; clobber?: readonly string[]; labels: readonly L[] },
        ): L | undefined;
        /** File-scope asm, as a statement at a module's top level. */
        global(template: string): void;
    };
}

declare const crypto: {
    getRandomValues<T extends ArrayBufferView>(array: T): T;
    randomUUID(): string;
};

declare class TextEncoder {
    readonly encoding: string;
    encode(input?: string): Uint8Array<ArrayBuffer>;
    encodeInto(source: string, destination: Uint8Array): { read: number; written: number };
}

declare class TextDecoder {
    constructor(label?: string, options?: { fatal?: boolean; ignoreBOM?: boolean });
    readonly encoding: string;
    readonly fatal: boolean;
    readonly ignoreBOM: boolean;
    decode(input?: ArrayBufferLike | ArrayBufferView, options?: { stream?: boolean }): string;
}

declare function queueMicrotask(callback: () => void): void;
