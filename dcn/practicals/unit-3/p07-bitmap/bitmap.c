/*
 * DCN Practical 3.7 : Bitmap (reservation) protocol
 * --------------------------------------------------
 * N stations, numbered 0 to N-1, share one channel.
 * Each cycle starts with a contention period of N one-bit slots.
 * In slot j, station j sends a 1 if it has a frame waiting, else a 0.
 * After the N slots every station knows who has frames, so the ready
 * stations send one frame each, in station order (0 first). Then a new
 * contention period starts. There are never any collisions.
 * Times are counted in contention slots; one data frame takes d slots.
 *
 * Compile : gcc -Wall -Wextra -std=c99 bitmap.c -o bitmap
 * Run     : ./bitmap
 */
#include <stdio.h>

#define MAXN 16

int main(void)
{
    int n, d, q[MAXN], i, cycle = 0, frames = 0, more;
    long t = 0, overhead = 0;

    printf("Number of stations N (2 to 16): ");
    if (scanf("%d", &n) != 1 || n < 2 || n > MAXN) { printf("Bad N\n"); return 1; }
    printf("Frame length d, in contention slots (1 to 50): ");
    if (scanf("%d", &d) != 1 || d < 1 || d > 50) { printf("Bad d\n"); return 1; }
    printf("Frames waiting at stations 0 to %d (%d numbers, 0 to 9): ", n - 1, n);
    for (i = 0; i < n; i++)
        if (scanf("%d", &q[i]) != 1 || q[i] < 0 || q[i] > 9) { printf("Bad count\n"); return 1; }

    do {
        int k = 0;
        more = 0;
        for (i = 0; i < n; i++) if (q[i] > 0) more = 1;
        if (!more) break;
        cycle++;
        printf("\nCycle %d\n", cycle);
        printf("  Contention slots %ld to %ld, bitmap: ", t, t + n - 1);
        for (i = 0; i < n; i++) printf("%d ", q[i] > 0 ? 1 : 0);
        printf("\n");
        t += n;
        overhead += n;
        for (i = 0; i < n; i++) {
            if (q[i] > 0) {
                printf("  Station %2d sends a frame in slots %ld to %ld\n", i, t, t + d - 1);
                t += d;
                q[i]--;
                k++;
                frames++;
            }
        }
        printf("  Frames this cycle: %d, cycle efficiency = %d / (%d + %d) = %.4f\n",
               k, k * d, n, k * d, (double)(k * d) / (n + k * d));
    } while (more);

    printf("\nTotal: %d frames in %d cycles\n", frames, cycle);
    printf("Time used      : %ld slots\n", t);
    printf("Data slots     : %d (frames x d)\n", frames * d);
    printf("Overhead slots : %ld (cycles x N)\n", overhead);
    if (t > 0)
        printf("Efficiency     : %.4f\n", (double)frames * d / t);
    printf("Formula, low load  (one ready station) : d/(d+N) = %.4f\n", (double)d / (d + n));
    printf("Formula, high load (all stations ready): d/(d+1) = %.4f\n", (double)d / (d + 1));
    return 0;
}
