/*
 * DCN Practical 3.10 : String encryption and decryption
 * -----------------------------------------------------
 * 1. Caesar cipher       : every letter moves k places along the alphabet.
 * 2. Substitution cipher : a keyword builds a mixed "key alphabet"
 *                          (keyword letters first, repeats removed, then the
 *                          rest of the alphabet); each letter is swapped for
 *                          the letter in the same place of the key alphabet.
 * 3. XOR with a key      : every byte is XORed with a byte of the key; the
 *                          key repeats. XOR again with the same key to decrypt.
 * 4. Break a Caesar cipher by trying all 25 shifts and scoring each result
 *    against normal English letter frequencies (chi-square: lower = more
 *    like English).
 * Letters keep their case; spaces, digits and punctuation are not changed
 * by options 1, 2 and 4.
 *
 * Compile : gcc -Wall -Wextra -std=c99 encrypt.c -o encrypt
 * Run     : ./encrypt
 */
#include <stdio.h>
#include <string.h>
#include <ctype.h>

#define MAXT 256

/* English letter frequencies in percent, A to Z */
static const double EN[26] = {
    8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153,
    0.772, 4.025, 2.406, 6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056,
    2.758, 0.978, 2.360, 0.150, 1.974, 0.074};

static void readLine(const char *prompt, char *buf)
{
    size_t n;
    printf("%s", prompt);
    if (!fgets(buf, MAXT, stdin)) buf[0] = '\0';
    n = strlen(buf);
    if (n && buf[n - 1] == '\n') buf[n - 1] = '\0';
}

static void caesar(const char *in, char *out, int k)
{
    int i;
    k = ((k % 26) + 26) % 26;
    for (i = 0; in[i]; i++) {
        char c = in[i];
        if (isupper((unsigned char)c)) out[i] = (char)('A' + (c - 'A' + k) % 26);
        else if (islower((unsigned char)c)) out[i] = (char)('a' + (c - 'a' + k) % 26);
        else out[i] = c;
    }
    out[i] = '\0';
}

/* key alphabet from a keyword: returns 0 if the keyword has no letters */
static int keyAlphabet(const char *word, char *key)
{
    int used[26] = {0}, n = 0, i;
    for (i = 0; word[i]; i++) {
        if (isalpha((unsigned char)word[i])) {
            int c = toupper((unsigned char)word[i]) - 'A';
            if (!used[c]) { used[c] = 1; key[n++] = (char)('A' + c); }
        }
    }
    if (n == 0) return 0;
    for (i = 0; i < 26; i++) if (!used[i]) key[n++] = (char)('A' + i);
    key[26] = '\0';
    return 1;
}

static void substitute(const char *in, char *out, const char *from, const char *to)
{
    int i;
    for (i = 0; in[i]; i++) {
        char c = in[i];
        if (isalpha((unsigned char)c)) {
            char u = to[strchr(from, toupper((unsigned char)c)) - from];
            out[i] = isupper((unsigned char)c) ? u : (char)tolower((unsigned char)u);
        } else out[i] = c;
    }
    out[i] = '\0';
}

static void topLetters(const char *s)
{
    int cnt[26] = {0}, i, j, shown = 0, total = 0;
    for (i = 0; s[i]; i++)
        if (isalpha((unsigned char)s[i])) { cnt[toupper((unsigned char)s[i]) - 'A']++; total++; }
    printf("Most common letters in the ciphertext (%d letters):", total);
    for (j = 0; j < 3; j++) {                 /* top 3, ties by letter */
        int best = -1;
        for (i = 0; i < 26; i++)
            if (cnt[i] > 0 && (best < 0 || cnt[i] > cnt[best])) best = i;
        if (best < 0) break;
        printf(" %c(%d)", 'A' + best, cnt[best]);
        cnt[best] = -1;
        shown++;
    }
    if (!shown) printf(" none");
    printf("\n");
}

static double chiSquare(const char *s)
{
    int cnt[26] = {0}, total = 0, i;
    double chi = 0.0;
    for (i = 0; s[i]; i++)
        if (isalpha((unsigned char)s[i])) { cnt[toupper((unsigned char)s[i]) - 'A']++; total++; }
    if (total == 0) return 0.0;
    for (i = 0; i < 26; i++) {
        double e = EN[i] / 100.0 * total;
        chi += (cnt[i] - e) * (cnt[i] - e) / e;
    }
    return chi;
}

int main(void)
{
    char text[MAXT], keyText[MAXT], out[MAXT], back[MAXT], key[27];
    const char *plainAlpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    int choice, k, i, ch;

    printf("1. Caesar cipher\n2. Substitution cipher (keyword alphabet)\n");
    printf("3. XOR with a key\n4. Break a Caesar cipher\nChoice: ");
    if (scanf("%d", &choice) != 1 || choice < 1 || choice > 4) { printf("Bad choice\n"); return 1; }
    while ((ch = getchar()) != '\n' && ch != EOF) { }

    if (choice == 1) {
        readLine("Message: ", text);
        printf("Shift k (1 to 25): ");
        if (scanf("%d", &k) != 1 || k < 1 || k > 25) { printf("Bad shift\n"); return 1; }
        caesar(text, out, k);
        caesar(out, back, 26 - k);
        printf("\nPlaintext : %s\nCiphertext: %s\nDecrypted : %s\n", text, out, back);
        topLetters(out);
    } else if (choice == 2) {
        readLine("Message: ", text);
        readLine("Keyword: ", keyText);
        if (!keyAlphabet(keyText, key)) { printf("The keyword needs at least one letter\n"); return 1; }
        substitute(text, out, plainAlpha, key);
        substitute(out, back, key, plainAlpha);
        printf("\nPlain alphabet : %s\nCipher alphabet: %s\n", plainAlpha, key);
        printf("Plaintext : %s\nCiphertext: %s\nDecrypted : %s\n", text, out, back);
        topLetters(out);
    } else if (choice == 3) {
        size_t n, kl;
        readLine("Message: ", text);
        readLine("Key: ", keyText);
        n = strlen(text);
        kl = strlen(keyText);
        if (kl == 0) { printf("The key cannot be empty\n"); return 1; }
        printf("\nPlaintext      : %s\nCiphertext hex :", text);
        for (i = 0; i < (int)n; i++) {
            out[i] = (char)(text[i] ^ keyText[i % kl]);
            printf(" %02X", (unsigned char)out[i]);
        }
        for (i = 0; i < (int)n; i++) back[i] = (char)(out[i] ^ keyText[i % kl]);
        back[n] = '\0';
        printf("\nDecrypted      : %s\n", back);
        printf("Cipher XOR plain gives the key back:");
        for (i = 0; i < (int)n && i < 12; i++) printf(" %c", (char)(out[i] ^ text[i]));
        printf("\n");
    } else {
        int best = 1;
        double bestChi = 0.0;
        readLine("Ciphertext: ", text);
        printf("\nShift  Chi-square  Decryption\n");
        for (k = 1; k <= 25; k++) {
            double c;
            caesar(text, out, 26 - k);
            c = chiSquare(out);
            printf("%5d  %10.1f  %s\n", k, c, out);
            if (k == 1 || c < bestChi) { bestChi = c; best = k; }
        }
        caesar(text, out, 26 - best);
        printf("Best guess: shift %d gives \"%s\"\n", best, out);
    }
    return 0;
}
