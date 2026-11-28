#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int bfs(const vector<vector<int>>& adj, int s, int t) {
    vector<int> dist(adj.size(), -1);
    dist[s] = 0; // @a:init
    queue<int> q;
    q.push(s);
    while (!q.empty()) {
        int u = q.front(); q.pop(); // @a:dequeue
        if (u == t) return dist[t]; // @a:found
        for (int v : adj[u]) {
            if (dist[v] == -1) { // @a:enqueue
                dist[v] = dist[u] + 1; // @a:enqueue
                q.push(v); // @a:enqueue
            }
        }
    }
    return -1; // @a:missing
}

int main() {
    int n, m, s, t;
    cin >> n >> m >> s >> t;
    vector<vector<int>> adj(n);
    for (int i = 0; i < m; i++) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        adj[v].push_back(u);
    }
    cout << bfs(adj, s, t) << "\n";
}
