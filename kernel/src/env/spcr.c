#include <stddef.h>
#include <stdint.h>
#include <limine.h>
#include <memory.h>
#include <spcr.h>

extern volatile struct limine_hhdm_request limine_hhdm;
extern volatile struct limine_rsdp_request limine_rsdp;

// Tables' fields are not always aligned.
static uint64_t field(const uint8_t *table, size_t offset, size_t size) {
    uint64_t value = 0;
    memcpy(&value, table + offset, size);
    return value;
}

uint64_t spcr_uart(uint8_t type) {
    if (limine_hhdm.response == NULL || limine_rsdp.response == NULL) {
        return 0;
    }
    uint64_t hhdm = limine_hhdm.response->offset;
    const uint8_t *rsdp = limine_rsdp.response->address;
    if (rsdp[15] < 2) {
        return 0;
    }

    const uint8_t *xsdt = (const uint8_t *)(hhdm + field(rsdp, 24, 8));
    size_t length = field(xsdt, 4, 4);
    for (size_t i = 36; i + 8 <= length; i += 8) {
        const uint8_t *table = (const uint8_t *)(hhdm + field(xsdt, i, 8));
        if (memcmp(table, "SPCR", 4) == 0) {
            // Its type, and whether its address is one in memory.
            return table[36] == type && table[40] == 0 ? field(table, 44, 8) : 0;
        }
    }
    return 0;
}
