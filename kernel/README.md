# The kernel

The TypeScript is compiled ahead of time: there is no JavaScript engine in the
kernel. `tsc` checks its types, `esbuild` makes one file of it,
[jsc](https://github.com/nekoflare/jsc) makes C of that, and the C compiler a
kernel. It runs on [jsc-freestnd-env](https://github.com/nekoflare/jsc-freestnd-env),
a runtime for JavaScript that needs no operating system: garbage collector,
exceptions, promises, and the language's built-in objects.

(On the web there is an engine, the browser's, which runs the TypeScript itself.)

## What is where?

| | |
|---|---|
| `src/main.ts` | the kernel, and where to begin |
| `src/limine.ts` | the Limine boot protocol (below) |
| `src/memory.ts` | reading and writing memory by address |
| `src/jsos.d.ts` | what there is besides JavaScript: inline assembly, `print` to the serial port, `crypto`, `TextEncoder` and so on |
| `src/env/` | what has to be there before any TypeScript can run, in C: a stack, a heap, a clock and thread-local variables |
| `src/arch/` | what each architecture has of its own: the entry point in assembly, the serial port and the CPU's registers in C, and in TypeScript (`import ... from "arch"`) the instructions that read and write memory |

Any `*.ts` file in `src/` that `main.ts` imports, directly or not, gets
into the kernel. So do npm packages, if they need nothing of Node.js or a
browser: `npm install` them. Files in C and assembly (`*.c`, `*.S`) in
`src/` are compiled and linked, too.

## What the bootloader says

Each request of `limine.ts` has a `response`, which is `null` if the bootloader did
not give one:

```ts
import { print } from "jsos:intrinsics";
import * as limine from "./limine.ts";

for (const { base, length, type } of limine.memmapRequest.response?.entries ?? []) {
    if (type === limine.MEMMAP_USABLE) {
        print(`${length} bytes at ${base}`);
    }
}
```

| | |
|---|---|
| `bootloaderInfoRequest` | its name and version |
| `executableCmdlineRequest` | `cmdline` of `limine.conf` |
| `firmwareTypeRequest` | BIOS or UEFI |
| `hhdmRequest` | where physical memory is mapped |
| `framebufferRequest` | the framebuffers, with their modes and EDIDs |
| `memmapRequest` | the memory map |
| `executableFileRequest`, `moduleRequest` | the kernel's file, and those of `module_path` |
| `executableAddressRequest` | where the kernel is in memory |
| `rsdpRequest`, `smbiosRequest` | ACPI's and SMBIOS's tables |
| `efiSystemTableRequest`, `efiMemmapRequest` | UEFI's |
| `dateAtBootRequest`, `tscFrequencyRequest` | the time of day, and how fast the CPU counts |
| `bootloaderPerformanceRequest` | how long booting took |
| `entropyRequest` | random bytes |
| `dtbRequest`, `riscvBspHartidRequest` | the device tree, and RISC-V's boot hart |

Not there: requests that change what the bootloader does (other processors, the
paging mode, the stack's size, another entry point, the IOMMU), Flanterm's
parameters, and the TPM's event log.

## On the web

`src/arch/web/` is what a computer and its bootloader are elsewhere:

| | |
|---|---|
| `bootloader.ts` | 64 MiB of memory, and the responses to the requests of `limine.ts`, laid out in it as the protocol says |
| `arch.ts` | the functions every `arch.ts` has, for that memory |
| `intrinsics.ts` | `jsos:intrinsics`, with `print`, but no assembly |
| `page.ts`, `index.html` | the screen: the kernel is in a worker, and the page draws its framebuffer 60 times a second or so |

There are responses to the requests for the framebuffer, the memory map, the
HHDM, the date, random bytes and the bootloader's name. The others have none
(`null`). To add one, add it to `responses()` in `bootloader.ts`.

Whatever is not in that memory is not mapped, as the address 0: using it throws a
`RangeError`. There are no interrupts, so `halt()` never returns.

## What to know

- Instructions are inline assembly, as GNU C has it, and so is every access to
  memory that is not JavaScript's own (`memory.ts`). What is one architecture's
  belongs in its `arch.ts`, which all have with the same functions. File-scope
  assembly makes data at fixed places: `limine.ts` has the requests that way, and
  is where to add one.
- A number is exact as an integer up to 2 ** 53. Addresses in the higher half
  are above that, but not if they are taken as signed: `0xffff800000000000` is
  `-(2 ** 47)`.
- `read64()` gives such a number, and so rounds what does not fit, as a page
  table's entry with its highest bit set: it loses the lowest ones. Read those with
  `readBig64()`, and calculate with BigInts. `write64()` takes both.
- An exception that nobody catches ends in `jsos_trap()` (`env.c`), which writes
  it to the serial port, which `npm start` shows in the terminal.
  On `aarch64` and `loongarch64` that is the one in ACPI's SPCR table, if it is a
  PL011 or a 16550; on a machine without ACPI, nothing is printed.
- Never run TypeScript in an interrupt handler: the runtime is not reentrant.
  Have the handler, in C or assembly, note what happened, and look at it from a
  loop.
- What promises have to do is done when the top level has ended. A kernel that
  uses them must not end it with `hcf()`. `await` is for `async` functions: the
  top level cannot have it yet.
- `Date`, `Math.random()` and `crypto.getRandomValues()` work: `env.c` has the time
  of day and a seed from the bootloader, and counts on with the CPU's counter.
  (The UEFI firmware that `npm start` has for `riscv64` does not know the date.)
- The heap is 32 MiB, in its simplest form (`env.c`).
- The kernel uses floating point, as JavaScript's numbers are doubles: it needs an
  `rv64gc` CPU on `riscv64`, and one with double precision on `loongarch64`.
- Debug information is that of the TypeScript, so a debugger shows its lines. The C
  that jsc made of it is `build/ARCH/main.c`.
