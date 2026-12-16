/*
 * Practical 3.5 (Unit 3): Checksum (one's complement, as in IP, TCP, UDP)
 * Course: PG-C-DSC-422 Data Communication and Networking
 *
 * Sender  : add all the words with one's complement addition: a carry out
 *           of the top bit is wrapped around and added back at the right.
 *           The checksum is the complement of the sum (flip every bit).
 * Receiver: add all the words AND the checksum the same way. A sum of all
 *           1s (complement 0) means no error was detected.
 *
 * Words are 16 bits (the Internet checksum, RFC 1071) written in hex,
 * or 8 bits written in binary for practice by hand.
 *
 * Compile : gcc -Wall -Wextra -std=c99 checksum.c -o checksum
 * Run     : ./checksum                         (asks for 16-bit hex words)
 *           ./checksum 4500 0073 0000 4000 4011 0000 c0a8 0001 c0a8 00c7
 *           ./checksum -r 4500 0073 0000 4000 4011 b861 c0a8 0001 c0a8 00c7
 *           ./checksum -t "Silk saree"         (text: 2 characters per word)
 *           ./checksum -8 10110011 10101011 01011010
 *           ./checksum -8r 10110011 10101011 01011010 01000110
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXW 64

int bits = 16;                 /* word size: 16 or 8 */

/* Print a word in hex (16-bit) or binary (8-bit). Width grows by one
   digit when the value has a carry bit. */
void show(unsigned v, int carry_digit)
{
    int i;
    if (bits == 16) {
        printf(carry_digit ? "%05x" : "%04x", v);
    } else {
        for (i = bits - 1 + carry_digit; i >= 0; i--)
            putchar((v >> i) & 1 ? '1' : '0');
    }
}

/* One's complement addition of all words, printing every step. */
unsigned ones_sum(const unsigned *w, int n)
{
    unsigned mask = (1u << bits) - 1, sum = 0;
    int i;

    for (i = 0; i < n; i++) {
        unsigned raw = sum + w[i];
        printf("  + ");
        show(w[i], 0);
        if (raw > mask) {                      /* a carry came out of the top */
            sum = (raw & mask) + 1;            /* wrap it around */
            printf("   = ");
            show(raw, 1);
            printf("  carry 1, wrap it:  sum = ");
        } else {
            sum = raw;
            printf("   sum = ");
        }
        show(sum, 0);
        printf("\n");
    }
    return sum;
}

/* Read a word: hex for 16-bit, binary for 8-bit. Returns 0 if invalid. */
int parse(const char *s, unsigned *out)
{
    char *end;
    unsigned long v;
    size_t len = strlen(s);

    if (len == 0)
        return 0;
    if (bits == 8) {
        if (len != 8 || strspn(s, "01") != len)
            return 0;
        v = strtoul(s, &end, 2);
    } else {
        if (len > 4 || strspn(s, "0123456789abcdefABCDEF") != len)
            return 0;
        v = strtoul(s, &end, 16);
    }
    *out = (unsigned)v;
    return 1;
}

int main(int argc, char *argv[])
{
    unsigned w[MAXW + 1], mask, sum, cks;
    int n = 0, i, first = 1, receiver = 0;
    char text[2 * MAXW + 1];

    if (argc >= 2 && strcmp(argv[1], "-8") == 0)  { bits = 8; first = 2; }
    if (argc >= 2 && strcmp(argv[1], "-8r") == 0) { bits = 8; first = 2; receiver = 1; }
    if (argc >= 2 && strcmp(argv[1], "-r") == 0)  { first = 2; receiver = 1; }
    mask = (1u << bits) - 1;

    if (argc >= 3 && strcmp(argv[1], "-t") == 0) {
        /* text: two characters make one 16-bit word; pad an odd byte with 0 */
        strncpy(text, argv[2], 2 * MAXW);
        text[2 * MAXW] = '\0';
        for (i = 0; text[i] != '\0'; i += 2) {
            unsigned hi = (unsigned char)text[i];
            unsigned lo = text[i + 1] ? (unsigned char)text[i + 1] : 0;
            w[n++] = (hi << 8) | lo;
            if (!text[i + 1])
                break;
        }
        printf("Text            : %s\n", text);
    } else if (argc > first) {
        for (i = first; i < argc && n < MAXW; i++) {
            if (!parse(argv[i], &w[n])) {
                printf("Invalid word \"%s\": use %s.\n", argv[i],
                       bits == 8 ? "8 binary digits" : "1 to 4 hex digits");
                return 1;
            }
            n++;
        }
    } else {
        char buf[16];
        printf("How many %d-bit words (1 to %d)? ", bits, MAXW);
        if (scanf("%d", &n) != 1 || n < 1 || n > MAXW)
            return 1;
        for (i = 0; i < n; i++) {
            printf("Word %d in %s: ", i + 1, bits == 8 ? "binary" : "hex");
            if (scanf("%15s", buf) != 1 || !parse(buf, &w[i])) {
                printf("Use %s.\n", bits == 8 ? "8 binary digits" : "1 to 4 hex digits");
                return 1;
            }
        }
    }
    if (n == 0) {
        printf("No words to add.\n");
        return 1;
    }

    printf(bits == 16 ? "Words (16-bit)  :" : "Words (8-bit)   :");
    for (i = 0; i < n; i++) {
        putchar(' ');
        show(w[i], 0);
    }
    printf("\n");

    if (receiver) {
        printf("\n--- RECEIVER: add every word, checksum included ---\n");
        sum = ones_sum(w, n);
        printf("Sum             : ");
        show(sum, 0);
        printf("\nComplement      : ");
        show(~sum & mask, 0);
        if (sum == mask)
            printf("\nResult          : Sum is all 1s (complement is 0). No error detected.\n");
        else
            printf("\nResult          : Sum is not all 1s. Error detected, data discarded.\n");
        return 0;
    }

    printf("\n--- SENDER ---\n");
    sum = ones_sum(w, n);
    cks = ~sum & mask;
    printf("Sum             : ");
    show(sum, 0);
    printf("\nChecksum        : ");
    show(cks, 0);
    printf("  (complement of the sum)\n");

    printf("\n--- RECEIVER (nothing changed on the way) ---\n");
    w[n] = cks;
    sum = ones_sum(w, n + 1);
    printf("Sum             : ");
    show(sum, 0);
    printf("\nResult          : %s\n", sum == mask
           ? "Sum is all 1s (complement is 0). No error detected."
           : "Sum is not all 1s. Error detected.");
    return 0;
}
