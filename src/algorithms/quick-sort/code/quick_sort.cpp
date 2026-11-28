#include <iostream>
#include <utility>
#include <vector>
using namespace std;

int choosePivot(vector<int>& a, int lo, int hi) {
    return lo + (hi - lo) / 2; // middle element
}

void quickSort(vector<int>& a, int lo, int hi) { // @a:call
    if (lo >= hi) return; // @a:base
    swap(a[choosePivot(a, lo, hi)], a[hi]); // @a:pivot
    int pivot = a[hi];
    int i = lo;
    for (int j = lo; j < hi; j++) {
        if (a[j] < pivot) { // @a:compare
            swap(a[i], a[j]); i++; // @a:swap
        }
    }
    swap(a[i], a[hi]); // @a:place
    quickSort(a, lo, i - 1); // @a:recurse
    quickSort(a, i + 1, hi); // @a:recurse
}

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    quickSort(a, 0, n - 1);
    for (int i = 0; i < n; i++) cout << a[i] << (i + 1 < n ? " " : "\n"); // @a:end
}
