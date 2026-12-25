.section .bss
.balign 16
.globl stack_bottom, stack_top
stack_bottom:
    .skip 1 << 20
stack_top:

.section .note.GNU-stack, "", %progbits
