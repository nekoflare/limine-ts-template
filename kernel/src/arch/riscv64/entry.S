// Turns floating point on, as JavaScript's numbers are doubles, and goes to
// kmain() on a stack of our own.
.section .text
.globl _start
_start:
    li t0, 1 << 13                      // sstatus.FS: Initial
    csrs sstatus, t0
    csrw fcsr, zero

    lla sp, stack_top
    li s0, 0
    li ra, 0
    call kmain
1:  wfi
    j 1b

.section .note.GNU-stack, "", %progbits
