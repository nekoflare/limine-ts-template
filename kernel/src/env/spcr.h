#ifndef SPCR_H
#define SPCR_H

#include <stdint.h>

#define SPCR_16550 0
#define SPCR_PL011 3

// The physical address of the serial port, as ACPI's SPCR table has it. 0 if
// there is none, or if it is not of this type.
uint64_t spcr_uart(uint8_t type);

#endif
