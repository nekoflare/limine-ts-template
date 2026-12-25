#include <stdint.h>
#include <arch.h>

void arch_init(void) {
}

static long sbi_call(long extension, long function, long argument) {
    register long a0 asm ("a0") = argument;
    register long a1 asm ("a1") = 0;
    register long a6 asm ("a6") = function;
    register long a7 asm ("a7") = extension;
    asm volatile ("ecall" : "+r"(a0), "+r"(a1) : "r"(a6), "r"(a7) : "memory");
    return a0;
}

// The firmware's console: sbi_debug_console_write_byte(), or what there was
// before it.
void arch_serial_write(char c) {
    if (sbi_call(0x4442434e, 2, (uint8_t)c) != 0) {
        sbi_call(1, 0, (uint8_t)c);
    }
}

uint64_t arch_counter(void) {
    uint64_t count;
    asm volatile ("rdtime %0" : "=r"(count));
    return count;
}

void arch_set_thread_pointer(uintptr_t pointer) {
    asm volatile ("mv tp, %0" :: "r"(pointer) : "memory");
}

_Noreturn void arch_halt(void) {
    for (;;) {
        asm volatile ("wfi");
    }
}
