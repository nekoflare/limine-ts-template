// What there has to be for TypeScript to run: jsc makes C of it, which runs on
// the runtime in jsc-freestnd-env/ (the garbage collector, objects, strings,
// and so on), and that needs a few things of the kernel. They are all here,
// each in its simplest form, and are yours to make better.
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

// ------------------------------------------------------------------- output

// The first serial port, which is there without any setting up in QEMU
// (`make run QEMUFLAGS="-m 2G -serial stdio"` shows it).
static void serial_write(const char *s, size_t n) {
    for (size_t i = 0; i < n; i++) {
        uint8_t ready;
        do {
            asm volatile ("inb %w1, %b0" : "=a"(ready) : "Nd"(0x3f8 + 5));
        } while ((ready & (1 << 5)) == 0);
        asm volatile ("outb %b0, %w1" :: "a"(s[i]), "Nd"(0x3f8));
    }
}

// `print` of "jsos:intrinsics": a line of text.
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

// The end: an exception that nobody caught, for example, whose message this
// is. There is nothing to go back to.
_Noreturn void jsos_trap(const char *message) {
    serial_write(message, strlen(message));
    serial_write("\n", 1);
    for (;;) {
        asm volatile ("cli; hlt");
    }
}

// ------------------------------------------------------------------- memory

// The heap: 32 MiB of the kernel's own, a page at a time. (With the memory map
// and higher half direct map requests of Limine it could be all of the
// computer's.)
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

// ----------------------------------------------- clocks and random numbers

// No clock yet, so `Date` says that it's 1970.
double jsos_platform_time_ms(void) {
    return 0;
}

double jsos_platform_wall_ms(void) {
    return 0;
}

// Nor anything random: 0 says so. `Math.random` gives the same numbers each
// time the kernel is booted, and so do keys made with `crypto`.
int jsos_platform_entropy(void *buffer, size_t n) {
    (void)buffer, (void)n;
    return 0;
}

// ---------------------------------------------------- thread-local variables

// Compiled code and the runtime have their state in thread-local variables,
// as there may be several worlds of JavaScript at once (threads of the
// kernel's, say). Here it's one. The linker script says where what they are at
// first is.
extern const uint8_t __tdata_start[], __tdata_end[], __tbss_end[], __tls_align[];

// Libraries that are loaded later would need more of it. There are none.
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

    // The FS segment's base (the MSR IA32_FS_BASE) is where they're found.
    uintptr_t pointer = jsos_tls_block_init(&image, block);
    asm volatile ("wrmsr" :: "c"(0xc0000100), "a"((uint32_t)pointer), "d"((uint32_t)(pointer >> 32)) : "memory");
    jsos_tls_block_range(&image, pointer, low, high);
}

// -------------------------------------------------------------------- kmain

extern uint8_t stack_bottom[], stack_top[];

// The compiled program: src/main.ts, and all it imports.
void jsos_main(void);

void kmain(void) {
    void *tls_low, *tls_high;
    tls_init(&tls_low, &tls_high);
    jsos_gc_init(stack_top, tls_low, tls_high);

    jsos_stack_floor(stack_bottom);

    // The top level, and then what promises have left to do. If that ends, too,
    // the kernel hangs (entry.S).
    jsos_main();
}
