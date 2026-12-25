// What the runtime of compiled TypeScript (jsc-freestnd-env/) needs from the
// kernel, each in its simplest form.
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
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

// No clock yet: it's 1970.
double jsos_platform_time_ms(void) {
    return 0;
}

double jsos_platform_wall_ms(void) {
    return 0;
}

// Nothing random yet, either: the same numbers at each boot.
int jsos_platform_entropy(void *buffer, size_t n) {
    (void)buffer, (void)n;
    return 0;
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
    void *tls_low, *tls_high;
    tls_init(&tls_low, &tls_high);
    jsos_gc_init(stack_top, tls_low, tls_high);

    jsos_stack_floor(stack_bottom);

    jsos_main();
}
