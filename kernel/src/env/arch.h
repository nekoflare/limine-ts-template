// What each architecture has of its own (src/arch/).
#ifndef ARCH_H
#define ARCH_H

#include <stdint.h>

// Finds the serial port.
void arch_init(void);
void arch_serial_write(char c);

// The counter whose frequency is Limine's "TSC frequency".
uint64_t arch_counter(void);

void arch_set_thread_pointer(uintptr_t pointer);
_Noreturn void arch_halt(void);

#endif
