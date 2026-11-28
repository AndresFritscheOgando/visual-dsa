#include <iostream>
#include <vector>
using namespace std;

bool dfs(const vector<vector<int>>& adj, int u, int goal, vector<bool>& visited, vector<int>& order) {
    visited[u] = true;
    order.push_back(u); // @a:visit
    if (u == goal) return true; // @a:found
    for (int v : adj[u]) {
        if (!visited[v] && dfs(adj, v, goal, visited, order)) return true;
    }
    return false; // @a:backtrack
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
    vector<bool> visited(n, false);
    vector<int> order;
    bool reached = dfs(adj, s, t, visited, order);
    (void)reached; // false when the goal is unreachable // @a:missing
    for (size_t i = 0; i < order.size(); i++) cout << order[i] << (i + 1 < order.size() ? " " : "\n");
}
