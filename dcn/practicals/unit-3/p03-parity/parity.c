/*
 * Practical 3.3 (Unit 3): Parity checker
 * Course: PG-C-DSC-422 Data Communication and Networking
 *
 * Part A, simple parity (one dimension)
 *   Sender  : count the 1s in the data and add one parity bit so that the
 *             total number of 1s is even (even parity) or odd (odd parity).
 *   Receiver: count the 1s in the whole word. Even parity expects an even
 *             count; odd parity expects an odd count. Otherwise: error.
 *
 * Part B, two-dimensional parity (even parity)
 *   Sender  : write the data as rows. Add an even parity bit to each row,
 *             then a parity row whose bits make every column even.
 *   Receiver: check every row and every column. One failed row and one
 *             failed column point to the single wrong bit, which is then
 *             corrected by flipping it.
 *
 * Compile : gcc -Wall -Wextra -std=c99 parity.c -o parity
 * Run     : ./parity                                   (menu)
 *           ./parity even 1100101                      (sender)
 *           ./parity odd 1100101 11001010              (sender + check)
 *           ./parity grid 1100111 1011101 0111001 0101001
 *           ./parity grid 1100111 1011101 0111001 0101001 flip 2 3
 *                     (flip the bit in row 2, column 3 on the way)
 */
#include <stdio.h>
#include <string.h>

#define MAXB 64     /* bits in one word or row */
#define MAXR 16     /* rows in the 2D block    */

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

int count_ones(const char *s)
{
    int c = 0;
    for (; *s; s++)
        if (*s == '1')
            c++;
    return c;
}

/* ---------------- Part A: simple parity ---------------- */

/* even = 1 for even parity, 0 for odd parity */
char parity_bit(const char *data, int even)
{
    int odd_count = count_ones(data) % 2;      /* 1 if the count is odd */
    if (even)
        return odd_count ? '1' : '0';
    return odd_count ? '0' : '1';
}

/* Returns 1 if the received word passes the check. */
int parity_ok(const char *word, int even)
{
    int odd_count = count_ones(word) % 2;
    return even ? !odd_count : odd_count;
}

void simple_parity(const char *data, int even, const char *received)
{
    char word[MAXB + 2];
    char p = parity_bit(data, even);

    printf("--- SENDER (%s parity) ---\n", even ? "even" : "odd");
    printf("Data            : %s  (number of 1s = %d)\n", data, count_ones(data));
    printf("Parity bit      : %c\n", p);
    strcpy(word, data);
    word[strlen(data)] = p;
    word[strlen(data) + 1] = '\0';
    printf("Codeword sent   : %s  (number of 1s = %d)\n", word, count_ones(word));

    if (received == NULL)
        received = word;
    printf("\n--- RECEIVER ---\n");
    printf("Word received   : %s  (number of 1s = %d, %s)\n", received,
           count_ones(received), count_ones(received) % 2 ? "odd" : "even");
    if (parity_ok(received, even))
        printf("Result          : Parity correct. No error detected.\n");
    else
        printf("Result          : Parity wrong. Error detected, word discarded.\n");
}

/* ---------------- Part B: two-dimensional parity ---------------- */

/* Prints the block: k data rows, then the parity row. */
void print_block(char blk[][MAXB + 2], int k, int m)
{
    int r;
    for (r = 0; r <= k; r++) {
        if (r < k)
            printf("  row %2d   : ", r + 1);
        else
            printf("  parity   : ");
        printf("%.*s | %c\n", m, blk[r], blk[r][m]);
    }
}

void two_d_parity(char rows[][MAXB + 1], int k, int flips[][2], int nf)
{
    char blk[MAXR + 1][MAXB + 2];
    int m = (int)strlen(rows[0]);
    int r, c, i, bad_r[MAXR + 1], bad_c[MAXB + 1], nr = 0, nc = 0;

    /* sender: row parity bits, then the parity row (column parity) */
    for (r = 0; r < k; r++) {
        strcpy(blk[r], rows[r]);
        blk[r][m] = parity_bit(rows[r], 1);
        blk[r][m + 1] = '\0';
    }
    for (c = 0; c <= m; c++) {
        int ones = 0;
        for (r = 0; r < k; r++)
            if (blk[r][c] == '1')
                ones++;
        blk[k][c] = (ones % 2) ? '1' : '0';
    }
    blk[k][m + 1] = '\0';

    printf("--- SENDER (two-dimensional even parity) ---\n");
    printf("Data rows       : %d rows of %d bits\n", k, m);
    print_block(blk, k, m);

    /* the channel: flip the requested bits (1-based row and column) */
    for (i = 0; i < nf; i++) {
        r = flips[i][0] - 1;
        c = flips[i][1] - 1;
        blk[r][c] = (blk[r][c] == '1') ? '0' : '1';
        printf("Noise           : bit in row %d, column %d flipped\n", r + 1, c + 1);
    }

    /* receiver: every row and every column must have an even number of 1s */
    printf("\n--- RECEIVER ---\n");
    print_block(blk, k, m);
    for (r = 0; r <= k; r++)
        if (count_ones(blk[r]) % 2)
            bad_r[nr++] = r;
    for (c = 0; c <= m; c++) {
        int ones = 0;
        for (r = 0; r <= k; r++)
            if (blk[r][c] == '1')
                ones++;
        if (ones % 2)
            bad_c[nc++] = c;
    }
    printf("Failed rows     : ");
    if (nr == 0) printf("none");
    for (i = 0; i < nr; i++) printf(i ? " %d" : "%d", bad_r[i] + 1);
    printf("\nFailed columns  : ");
    if (nc == 0) printf("none");
    for (i = 0; i < nc; i++) printf(i ? " %d" : "%d", bad_c[i] + 1);
    printf("\n");

    if (nr == 0 && nc == 0) {
        printf("Result          : All rows and columns even. No error detected.\n");
    } else if (nr == 1 && nc == 1) {
        r = bad_r[0];
        c = bad_c[0];
        blk[r][c] = (blk[r][c] == '1') ? '0' : '1';
        printf("Result          : Single error at row %d, column %d. Corrected.\nCorrected block :\n", r + 1, c + 1);
        print_block(blk, k, m);
    } else {
        printf("Result          : Error detected but it cannot be located. Ask for the data again.\n");
    }
}

