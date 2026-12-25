// The kernel's entry point: what has to be there before any C can run, and
// then kmain() (env.c). If renaming _start to something else, make sure to
// change the linker script accordingly.
//
// JavaScript's numbers are doubles, which are SSE2's, and Limine leaves SSE
// off. And as recursion in JavaScript may go deep, the stack is a bigger one
// than Limine's, whose end is known: running out of it is a RangeError.
.section .text
.globl _start
_start:
    mov %cr0, %rax
    and $~(1 << 2), %rax                // Not CR0.EM: there is an FPU,
    or $(1 << 1), %rax                  // CR0.MP: and it is to be waited for.
    mov %rax, %cr0
    mov %cr4, %rax
    or $(1 << 9 | 1 << 10), %rax        // CR4.OSFXSR and CR4.OSXMMEXCPT: SSE.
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
