#include <stddef.h>
#include <stdint.h>
#include <limine.h>
#include <arch.h>
#include <spcr.h>

#define GIB ((uint64_t)1 << 30)

extern volatile struct limine_hhdm_request limine_hhdm;
extern volatile struct limine_executable_address_request limine_executable_address;

static volatile uint32_t *pl011;
static uint64_t device_table[512] __attribute__((aligned(4096)));

// Limine maps no devices, so the GiB that the serial port is in gets an entry
// of the top level page table that is free, as device memory (Attr2, which
// Limine leaves unused).
void arch_init(void) {
    uint64_t uart = spcr_uart(SPCR_PL011);
    if (uart == 0 || limine_executable_address.response == NULL) {
        return;
    }

    uint64_t mair, ttbr1;
    asm volatile ("mrs %0, mair_el1" : "=r"(mair));
    asm volatile ("msr mair_el1, %0" :: "r"(mair & ~((uint64_t)0xff << 16)));
    asm volatile ("mrs %0, ttbr1_el1" : "=r"(ttbr1));

    // Not executable, accessed, Attr2, a block.
    device_table[0] = (uart & ~(GIB - 1)) | (uint64_t)3 << 53 | 1 << 10 | 2 << 2 | 1;
    uint64_t table = (uint64_t)device_table - limine_executable_address.response->virtual_base
        + limine_executable_address.response->physical_base;

    volatile uint64_t *top = (volatile uint64_t *)(limine_hhdm.response->offset + (ttbr1 & 0xfffffffff000));
    uint64_t i = 0;
    while (top[i] != 0) {
        i++;
    }
    asm volatile ("dsb ishst" ::: "memory");
    top[i] = table | 3;
    asm volatile ("dsb ishst; isb" ::: "memory");

    pl011 = (volatile uint32_t *)(0xffff000000000000 + (i << 39) + (uart & (GIB - 1)));
}

void arch_serial_write(char c) {
    if (pl011 == NULL) {
        return;
    }
    while ((pl011[0x18 / 4] & (1 << 5)) != 0) {
    }
    pl011[0] = (uint8_t)c;
}

uint64_t arch_counter(void) {
    uint64_t count;
    asm volatile ("isb; mrs %0, cntvct_el0" : "=r"(count));
    return count;
}

void arch_set_thread_pointer(uintptr_t pointer) {
    asm volatile ("msr tpidr_el0, %0" :: "r"(pointer) : "memory");
}

_Noreturn void arch_halt(void) {
    for (;;) {
        asm volatile ("wfi");
    }
}
