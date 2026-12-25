// Turns floating point on, as JavaScript's numbers are doubles, and goes to
// kmain() on a stack of our own.
.section .text
.globl _start
_start:
    mov x0, #(3 << 20)                  // CPACR_EL1.FPEN
    msr cpacr_el1, x0
    isb

    adrp x0, stack_top
    add x0, x0, :lo12:stack_top
    mov sp, x0
    mov x29, xzr
    mov x30, xzr
    bl kmain
1:  wfi
    b 1b

.section .note.GNU-stack, "", %progbits
