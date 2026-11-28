#include <iostream>
#include <string>
#include <unordered_map>
using namespace std;

// Returns {start, length} of the first longest substring without repeats.
pair<int, int> longestUniqueSubstring(const string& s) {
    unordered_map<char, int> last;
    int left = 0, bestStart = 0, bestLen = 0; // @a:init
    for (int right = 0; right < (int)s.size(); right++) {
        char c = s[right];
        auto it = last.find(c);
        if (it != last.end() && it->second >= left) { // @a:repeat,expand
            left = it->second + 1; // jump past the earlier copy // @a:shrink
        }
        last[c] = right; // @a:record,best
        if (right - left + 1 > bestLen) {
            bestStart = left;
            bestLen = right - left + 1; // @a:best
        }
    }
    return {bestStart, bestLen}; // @a:result
}

int main() {
    string s;
    cin >> s;
    auto [start, len] = longestUniqueSubstring(s);
    cout << len << " " << s.substr(start, len) << "\n";
}
