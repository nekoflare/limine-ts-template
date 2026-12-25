#include <stdint.h>
#include <arch.h>

// The first serial port. QEMU needs no setting up of it.
#define COM1 0x3f8

void arch_init(void) {
}

void arch_serial_write(char c) {
    uint8_t status;
    do {
        asm volatile ("inb %w1, %b0" : "=a"(status) : "Nd"(COM1 + 5));
    } while ((status & (1 << 5)) == 0);
    asm volatile ("outb %b0, %w1" :: "a"(c), "Nd"(COM1));
}

uint64_t arch_counter(void) {
    uint32_t low, high;
    asm volatile ("rdtsc" : "=a"(low), "=d"(high));
    return (uint64_t)high << 32 | low;
}

void arch_set_thread_pointer(uintptr_t pointer) {
    // IA32_FS_BASE
    asm volatile ("wrmsr" :: "c"(0xc0000100), "a"((uint32_t)pointer), "d"((uint32_t)(pointer >> 32)) : "memory");
}

_Noreturn void arch_halt(void) {
    for (;;) {
        asm volatile ("cli; hlt");
    }
}
