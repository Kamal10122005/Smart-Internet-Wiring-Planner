#include <stdio.h>
#include <stdlib.h>
#include <float.h>
#include <math.h>

#define MAX 100

int n;
double graph[MAX][MAX];

// --- PRIM'S ALGORITHM ---
void prim() {
    double key[MAX];
    int parent[MAX], inMST[MAX];

    for (int i = 0; i < n; i++) {
        key[i] = DBL_MAX;
        inMST[i] = 0;
        parent[i] = -1;
    }
    key[0] = 0;

    for (int count = 0; count < n - 1; count++) {
        int u = -1;
        for (int i = 0; i < n; i++)
            if (!inMST[i] && (u == -1 || key[i] < key[u]))
                u = i;

        inMST[u] = 1;

        for (int v = 0; v < n; v++) {
            if (graph[u][v] > 0 && !inMST[v] && graph[u][v] < key[v]) {
                key[v] = graph[u][v];
                parent[v] = u;
            }
        }
    }

    double total = 0;
    printf("PRIM\n");
    for (int i = 1; i < n; i++) {
        printf("%d %d %.2f\n", parent[i], i, graph[parent[i]][i]);
        total += graph[parent[i]][i];
    }
    printf("TOTAL %.2f\n", total);
}

// --- KRUSKAL'S ALGORITHM ---
typedef struct { int u, v; double w; } Edge;
Edge edges[MAX * MAX];
int edgeCount = 0;
int parent_k[MAX], rank_k[MAX];

int find(int x) {
    if (parent_k[x] != x) parent_k[x] = find(parent_k[x]);
    return parent_k[x];
}

void unite(int a, int b) {
    int ra = find(a), rb = find(b);
    if (rank_k[ra] < rank_k[rb]) { int t = ra; ra = rb; rb = t; }
    parent_k[rb] = ra;
    if (rank_k[ra] == rank_k[rb]) rank_k[ra]++;
}

int cmp(const void *a, const void *b) {
    double d = ((Edge*)a)->w - ((Edge*)b)->w;
    return (d > 0) - (d < 0);
}

void kruskal() {
    edgeCount = 0;
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++)
            if (graph[i][j] > 0) {
                edges[edgeCount].u = i;
                edges[edgeCount].v = j;
                edges[edgeCount].w = graph[i][j];
                edgeCount++;
            }

    qsort(edges, edgeCount, sizeof(Edge), cmp);

    for (int i = 0; i < n; i++) { parent_k[i] = i; rank_k[i] = 0; }

    double total = 0;
    int count = 0;
    printf("KRUSKAL\n");
    for (int i = 0; i < edgeCount && count < n - 1; i++) {
        int u = edges[i].u, v = edges[i].v;
        if (find(u) != find(v)) {
            unite(u, v);
            printf("%d %d %.2f\n", u, v, edges[i].w);
            total += edges[i].w;
            count++;
        }
    }
    printf("TOTAL %.2f\n", total);
}

// --- DIJKSTRA'S ALGORITHM ---
void dijkstra(int src) {
    double dist[MAX];
    int visited[MAX], parent[MAX];

    for (int i = 0; i < n; i++) {
        dist[i] = DBL_MAX;
        visited[i] = 0;
        parent[i] = -1;
    }
    dist[src] = 0;

    for (int count = 0; count < n - 1; count++) {
        int u = -1;
        for (int i = 0; i < n; i++)
            if (!visited[i] && (u == -1 || dist[i] < dist[u]))
                u = i;

        if (dist[u] == DBL_MAX) break;
        visited[u] = 1;

        for (int v = 0; v < n; v++) {
            if (graph[u][v] > 0 && !visited[v] && dist[u] + graph[u][v] < dist[v]) {
                dist[v] = dist[u] + graph[u][v];
                parent[v] = u;
            }
        }
    }

    printf("DIJKSTRA\n");
    for (int i = 0; i < n; i++) {
        if (i == src) continue;
        if (dist[i] == DBL_MAX) {
            printf("%d -1 -1\n", i);
            continue;
        }
        // Print path by tracing parent
        int path[MAX], plen = 0, cur = i;
        while (cur != -1) { path[plen++] = cur; cur = parent[cur]; }
        // Print as: dest cost p0 p1 p2 ...
        printf("%d %.2f", i, dist[i]);
        for (int j = plen - 1; j >= 0; j--) printf(" %d", path[j]);
        printf("\n");
    }
    printf("TOTAL %.2f\n", 0.0); // placeholder, individual paths shown above
}

int main() {
    int src = 0;
    scanf("%d", &n);
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            scanf("%lf", &graph[i][j]);
    scanf("%d", &src);

    prim();
    printf("---\n");
    kruskal();
    printf("---\n");
    dijkstra(src);
    return 0;
}