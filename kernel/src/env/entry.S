// Turns SSE on, as JavaScript's numbers are doubles, and goes to kmain() on a
// stack of our own.
.section .text
.globl _start
_start:
    mov %cr0, %rax
    and $~(1 << 2), %rax                // CR0.EM
    or $(1 << 1), %rax                  // CR0.MP
    mov %rax, %cr0
    mov %cr4, %rax
    or $(1 << 9 | 1 << 10), %rax        // CR4.OSFXSR, CR4.OSXMMEXCPT
    mov %rax, %cr4

    lea stack_top(%rip), %rsp
    xor %ebp, %ebp
    call kmain
1:  hlt
    jmp 1b

.section .bss
.balign 16
.globl stack_bottom, stack_top
stack_bottom:
    .skip 1 << 20
stack_top:

.section .note.GNU-stack, "", @progbits
