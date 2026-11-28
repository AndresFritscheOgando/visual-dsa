#include <iostream>
#include <queue>
#include <vector>
using namespace std;

// Returns the order, or an empty vector when the graph has a cycle.
vector<int> topologicalSort(int n, const vector<pair<int, int>>& edges) {
    vector<vector<int>> adj(n);
    vector<int> indeg(n, 0);
    for (auto [u, v] : edges) {
        adj[u].push_back(v);
        indeg[v]++; // @a:count
    }
    queue<int> q;
    for (int u = 0; u < n; u++) if (indeg[u] == 0) q.push(u); // @a:seed-queue
    vector<int> order;
    while (!q.empty()) {
        int u = q.front(); q.pop(); // @a:dequeue
        order.push_back(u);
        for (int v : adj[u]) {
            indeg[v]--; // @a:relax,ready
            if (indeg[v] == 0) q.push(v); // @a:ready
        }
    }
    if ((int)order.size() == n) return order; // @a:result
    return {}; // cycle: some nodes never reach in-degree 0 // @a:cycle
}

int main() {
    int n, m;
    cin >> n >> m;
    vector<pair<int, int>> edges(m);
    for (auto& e : edges) cin >> e.first >> e.second;
    vector<int> order = topologicalSort(n, edges);
    if (order.empty()) {
        cout << "CYCLE\n";
        return 0;
    }
    for (size_t i = 0; i < order.size(); i++) cout << (i ? " " : "") << order[i];
    cout << "\n";
}
