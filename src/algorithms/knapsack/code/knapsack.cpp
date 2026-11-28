#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

pair<int, vector<int>> knapsack(const vector<pair<int, int>>& items, int cap) {
    int n = items.size();
    vector<vector<int>> dp(n + 1, vector<int>(cap + 1, 0)); // @a:base
    for (int k = 1; k <= n; k++) {
        auto [w, v] = items[k - 1];
        for (int c = 0; c <= cap; c++) {
            if (w > c) dp[k][c] = dp[k - 1][c]; // doesn't fit: skip // @a:no-fit
            else dp[k][c] = max(dp[k - 1][c], v + dp[k - 1][c - w]); // @a:choose
        }
    }
    // walk back up: a value that changed means item k was taken
    vector<int> taken;
    int c = cap;
    for (int k = n; k >= 1; k--) {
        if (dp[k][c] != dp[k - 1][c]) { // @a:traceback
            taken.insert(taken.begin(), k);
            c -= items[k - 1].first; // @a:traceback
        }
    }
    return {dp[n][cap], taken}; // @a:result
}

int main() {
    int n, cap;
    cin >> n >> cap;
    vector<pair<int, int>> items(n);
    for (auto& it : items) cin >> it.first >> it.second;
    auto [best, taken] = knapsack(items, cap);
    cout << best;
    for (int k : taken) cout << " " << k;
    cout << "\n";
}
