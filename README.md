# Limine TypeScript Template

This repository will demonstrate how to set up a basic kernel in TypeScript
using Limine. It is the [Limine C template](https://github.com/Limine-Bootloader/limine-c-template)
again, and draws the same picture.

```
npm install
npm start
```

The TypeScript is compiled ahead of time: there is no JavaScript engine in the
kernel. `tsc` checks its types, `esbuild` makes one file of it,
[jsc](https://github.com/nekoflare/jsc) makes C of that, and the C compiler a
kernel. It runs on [jsc-freestnd-env](https://github.com/nekoflare/jsc-freestnd-env),
a runtime for JavaScript that needs no operating system: garbage collector,
exceptions, promises, and the language's built-in objects.

## What is where?

| | |
|---|---|
| `kernel/src/main.ts` | the kernel, and where to begin |
| `kernel/src/limine.ts` | the Limine boot protocol (below) |
| `kernel/src/memory.ts` | reading and writing memory by address |
| `kernel/src/jsos.d.ts` | what there is besides JavaScript: inline assembly, `print` to the serial port, `crypto`, `TextEncoder` and so on |
| `kernel/src/env/` | what has to be there before any TypeScript can run, in C: a stack, a heap, a clock and thread-local variables |
| `scripts/` | what `npm install`, `npm run build` and `npm start` do |
| `kernel/src/arch/` | what each architecture has of its own: the entry point in assembly, the serial port and the CPU's registers in C, and in TypeScript (`import ... from "arch"`) the instructions that read and write memory |

Any `*.ts` file in `kernel/src/` that `main.ts` imports, directly or not, gets
into the kernel. So do npm packages, if they need nothing of Node.js or a
browser: `npm install` them. Files in C and assembly (`*.c`, `*.S`) in
`kernel/src/` are compiled and linked, too.

### What the bootloader says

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

### What to know when writing a kernel in it

- Instructions are inline assembly, as GNU C has it, and so is every access to
  memory that is not JavaScript's own (`memory.ts`). What is one architecture's
  belongs in its `arch.ts`, which all have with the same functions. File-scope
  assembly makes data at fixed places: `limine.ts` has the requests that way, and
  is where to add one.
- A number is exact as an integer up to 2 ** 53. Addresses in the higher half
  are above that, but not if they are taken as signed: `0xffff800000000000` is
  `-(2 ** 47)`.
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

## How to use this?

### Dependencies

- [Node.js](https://nodejs.org) 24.2 or later (tried with 26), with `npm`
- `git`
- Clang and LLD, which compile for all architectures, or GCC (below)
- `xorriso` for the image of a CD, or `sgdisk` (usually from `gdisk` or `gptfdisk`
  packages) and `mtools` for that of a disk
- for `x86_64`, a C compiler for the computer itself (`cc`, or what `HOST_CC` says),
  which builds Limine's utility
- `qemu`, to run it

`npm install` gets the rest: the packages in `package.json`, and its
`gitDependencies`, which are not on npm, into `kernel/deps/`. To have another
version of one, change its commit there, and `npm install` again. Limine and the
UEFI firmware are downloaded when they are first needed, into `downloads/`.

### Commands

| | |
|---|---|
| `npm start` | builds the kernel and a bootable image, and runs it in QEMU |
| `npm run build` | only builds them: `build/ARCH/kernel` and `build/ARCH/template.iso` |
| `npm run typecheck` | checks the types of the kernel and of the scripts |
| `npm run clean` | removes what was built |

`npm start` and `npm run build` have options, which come after a `--`:

| | |
|---|---|
| `--arch ARCH` | `x86_64` (the default), `aarch64`, `riscv64` or `loongarch64` |
| `--hdd` | the image of a disk, `template.hdd`, which can be written to a USB stick, instead of one of a CD |
| `--bios` | (`npm start`) boots by BIOS, not UEFI; for `x86_64` alone |
| `-- ...` | (`npm start`) options for QEMU |

For example:
```
npm start -- --arch aarch64
npm start -- --bios --hdd -- -smp 4
```

QEMU uses KVM if the host has it and is of the same architecture, and emulates a
CPU otherwise.

The kernel uses floating point, as JavaScript's numbers are doubles: it needs an
`rv64gc` CPU on `riscv64`, and one with double precision on `loongarch64`.

### Compilers

These environment variables are for the C compiler:

| | |
|---|---|
| `CC` | the compiler: `clang` by default. A GCC has to be one for the architecture: `CC=gcc` on an `x86_64` computer, or `CC=aarch64-elf-gcc` |
| `CFLAGS` | `-g -O2 -pipe` by default. With `-flto` added there is link-time optimisation |
| `LDFLAGS` | more options for linking |
| `VERBOSE` | `VERBOSE=1` shows the command that failed |

Debug information is that of the TypeScript, so a debugger shows its lines. The C
that jsc made of it is `build/ARCH/main.c`.

## Licence

That of the C template, 0BSD (`LICENSE`): do what you want with it.

The runtime that is linked into the kernel is under the MIT licence. So whoever
gives a kernel to others has to include `kernel/deps/jsc-freestnd-env/LICENSE` with
it.
