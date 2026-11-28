#include <climits>
#include <cstdlib>
#include <functional>
#include <iostream>
#include <queue>
#include <string>
#include <tuple>
#include <vector>
using namespace std;

int aStar(const vector<string>& grid, int sr, int sc, int gr, int gc) {
    int rows = grid.size(), cols = grid[0].size();
    auto h = [&](int r, int c) { return abs(r - gr) + abs(c - gc); }; // Manhattan
    vector<int> g(rows * cols, INT_MAX);
    g[sr * cols + sc] = 0; // @a:init
    priority_queue<tuple<int, int, int>, vector<tuple<int, int, int>>, greater<>> open;
    open.push({h(sr, sc), sr, sc});
    vector<bool> closed(rows * cols, false);
    int dr[] = {-1, 0, 1, 0}, dc[] = {0, 1, 0, -1};
    while (!open.empty()) {
        auto [f, r, c] = open.top(); open.pop(); // @a:pop
        int u = r * cols + c;
        if (closed[u]) continue;
        closed[u] = true;
        if (r == gr && c == gc) return g[u]; // @a:found
        for (int k = 0; k < 4; k++) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || grid[nr][nc] == '#') continue;
            int v = nr * cols + nc;
            if (g[u] + 1 < g[v]) { // @a:relax
                g[v] = g[u] + 1; // @a:relax
                open.push({g[v] + h(nr, nc), nr, nc});
            }
        }
    }
    return -1; // @a:missing
}

int main() {
    int rows, cols, sr = 0, sc = 0, gr = 0, gc = 0;
    cin >> rows >> cols;
    vector<string> grid(rows);
    for (int r = 0; r < rows; r++) {
        cin >> grid[r];
        for (int c = 0; c < cols; c++) {
            if (grid[r][c] == 'S') { sr = r; sc = c; }
            if (grid[r][c] == 'G') { gr = r; gc = c; }
        }
    }
    cout << aStar(grid, sr, sc, gr, gc) << "\n";
}
