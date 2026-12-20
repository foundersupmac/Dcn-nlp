/*
 * DCN Practical 3.9 : Shortest path (Dijkstra's algorithm)
 * --------------------------------------------------------
 * Nodes are routers named A, B, C ... Links are two-way and have a cost.
 * From the source router, Dijkstra's algorithm makes one node permanent at
 * each step: the tentative node with the smallest distance (ties go to the
 * earlier letter). It then relaxes the links out of that node:
 *     if dist[u] + cost(u, v) < dist[v]  then  dist[v] = dist[u] + cost,
 *                                               prev[v] = u
 * The table printed after every step shows d/P = distance d via node P,
 * [d] = permanent, inf = not reached yet.
 *
 * Compile : gcc -Wall -Wextra -std=c99 dijkstra.c -o dijkstra
 * Run     : ./dijkstra
 */
#include <stdio.h>
#include <ctype.h>

#define MAXN 10
#define INF 1000000

static int n, cost[MAXN][MAXN], dist[MAXN], prev[MAXN], done[MAXN];

static void printRow(int step, int fixed)
{
    int v;
    char cell[16];
    printf("%4d   %c    ", step, fixed < 0 ? '-' : 'A' + fixed);
    for (v = 0; v < n; v++) {
        if (done[v]) sprintf(cell, "[%d]", dist[v]);
        else if (dist[v] >= INF) sprintf(cell, "inf");
        else sprintf(cell, "%d/%c", dist[v], prev[v] < 0 ? '-' : 'A' + prev[v]);
        printf("%-7s", cell);
    }
    printf("\n");
}

static void printPath(int v)
{
    if (prev[v] >= 0) { printPath(prev[v]); printf(" -> "); }
    printf("%c", 'A' + v);
}

int main(void)
{
    int m, i, u, v, c, step;
    char a, b, s;

    printf("Number of routers n (2 to 10): ");
    if (scanf("%d", &n) != 1 || n < 2 || n > MAXN) { printf("Bad n\n"); return 1; }
    printf("Number of links m: ");
    if (scanf("%d", &m) != 1 || m < 0 || m > n * (n - 1) / 2) { printf("Bad m\n"); return 1; }
    printf("Each link as: router router cost (example: A B 2)\n");
    for (i = 0; i < m; i++) {
        printf("Link %d: ", i + 1);
        if (scanf(" %c %c %d", &a, &b, &c) != 3) { printf("Bad link\n"); return 1; }
        u = toupper((unsigned char)a) - 'A';
        v = toupper((unsigned char)b) - 'A';
        if (u < 0 || u >= n || v < 0 || v >= n || u == v || c < 1 || c > 999) { printf("Bad link\n"); return 1; }
        cost[u][v] = cost[v][u] = c;      /* two-way link */
    }
    printf("Source router: ");
    if (scanf(" %c", &s) != 1) { printf("Bad source\n"); return 1; }
    u = toupper((unsigned char)s) - 'A';
    if (u < 0 || u >= n) { printf("Bad source\n"); return 1; }

    for (v = 0; v < n; v++) { dist[v] = INF; prev[v] = -1; done[v] = 0; }
    dist[u] = 0;

    printf("\nStep Fixed  ");
    for (v = 0; v < n; v++) printf("%-7c", 'A' + v);
    printf("\n");
    printRow(0, -1);

    for (step = 1; step <= n; step++) {
        int best = -1;
        for (v = 0; v < n; v++)            /* smallest tentative distance */
            if (!done[v] && dist[v] < INF && (best < 0 || dist[v] < dist[best]))
                best = v;
        if (best < 0) break;               /* the rest cannot be reached */
        done[best] = 1;
        for (v = 0; v < n; v++)            /* relax links out of best */
            if (!done[v] && cost[best][v] && dist[best] + cost[best][v] < dist[v]) {
                dist[v] = dist[best] + cost[best][v];
                prev[v] = best;
            }
        printRow(step, best);
    }

    printf("\nShortest paths from %c\n", 'A' + u);
    printf("Router  Cost  Path\n");
    for (v = 0; v < n; v++) {
        printf("  %c     ", 'A' + v);
        if (dist[v] >= INF) { printf("inf   not reachable\n"); continue; }
        printf("%-5d ", dist[v]);
        printPath(v);
        printf("\n");
    }
    return 0;
}