int main(int argc, char *argv[])
{
    char rows[MAXR][MAXB + 1];
    int flips[8][2], nf = 0, k = 0, i, even, choice;
    char data[MAXB + 1], recv[MAXB + 2], kind[8];

    if (argc >= 3 && (strcmp(argv[1], "even") == 0 || strcmp(argv[1], "odd") == 0)) {
        if (!is_binary(argv[2]) || strlen(argv[2]) > MAXB - 1) {
            printf("Data must be 1 to %d bits of 0 and 1.\n", MAXB - 1);
            return 1;
        }
        if (argc >= 4 && !is_binary(argv[3])) {
            printf("The received word must contain only 0 and 1.\n");
            return 1;
        }
        simple_parity(argv[2], strcmp(argv[1], "even") == 0, argc >= 4 ? argv[3] : NULL);
        return 0;
    }

    if (argc >= 3 && strcmp(argv[1], "grid") == 0) {
        for (i = 2; i < argc && strcmp(argv[i], "flip") != 0; i++) {
            if (k == MAXR || !is_binary(argv[i]) || strlen(argv[i]) > MAXB - 1 ||
                (k > 0 && strlen(argv[i]) != strlen(rows[0]))) {
                printf("Rows must be bits of equal length (at most %d rows).\n", MAXR);
                return 1;
            }
            strcpy(rows[k++], argv[i]);
        }
        while (i + 2 < argc && strcmp(argv[i], "flip") == 0 && nf < 8) {
            int r, c;
            if (sscanf(argv[i + 1], "%d", &r) != 1 || sscanf(argv[i + 2], "%d", &c) != 1 ||
                r < 1 || r > k + 1 || c < 1 || c > (int)strlen(rows[0]) + 1) {
                printf("flip needs a row from 1 to %d and a column from 1 to %d.\n",
                       k + 1, (int)strlen(rows[0]) + 1);
                return 1;
            }
            flips[nf][0] = r;
            flips[nf][1] = c;
            nf++;
            i += 3;
        }
        two_d_parity(rows, k, flips, nf);
        return 0;
    }

    /* no arguments: a small menu */
    printf("1. Simple parity\n2. Two-dimensional parity\nChoice: ");
    if (scanf("%d", &choice) != 1)
        return 1;
    if (choice == 1) {
        printf("even or odd: ");
        if (scanf("%7s", kind) != 1) return 1;
        even = strcmp(kind, "odd") != 0;
        printf("Data bits: ");
        if (scanf("%63s", data) != 1 || !is_binary(data)) return 1;
        printf("Received word (type - if there was no error): ");
        if (scanf("%64s", recv) != 1) return 1;
        printf("\n");
        simple_parity(data, even, (strcmp(recv, "-") == 0 || !is_binary(recv)) ? NULL : recv);
    } else {
        printf("Number of rows (1 to %d): ", MAXR);
        if (scanf("%d", &k) != 1 || k < 1 || k > MAXR) return 1;
        for (i = 0; i < k; i++) {
            printf("Row %d: ", i + 1);
            if (scanf("%63s", rows[i]) != 1 || !is_binary(rows[i]) ||
                strlen(rows[i]) != strlen(rows[0])) {
                printf("Rows must be bits of equal length.\n");
                return 1;
            }
        }
        printf("How many bits should the noise flip (0 to 8)? ");
        if (scanf("%d", &nf) != 1 || nf < 0 || nf > 8) return 1;
        for (i = 0; i < nf; i++) {
            printf("Row and column of flip %d: ", i + 1);
            if (scanf("%d %d", &flips[i][0], &flips[i][1]) != 2 ||
                flips[i][0] < 1 || flips[i][0] > k + 1 ||
                flips[i][1] < 1 || flips[i][1] > (int)strlen(rows[0]) + 1)
                return 1;
        }
        printf("\n");
        two_d_parity(rows, k, flips, nf);
    }
    return 0;
}
