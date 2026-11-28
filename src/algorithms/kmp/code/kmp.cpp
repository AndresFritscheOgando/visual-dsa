#include <iostream>
#include <string>
#include <vector>
using namespace std;

vector<int> failureTable(const string& p) {
    vector<int> lps(p.size(), 0);
    int len = 0, i = 1; // @a:lps-init
    while (i < (int)p.size()) {
        if (p[i] == p[len]) {
            len++;
            lps[i] = len; // @a:lps-match
            i++;
        } else if (len > 0) {
            len = lps[len - 1]; // try the next shorter border // @a:lps-fallback
        } else {
            lps[i] = 0; // @a:lps-zero
            i++;
        }
    }
    return lps;
}

vector<int> kmpSearch(const string& text, const string& p) {
    vector<int> lps = failureTable(p);
    vector<int> found;
    int i = 0, j = 0;
    while (i < (int)text.size()) {
        if (text[i] == p[j]) {
            i++;
            j++; // @a:match
            if (j == (int)p.size()) {
                found.push_back(i - j); // @a:found
                j = lps[j - 1]; // keep the overlap, slide on // @a:shift
            }
        } else if (j > 0) {
            j = lps[j - 1]; // slide the pattern, i stays // @a:shift
        } else {
            i++; // @a:advance
        }
    }
    return found; // @a:result
}

int main() {
    string text, p;
    cin >> text >> p;
    vector<int> found = kmpSearch(text, p);
    if (found.empty()) {
        cout << "-1\n";
        return 0;
    }
    for (size_t k = 0; k < found.size(); k++) cout << (k ? " " : "") << found[k];
    cout << "\n";
}
