#include <iostream>
#include <vector>
using namespace std;

void merge(vector<int>& a, int lo, int mid, int hi) {
    vector<int> left(a.begin() + lo, a.begin() + mid + 1);
    vector<int> right(a.begin() + mid + 1, a.begin() + hi + 1);
    size_t i = 0, j = 0;
    int k = lo;
    while (i < left.size() && j < right.size()) {
        if (left[i] <= right[j]) { // @a:compare
            a[k] = left[i++]; // @a:take
        } else {
            a[k] = right[j++]; // @a:take
        }
        k++;
    }
    while (i < left.size()) a[k++] = left[i++]; // @a:rest
    while (j < right.size()) a[k++] = right[j++]; // @a:rest
}

void mergeSort(vector<int>& a, int lo, int hi) { // @a:call
    if (lo >= hi) return; // @a:base
    int mid = lo + (hi - lo) / 2; // @a:split
    mergeSort(a, lo, mid); // @a:recurse
    mergeSort(a, mid + 1, hi); // @a:recurse
    merge(a, lo, mid, hi);
}

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    mergeSort(a, 0, n - 1);
    for (int i = 0; i < n; i++) cout << a[i] << (i + 1 < n ? " " : "\n"); // @a:end
}
