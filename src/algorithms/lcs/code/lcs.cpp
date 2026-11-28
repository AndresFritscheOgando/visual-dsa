#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

pair<int, string> lcs(const string& a, const string& b) {
    int n = a.size(), m = b.size();
    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0)); // @a:base
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= m; j++) {
            if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1; // @a:match
            else dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]); // @a:skip
        }
    }
    // walk back from the corner to recover the letters
    string out;
    int i = n, j = m;
    while (i > 0 && j > 0) {
        if (a[i - 1] == b[j - 1]) { // @a:traceback
            out += a[i - 1];
            i--;
            j--;
        } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; // @a:traceback
        else j--; // @a:traceback
    }
    reverse(out.begin(), out.end());
    return {dp[n][m], out}; // @a:result
}

int main() {
    string a, b;
    cin >> a >> b;
    auto [length, seq] = lcs(a, b);
    cout << length;
    if (!seq.empty()) cout << " " << seq;
    cout << "\n";
}
