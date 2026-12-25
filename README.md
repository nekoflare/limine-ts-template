# Limine TypeScript Template

This repository will demonstrate how to set up a basic kernel in TypeScript
using Limine.

See `kernel/README.md` for how the kernel is made, and what to know when writing
one in TypeScript.

## How to use this?

### Dependencies

Any `npm` command depends on [Node.js](https://nodejs.org) 24.2 or later.

It is recommended to build this project using a standard UNIX-like system,
using a Clang/LLVM toolchain capable of cross compilation.

Running `npm install` requires `git`, used to fetch the kernel's dependencies
that are not on npm (see `gitDependencies` in `package.json`).

Building also requires `tar`, used to extract the Limine release and the EDK2
OVMF firmware images, and, for `x86_64`, a C compiler for the host (`cc` by
default, see the `HOST_CC` environment variable), used to build the `limine` host
utility.

Additionally, building an ISO with `npm run build` requires `xorriso`, and
building a HDD/USB image with `npm run build -- --hdd` requires `sgdisk` (usually
from `gdisk` or `gptfdisk` packages) and `mtools`.

Assembly files with the `*.S` extension are built using the same toolchain as
the C sources. `npm start` requires `qemu`.

The `web` target requires only Node.js, `git` and a browser.

### Toolchain selection

The `CC` environment variable can be used to set the C compiler. It is `clang` by
default.

For example:
```
CC=gcc npm run build
```
or:
```
CC=aarch64-elf-gcc npm run build -- --arch aarch64
```

The kernel is linked through the compiler driver, using its default linker for
GCC and LLD for Clang. A different linker can be picked by adding a `-fuse-ld=`
option to `LDFLAGS`.

Link-time optimisation can be enabled by adding `-flto` to `CFLAGS`, for
example:
```
CFLAGS='-g -O2 -pipe -flto' npm run build
```

### Architectural targets

The `--arch` option determines the target architecture to build the kernel and
image for.

The default is `x86_64`. Other options include: `aarch64`, `loongarch64`,
`riscv64`, and `web`.

For example:
```
npm start -- --arch aarch64
```

### The web

The `web` target runs the same kernel in a browser, and shows its framebuffer in
the page.

Running `npm start -- --arch web` will start a [Vite](https://vite.dev) server.
What the kernel prints is shown in the terminal, and the kernel is started again
whenever one of its files changes. Options after a second `--` are passed on to
`vite`, for example:
```
npm start -- --arch web -- --port 8080 --open
```

Running `npm run build -- --arch web` will generate `build/web/`, suitable for any
web server that uses HTTPS and sends the headers in `vite.config.ts`.

### npm scripts

Running `npm install` will fetch the kernel's dependencies. This has to be done
first.

Running `npm run build` will compile the kernel (from the `kernel/` directory) and
then generate a bootable ISO image, in `build/`.

Running `npm run build -- --hdd` will compile the kernel and then generate a raw
image suitable to be flashed onto a USB stick or hard drive/SSD.

Running `npm start` will build the kernel and a bootable ISO (equivalent to
`npm run build`) and then run it using `qemu` (if installed), with KVM if the host
has it. What the kernel prints is shown in the terminal.

Running `npm start -- --hdd` will build the kernel and a raw HDD image (equivalent
to `npm run build -- --hdd`) and then run it using `qemu` (if installed).

For x86_64, adding `--bios` to `npm start` boots `qemu` using the default SeaBIOS
firmware instead of OVMF.

Options after a second `--` are passed on to `qemu`, for example:
```
npm start -- --bios -- -smp 4
```

Running `npm run typecheck` will only check the types, and `npm run clean` will
remove what was built.

## Licence

That of the C template, 0BSD (`LICENSE`): do what you want with it.

The runtime that is linked into the kernel is under the MIT licence. So whoever
gives a kernel to others has to include `kernel/deps/jsc-freestnd-env/LICENSE` with
it.
