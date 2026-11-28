#include <climits>
#include <functional>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

long long dijkstra(const vector<vector<pair<int, int>>>& adj, int s, int t) {
    vector<long long> dist(adj.size(), LLONG_MAX);
    dist[s] = 0; // @a:init
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> pq;
    pq.push({0, s});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop(); // @a:pop
        if (d > dist[u]) continue; // stale entry
        if (u == t) return d; // @a:found
        for (auto [v, w] : adj[u]) {
            if (d + w < dist[v]) { // @a:relax
                dist[v] = d + w; // @a:relax
                pq.push({dist[v], v});
            }
        }
    }
    return -1; // @a:missing
}

int main() {
    int n, m, s, t;
    cin >> n >> m >> s >> t;
    vector<vector<pair<int, int>>> adj(n);
    for (int i = 0; i < m; i++) {
        int u, v, w;
        cin >> u >> v >> w;
        adj[u].push_back({v, w});
        adj[v].push_back({u, w});
    }
    cout << dijkstra(adj, s, t) << "\n";
}
