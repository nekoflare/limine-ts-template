// Turns floating point on, as JavaScript's numbers are doubles, and goes to
// kmain() on a stack of our own.
.section .text
.globl _start
_start:
    li.w $t0, 1                         // CSR.EUEN.FPE
    csrwr $t0, 0x2

    la.pcrel $sp, stack_top
    move $fp, $zero
    move $ra, $zero
    bl kmain
1:  idle 0
    b 1b

.section .note.GNU-stack, "", %progbits
