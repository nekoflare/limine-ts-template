// The Limine boot protocol (kernel/limine-protocol/PROTOCOL.md), with its names.
//
// To add a request: a line in the table, and an export that reads its response.
import { asm } from "jsos:intrinsics";
import { read8, read16, read32, read64, readBytes, readString } from "./memory.ts";

asm.global(`
    .macro limine_request name, id0, id1, parameters:vararg
    .globl limine_\\name
limine_\\name:
    .quad 0xc7b1dd30df4c8b88, 0x0a82e883a194f07b, \\id0, \\id1
    .quad 0 # Revision.
    .quad 0 # The response.
    .ifnb \\parameters
    .quad \\parameters
    .endif
    .endm

    .pushsection .limine_requests_start, "aw"
    .quad 0xf6b8f4b39de7d1ae, 0xfab91a6940fcb9cf, 0x785c6ed015d3e316, 0x181e920a7852b9d9

    .section .limine_requests, "aw"
    .balign 8
    .globl limine_base_revision
limine_base_revision:
    .quad 0xf9562b2d5c95a6c8, 0x6a7b384944536bdc, 6

    limine_request bootloader_info, 0xf55038d8e2a1202f, 0x279426fcf5f59740
    limine_request executable_cmdline, 0x4b161536e598651e, 0xb390ad4a2f1f303a
    limine_request firmware_type, 0x8c2f75d90bef28a8, 0x7045a4688eac00c3
    limine_request hhdm, 0x48dcf1cb8ad2b852, 0x63984e959a98244b
    limine_request framebuffer, 0x9d5827dcd881dd75, 0xa3148604f6fab11b
    limine_request memmap, 0x67cf3d9d378a806f, 0xe304acdfc50c3c62
    limine_request executable_file, 0xad97e90e83f1ed67, 0x31eb5d1c5ff23b69
    limine_request module, 0x3e7e279702be32af, 0xca1c4f3bd1280cee
    limine_request rsdp, 0xc5e77b6b397e7b43, 0x27637845accdcf3c
    limine_request smbios, 0x9e9046f11e095391, 0xaa4a520fefbde5ee
    limine_request efi_system_table, 0x5ceba5163eaaf6d6, 0x0a6981610cf65fcc
    limine_request efi_memmap, 0x7df62a431d6872d5, 0xa4fcdfb3e57306c8
    limine_request date_at_boot, 0x502746e184c088aa, 0xfbc5ec83e6327893
    limine_request executable_address, 0x71ba76863cc55f63, 0xb2644a48c516a487
    limine_request bootloader_performance, 0x6b50ad9bf36d13ad, 0xdc4c7e88fc759e17
    limine_request tsc_frequency, 0x10f2ee1d87d195e4, 0xf747a2b78f6ddb31
    limine_request entropy, 0x65ea80255d5682c5, 0x9117240723f493eb, 16

    .section .limine_requests_end, "aw"
    .quad 0xadc0e0531bb10d03, 0x9572709f31764c62
    .popsection
`);

export interface Request<Response> {
    /** null if the bootloader did not respond. */
    readonly response: Response | null;
}

function request<Response>(address: number, read: (at: number) => Response): Request<Response> {
    const at = read64(address + 40);
    return { response: at === 0 ? null : read(at) };
}

/** An array of pointers to what `read` reads. */
function array<T>(address: number, count: number, read: (at: number) => T): T[] {
    return Array.from({ length: count }, (_, i) => read(read64(address + i * 8)));
}

const baseRevision = asm("lea limine_base_revision(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at;

/** The bootloader sets the revision we ask for to 0 if it knows it. */
export const baseRevisionSupported: boolean = read64(baseRevision + 16) === 0;

export const bootloaderInfoRequest = request(
    asm("lea limine_bootloader_info(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        name: readString(read64(at + 8)),
        version: readString(read64(at + 16)),
    }),
);

