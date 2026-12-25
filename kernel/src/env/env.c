// What the runtime of compiled TypeScript (jsc-freestnd-env/) needs from the
// kernel, each in its simplest form.
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <limine.h>
#include <memory.h>
#include <exception.h>
#include <gc.h>
#include <jsstring.h>
#include <platform.h>
#include <tls.h>
#include <value.h>

// The first serial port. QEMU needs no setting up of it.
static void serial_write(const char *s, size_t n) {
    for (size_t i = 0; i < n; i++) {
        uint8_t ready;
        do {
            asm volatile ("inb %w1, %b0" : "=a"(ready) : "Nd"(0x3f8 + 5));
        } while ((ready & (1 << 5)) == 0);
        asm volatile ("outb %b0, %w1" :: "a"(s[i]), "Nd"(0x3f8));
    }
}

// `print` of "jsos:intrinsics".
jsval jsos_intrinsic_print(jsval value) {
    jsval string = jsos_to_string(value);
    static char line[4096];
    size_t n = jsos_string_to_utf8(string, NULL);
    if (n < sizeof(line)) {
        jsos_string_to_utf8(string, line);
        serial_write(line, n);
    } else {
        serial_write("(a line too long to print)", 26);
    }
    serial_write("\n", 1);
    return JS_UNDEFINED;
}

// The end: an exception that nobody caught, for example.
_Noreturn void jsos_trap(const char *message) {
    serial_write(message, strlen(message));
    serial_write("\n", 1);
    for (;;) {
        asm volatile ("cli; hlt");
    }
}

// The heap: 32 MiB, a page at a time.
#define PAGE_SIZE 4096
#define HEAP_PAGES 8192

static uint8_t heap[HEAP_PAGES][PAGE_SIZE] __attribute__((aligned(1 << 20)));
static bool heap_used[HEAP_PAGES];

// `size` is a multiple of 4096, `align` a power of two that's at least that.
void *jsos_platform_alloc(size_t size, size_t align) {
    size_t pages = size / PAGE_SIZE, step = align / PAGE_SIZE;
    if (align > 1 << 20) {
        return NULL;
    }
    for (size_t first = 0; first + pages <= HEAP_PAGES; first += step) {
        size_t n = 0;
        while (n < pages && !heap_used[first + n]) {
            n++;
        }
        if (n == pages) {
            memset(&heap_used[first], true, pages);
            return memset(heap[first], 0, size);
        }
    }
    return NULL;
}

void jsos_platform_free(void *p, size_t size) {
    size_t first = ((uint8_t *)p - heap[0]) / PAGE_SIZE;
    memset(&heap_used[first], false, size / PAGE_SIZE);
}

// These are in limine.ts.
extern volatile struct limine_date_at_boot_request limine_date_at_boot;
extern volatile struct limine_tsc_frequency_request limine_tsc_frequency;
extern volatile struct limine_entropy_request limine_entropy;

static uint64_t tsc_at_boot, tsc_frequency;
static double ms_at_boot;
static uint64_t seed[8];
static size_t seed_count;

static uint64_t rdtsc(void) {
    uint32_t low, high;
    asm volatile ("rdtsc" : "=a"(low), "=d"(high));
    return (uint64_t)high << 32 | low;
}

// Copies the responses, as they are in memory that a kernel may reclaim.
static void clock_and_seed_init(void) {
    tsc_at_boot = rdtsc();
    if (limine_tsc_frequency.response != NULL) {
        tsc_frequency = limine_tsc_frequency.response->frequency;
    }
    if (limine_date_at_boot.response != NULL) {
        ms_at_boot = limine_date_at_boot.response->timestamp * 1000.0;
    }

    // Half of the random numbers are for the seed, which nobody else is to
    // know, and half for limine.ts.
    struct limine_entropy_response *entropy = limine_entropy.response;
    if (entropy != NULL) {
        entropy->value_count /= 2;
        seed_count = entropy->value_count < 8 ? entropy->value_count : 8;
        memcpy(seed, entropy->values + entropy->value_count, seed_count * 8);
    }
}

// Stands still if the bootloader could not tell the frequency.
double jsos_platform_time_ms(void) {
    return tsc_frequency == 0 ? 0 : (rdtsc() - tsc_at_boot) * 1000.0 / tsc_frequency;
}

double jsos_platform_wall_ms(void) {
    return ms_at_boot + jsos_platform_time_ms();
}

// Asked for once. 0 means that random numbers are the same at each boot.
int jsos_platform_entropy(void *buffer, size_t n) {
    size_t size = seed_count * 8 < n ? seed_count * 8 : n;
    memset(buffer, 0, n);
    memcpy(buffer, seed, size);
    memset(seed, 0, sizeof(seed));
    return size != 0;
}

// From the linker script: thread-local variables as they are at first.
extern const uint8_t __tdata_start[], __tdata_end[], __tbss_end[], __tls_align[];

// (For libraries that are loaded later. There are none.)
int jsos_platform_tls_room(void *at, size_t size) {
    (void)at, (void)size;
    return 0;
}

static void tls_init(void **low, void **high) {
    struct jsos_tls_image image = {
        .data = __tdata_start,
        .data_size = __tdata_end - __tdata_start,
        .size = __tbss_end - __tdata_start,
        .align = (size_t)__tls_align
    };
    size_t size = (jsos_tls_block_size(&image) + PAGE_SIZE - 1) & ~(size_t)(PAGE_SIZE - 1);
    void *block = jsos_platform_alloc(size, PAGE_SIZE);
    if (block == NULL) {
        jsos_trap("There is no memory for thread-local variables");
    }

    // IA32_FS_BASE
    uintptr_t pointer = jsos_tls_block_init(&image, block);
    asm volatile ("wrmsr" :: "c"(0xc0000100), "a"((uint32_t)pointer), "d"((uint32_t)(pointer >> 32)) : "memory");
    jsos_tls_block_range(&image, pointer, low, high);
}

extern uint8_t stack_bottom[], stack_top[];

// src/main.ts, compiled.
void jsos_main(void);

void kmain(void) {
    clock_and_seed_init();

    void *tls_low, *tls_high;
    tls_init(&tls_low, &tls_high);
    jsos_gc_init(stack_top, tls_low, tls_high);

    jsos_stack_floor(stack_bottom);

    jsos_main();
}
