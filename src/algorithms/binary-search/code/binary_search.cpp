#include <iostream>
#include <vector>
using namespace std;

int binarySearch(const vector<int>& a, int target) {
    int lo = 0, hi = (int)a.size() - 1; // @a:init
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2; // @a:mid
        if (a[mid] == target) return mid; // @a:found
        if (a[mid] < target) lo = mid + 1; // @a:right
        else hi = mid - 1; // @a:left
    }
    return -1; // @a:missing
}

int main() {
    int n, target;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    cin >> target;
    cout << binarySearch(a, target) << "\n";
}