export const executableCmdlineRequest = request(
    asm("lea limine_executable_cmdline(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ cmdline: readString(read64(at + 8)) }),
);

export const FIRMWARE_TYPE_X86BIOS = 0;
export const FIRMWARE_TYPE_EFI32 = 1;
export const FIRMWARE_TYPE_EFI64 = 2;

export const firmwareTypeRequest = request(
    asm("lea limine_firmware_type(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ firmwareType: read64(at + 8) }),
);

export const hhdmRequest = request(
    asm("lea limine_hhdm(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        /** Physical memory is mapped from here on. */
        offset: read64(at + 8),
    }),
);

export const FRAMEBUFFER_RGB = 1;

export type VideoMode = ReturnType<typeof videoMode>;
function videoMode(at: number) {
    return {
        /** Bytes from one row to the next. */
        pitch: read64(at),
        width: read64(at + 8),
        height: read64(at + 16),
        ...pixelFormat(at + 24),
    };
}

function pixelFormat(at: number) {
    return {
        /** Bits per pixel. */
        bpp: read16(at),
        memoryModel: read8(at + 2),
        redMaskSize: read8(at + 3),
        redMaskShift: read8(at + 4),
        greenMaskSize: read8(at + 5),
        greenMaskShift: read8(at + 6),
        blueMaskSize: read8(at + 7),
        blueMaskShift: read8(at + 8),
    };
}

export type Framebuffer = ReturnType<typeof framebuffer>;
function framebuffer(at: number) {
    return {
        address: read64(at),
        width: read64(at + 8),
        height: read64(at + 16),
        /** Bytes from one row to the next. */
        pitch: read64(at + 24),
        ...pixelFormat(at + 32),
        edid: readBytes(read64(at + 56), read64(at + 48)),
    };
}

export const framebufferRequest = request(
    asm("lea limine_framebuffer(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => {
        const framebuffers = read64(at + 16);
        const hasModes = read64(at) >= 1;
        return {
            framebuffers: array(framebuffers, read64(at + 8), (fb) => ({
                ...framebuffer(fb),
                modes: hasModes ? array(read64(fb + 72), read64(fb + 64), videoMode) : [],
            })),
        };
    },
);

export const MEMMAP_USABLE = 0;
export const MEMMAP_RESERVED = 1;
export const MEMMAP_ACPI_RECLAIMABLE = 2;
export const MEMMAP_ACPI_NVS = 3;
export const MEMMAP_BAD_MEMORY = 4;
export const MEMMAP_BOOTLOADER_RECLAIMABLE = 5;
export const MEMMAP_EXECUTABLE_AND_MODULES = 6;
export const MEMMAP_FRAMEBUFFER = 7;
export const MEMMAP_RESERVED_MAPPED = 8;

export type MemmapEntry = ReturnType<typeof memmapEntry>;
function memmapEntry(at: number) {
    return {
        /** Physical. */
        base: read64(at),
        length: read64(at + 8),
        type: read64(at + 16),
    };
}

export const memmapRequest = request(
    asm("lea limine_memmap(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ entries: array(read64(at + 16), read64(at + 8), memmapEntry) }),
);

export const MEDIA_TYPE_GENERIC = 0;
export const MEDIA_TYPE_OPTICAL = 1;
export const MEDIA_TYPE_TFTP = 2;

export type File = ReturnType<typeof file>;
function file(at: number) {
    return {
        address: read64(at + 8),
        size: read64(at + 16),
        path: readString(read64(at + 24)),
        string: readString(read64(at + 32)),
        mediaType: read32(at + 40),
        /** From 1 on; 0 if there is none. */
        partitionIndex: read32(at + 56),
        mbrDiskId: read32(at + 60),
        gptDiskUuid: uuid(at + 64),
        gptPartUuid: uuid(at + 80),
        partUuid: uuid(at + 96),
    };
}

function uuid(at: number): string {
    const hex = (value: number, digits: number) => value.toString(16).padStart(digits, "0");
    const d = Array.from(readBytes(at + 8, 8), (byte) => hex(byte, 2)).join("");
    return `${hex(read32(at), 8)}-${hex(read16(at + 4), 4)}-${hex(read16(at + 6), 4)}-${d.slice(0, 4)}-${d.slice(4)}`;
}

export const executableFileRequest = request(
    asm("lea limine_executable_file(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ executableFile: file(read64(at + 8)) }),
);

/** What limine.conf has as `module_path`. */
export const moduleRequest = request(
    asm("lea limine_module(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ modules: array(read64(at + 16), read64(at + 8), file) }),
);

export const rsdpRequest = request(
    asm("lea limine_rsdp(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ address: read64(at + 8) }),
);

export const smbiosRequest = request(
    asm("lea limine_smbios(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        /** 0 if there is none, as the other one. */
        entry32: read64(at + 8),
        entry64: read64(at + 16),
    }),
);

export const efiSystemTableRequest = request(
    asm("lea limine_efi_system_table(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ address: read64(at + 8) }),
);

export const efiMemmapRequest = request(
    asm("lea limine_efi_memmap(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        memmap: read64(at + 8),
        memmapSize: read64(at + 16),
        descSize: read64(at + 24),
        descVersion: read64(at + 32),
    }),
);

export const dateAtBootRequest = request(
    asm("lea limine_date_at_boot(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        /** Seconds since 1970. */
        timestamp: read64(at + 8),
    }),
);

export const executableAddressRequest = request(
    asm("lea limine_executable_address(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        physicalBase: read64(at + 8),
        virtualBase: read64(at + 16),
    }),
);

/** In microseconds, from some point in the past. */
export const bootloaderPerformanceRequest = request(
    asm("lea limine_bootloader_performance(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        resetUsec: read64(at + 8),
        initUsec: read64(at + 16),
        execUsec: read64(at + 24),
    }),
);

export const tscFrequencyRequest = request(
    asm("lea limine_tsc_frequency(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({ frequency: read64(at + 8) }),
);

export const entropyRequest = request(
    asm("lea limine_entropy(%%rip), %[at]", { out: { at: ["=r", "i64"] } }).at,
    (at) => ({
        /** Random bytes. (Those that `crypto` is seeded with are others.) */
        values: readBytes(read64(at + 16), read64(at + 8) * 8),
    }),
);
