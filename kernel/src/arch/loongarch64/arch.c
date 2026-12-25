#include <stddef.h>
#include <stdint.h>
#include <arch.h>
#include <spcr.h>

static volatile uint8_t *uart;

// Limine maps no devices, so CSR.DMW1 gets a window onto physical memory,
// uncached, at 0x8000000000000000.
void arch_init(void) {
    uint64_t address = spcr_uart(SPCR_16550);
    if (address == 0) {
        return;
    }
    uint64_t window = (uint64_t)1 << 63;
    uint64_t dmw1 = window | 1;
    asm volatile ("csrwr %0, 0x181" : "+r"(dmw1) :: "memory");
    uart = (volatile uint8_t *)(window + address);
}

void arch_serial_write(char c) {
    if (uart == NULL) {
        return;
    }
    while ((uart[5] & (1 << 5)) == 0) {
    }
    uart[0] = (uint8_t)c;
}

uint64_t arch_counter(void) {
    uint64_t count;
    asm volatile ("rdtime.d %0, $zero" : "=r"(count));
    return count;
}

void arch_set_thread_pointer(uintptr_t pointer) {
    asm volatile ("move $tp, %0" :: "r"(pointer) : "memory");
}

_Noreturn void arch_halt(void) {
    for (;;) {
        asm volatile ("idle 0");
    }
}
