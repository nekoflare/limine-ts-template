# Limine TypeScript Template

This repository will demonstrate how to set up a basic kernel in TypeScript
using Limine. It is the [Limine C template](https://github.com/Limine-Bootloader/limine-c-template)
again, and draws the same picture.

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
| `kernel/src/arch/` | what each architecture has of its own: the entry point in assembly, the serial port and the CPU's registers in C, and in TypeScript (`import ... from "arch"`) the instructions that read and write memory |

Any `*.ts` file in `kernel/src/` that `main.ts` imports, directly or not, gets
into the kernel. So do npm packages, if they need nothing of Node.js or a
browser: `npm install` them in `kernel/`. Files in C and assembly are compiled
and linked, too.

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
  it to the serial port: `make run QEMUFLAGS="-m 2G -serial stdio"` shows it.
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
  (The UEFI firmware that `make ARCH=riscv64 run` has does not know the date.)
- The heap is 32 MiB, in its simplest form (`env.c`).

## How to use this?

### Dependencies

Any `make` command depends on GNU make (`gmake`) and is expected to be run
using it. This usually means using `make` on most GNU/Linux distros, or `gmake`
on other non-GNU systems.

It is recommended to build this project using a standard UNIX-like system,
using a Clang/LLVM toolchain capable of cross compilation.

Building also requires [Node.js](https://nodejs.org) (tried with 26) with `npm`, used
to run the compilers, `git`, used to fetch the kernel's dependencies (see
`kernel/get-deps`), `curl`, used to download the Limine release and the EDK2
OVMF firmware images, and a C compiler for the host (`cc` by default, see the
`HOST_CC` `make` variable), used to build the `limine` host utility.

Additionally, building an ISO with `make all` requires `xorriso`, and building
a HDD/USB image with `make all-hdd` requires `sgdisk` (usually from `gdisk` or
`gptfdisk` packages) and `mtools`.

Assembly files with the `*.S` extension are built using the same toolchain as
the C sources. Only `*.asm` files, which are built for `x86_64` alone and of
which the template ships none, require `nasm`. The `run` targets require
`qemu`.

### Toolchain selection

The `TOOLCHAIN` and `TOOLCHAIN_PREFIX` `make` variables can be used to set the
toolchain. `TOOLCHAIN` can be set to `llvm` to use Clang/LLVM.

For example:
```
make TOOLCHAIN=llvm
```
or:
```
make TOOLCHAIN_PREFIX=x86_64-elf-
```

The kernel is linked through the compiler driver, using its default linker for
GCC and LLD for Clang. A different linker can be picked by adding a `-fuse-ld=`
option to `LDFLAGS`.

Link-time optimisation can be enabled by adding `-flto` to `CFLAGS`, for
example:
```
make CFLAGS='-g -O2 -pipe -flto'
```

Debug information is that of the TypeScript, so a debugger shows its lines.
`JSCFLAGS=` leaves that out, and shows the C that jsc made of it
(`main.c` in `kernel/obj-x86_64/`).

### Architectural targets

The `ARCH` make variable determines the target architecture to build the kernel
and image for.

The default `ARCH` is `x86_64`. Other options include: `aarch64`,
`loongarch64`, and `riscv64`. They need a toolchain that compiles for them, such
as Clang's:
```
make ARCH=aarch64 TOOLCHAIN=llvm run
```

The kernel uses floating point, as JavaScript's numbers are doubles: it needs an
`rv64gc` CPU on `riscv64`, and one with double precision on `loongarch64`.

### Makefile targets

Running `make all` will compile the kernel (from the `kernel/` directory) and
then generate a bootable ISO image.

Running `make all-hdd` will compile the kernel and then generate a raw image
suitable to be flashed onto a USB stick or hard drive/SSD.

Running `make run` will build the kernel and a bootable ISO (equivalent to make
all) and then run it using `qemu` (if installed).

The `run` targets use KVM if the host has it and is of the same architecture, and
emulate a CPU otherwise.

Running `make run-hdd` will build the kernel and a raw HDD image (equivalent to
make all-hdd) and then run it using `qemu` (if installed).

For x86_64, the `run-bios` and `run-hdd-bios` targets are equivalent to their
non `-bios` counterparts except that they boot `qemu` using the default SeaBIOS
firmware instead of OVMF.

## Licence

That of the C template, 0BSD (`LICENSE`): do what you want with it.

The runtime that is linked into the kernel is under the MIT licence. So whoever
gives a kernel to others has to include `kernel/jsc-freestnd-env/LICENSE` with it.
