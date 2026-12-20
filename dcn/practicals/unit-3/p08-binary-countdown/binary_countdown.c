/*
 * DCN Practical 3.8 : Binary countdown protocol
 * ----------------------------------------------
 * Every station has a b-bit binary address. Stations that want the channel
 * send their addresses one bit at a time, most significant bit first.
 * The channel ORs the bits: if any station sends a 1, everyone hears a 1.
 * A station that sent a 0 but hears a 1 gives up for this round.
 * After b bit times only the highest address is left: it sends its frame.
 * The losers try again in the next round, so all of them send in the end,
 * highest address first.
 *
 * Compile : gcc -Wall -Wextra -std=c99 binary_countdown.c -o bcd
 * Run     : ./bcd
 */
#include <stdio.h>
#include <string.h>

#define MAXS 16
#define MAXB 8

int main(void)
{
    int b, n, d, i, j, round, addr[MAXS], waiting[MAXS], order[MAXS];
    char s[64];

    printf("Address width in bits b (1 to 8): ");
    if (scanf("%d", &b) != 1 || b < 1 || b > MAXB) { printf("Bad b\n"); return 1; }
    printf("Number of stations that want to send (1 to 16): ");
    if (scanf("%d", &n) != 1 || n < 1 || n > MAXS || n > (1 << b)) { printf("Bad n\n"); return 1; }
    printf("Their addresses in binary, %d bits each: ", b);
    for (i = 0; i < n; i++) {
        if (scanf("%63s", s) != 1 || (int)strlen(s) != b) { printf("Each address needs %d bits\n", b); return 1; }
        addr[i] = 0;
        for (j = 0; j < b; j++) {
            if (s[j] != '0' && s[j] != '1') { printf("Use only 0 and 1\n"); return 1; }
            addr[i] = addr[i] * 2 + (s[j] - '0');
        }
        for (j = 0; j < i; j++)
            if (addr[j] == addr[i]) { printf("Addresses must be different\n"); return 1; }
        waiting[i] = 1;
    }
    printf("Data frame length d, in bit times (1 to 1000): ");
    if (scanf("%d", &d) != 1 || d < 1 || d > 1000) { printf("Bad d\n"); return 1; }

    for (round = 1; round <= n; round++) {
        int in[MAXS], winner = -1, k;
        printf("\nRound %d\n  bit ", round);
        for (i = 0; i < n; i++) {
            in[i] = waiting[i];
            if (waiting[i]) {
                printf(" ");
                for (k = b - 1; k >= 0; k--) printf("%d", (addr[i] >> k) & 1);
            }
        }
        printf("   OR  drops out\n");

        for (j = 0; j < b; j++) {               /* bit j, MSB first */
            int shift = b - 1 - j, ch = 0, any = 0;
            for (i = 0; i < n; i++)
                if (in[i]) ch |= (addr[i] >> shift) & 1;
            printf("  %3d ", j + 1);
            for (i = 0; i < n; i++) {
                if (!waiting[i]) continue;
                printf(" %*s", b - 1, "");
                if (in[i]) printf("%d", (addr[i] >> shift) & 1);
                else printf(".");
            }
            printf("    %d  ", ch);
            for (i = 0; i < n; i++) {
                if (in[i] && ch == 1 && ((addr[i] >> shift) & 1) == 0) {
                    in[i] = 0;
                    any = 1;
                    printf(" ");
                    for (k = b - 1; k >= 0; k--) printf("%d", (addr[i] >> k) & 1);
                }
            }
            if (!any) printf(" -");
            printf("\n");
        }
        for (i = 0; i < n; i++) if (in[i]) winner = i;
        printf("  Winner: ");
        for (k = b - 1; k >= 0; k--) printf("%d", (addr[winner] >> k) & 1);
        printf(" (station %d) sends its frame\n", addr[winner]);
        order[round - 1] = addr[winner];
        waiting[winner] = 0;
    }

    printf("\nOrder of sending:");
    for (i = 0; i < n; i++) printf(" %d", order[i]);
    printf("\nOverhead per frame: %d bits. Efficiency d/(d+b) = %d/(%d+%d) = %.4f\n",
           b, d, d, b, (double)d / (d + b));
    return 0;
}
