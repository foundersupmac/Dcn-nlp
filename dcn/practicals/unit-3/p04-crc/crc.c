/*
 * Practical 4 (Unit 3): Implementation of CRC
 * Course: PG-C-DSC-422 Data Communication and Networking
 *
 * Sender  : appends r zeros to the dataword, divides by the generator
 *           using modulo-2 (XOR) division, and replaces the zeros with
 *           the remainder to form the codeword.
 * Receiver: divides the received word by the same generator. A syndrome
 *           (remainder) of all zeros means "no error detected".
 *
 * Compile : gcc -Wall -o crc crc.c
 * Run     : ./crc                      (asks for input)
 *           ./crc 1001 1011            (dataword, generator)
 *           ./crc 1001 1011 1000110    (also checks a received word)
 */
#include <stdio.h>
#include <string.h>

#define MAX 128

/* Returns 1 if s is a non-empty string of only '0' and '1'. */
int is_binary(const char *s)
{
    if (*s == '\0')
        return 0;
    for (; *s; s++)
        if (*s != '0' && *s != '1')
            return 0;
    return 1;
}

/*
 * Modulo-2 division of word by gen. Prints every step and stores
 * the remainder (gen_len - 1 bits) in rem.
 */
void mod2_divide(const char *word, const char *gen, char *rem)
{
    int n = strlen(word);
    int g = strlen(gen);
    char win[MAX];
    int i, j, step = 1;

    strncpy(win, word, g);          /* first window: g bits */
    win[g] = '\0';

    for (i = 0; i + g <= n; i++) {
        char lead = win[0];
        printf("  Step %2d: %s  XOR  ", step++, win);
        for (j = 0; j < g; j++) {
            char d = (lead == '1') ? gen[j] : '0';   /* divisor or all zeros */
            putchar(d);
            win[j] = (win[j] == d) ? '0' : '1';       /* XOR */
        }
        printf("  =  %s\n", win);

        /* drop the leftmost bit (always 0 now) and bring down the next bit */
        for (j = 0; j < g - 1; j++)
            win[j] = win[j + 1];
        win[g - 1] = (i + g < n) ? word[i + g] : '\0';
    }
    strncpy(rem, win, g - 1);
    rem[g - 1] = '\0';
}

int all_zero(const char *s)
{
    for (; *s; s++)
        if (*s != '0')
            return 0;
    return 1;
}

int main(int argc, char *argv[])
{
    char data[MAX], gen[MAX], aug[2 * MAX], rem[MAX], code[2 * MAX], recv[2 * MAX], syn[MAX];
    int r;

    if (argc >= 3) {
        strncpy(data, argv[1], MAX - 1); data[MAX - 1] = '\0';
        strncpy(gen, argv[2], MAX - 1);  gen[MAX - 1] = '\0';
    } else {
        printf("Enter dataword  : ");
        if (scanf("%127s", data) != 1) return 1;
        printf("Enter generator : ");
        if (scanf("%127s", gen) != 1) return 1;
    }

    if (!is_binary(data) || !is_binary(gen) || strlen(gen) < 2 || gen[0] != '1') {
        printf("Invalid input: use only 0/1; the generator needs at least 2 bits and must start with 1.\n");
        return 1;
    }

    r = strlen(gen) - 1;
    strcpy(aug, data);
    memset(aug + strlen(data), '0', r);          /* append r zeros */
    aug[strlen(data) + r] = '\0';

    printf("\n--- SENDER ---\n");
    printf("Dataword            : %s\n", data);
    printf("Generator           : %s  (r = %d)\n", gen, r);
    printf("Augmented dataword  : %s\n", aug);
    mod2_divide(aug, gen, rem);
    strcpy(code, data);
    strcat(code, rem);
    printf("Remainder (CRC)     : %s\n", rem);
    printf("Codeword sent       : %s\n", code);

    printf("\n--- RECEIVER ---\n");
    if (argc >= 4) {
        strncpy(recv, argv[3], 2 * MAX - 1); recv[2 * MAX - 1] = '\0';
    } else if (argc >= 3) {
        strcpy(recv, code);                        /* no third argument: assume no error */
    } else {
        printf("Enter received codeword : ");
        if (scanf("%255s", recv) != 1) return 1;
    }
    if (!is_binary(recv) || strlen(recv) < strlen(gen)) {
        printf("Invalid received word.\n");
        return 1;
    }
    printf("Received word       : %s\n", recv);
    mod2_divide(recv, gen, syn);
    printf("Syndrome            : %s\n", syn);
    if (all_zero(syn))
        printf("Result              : No error detected. Dataword accepted.\n");
    else
        printf("Result              : Error detected. Codeword discarded.\n");
    return 0;
}
