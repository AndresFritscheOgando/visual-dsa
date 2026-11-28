#include <iostream>
#include <utility>
#include <vector>
using namespace std;

void siftDown(vector<int>& a, int i, int size) {
    while (true) {
        int largest = i, l = 2 * i + 1, r = 2 * i + 2;
        if (l < size && a[l] > a[largest]) largest = l; // @a:compare
        if (r < size && a[r] > a[largest]) largest = r; // @a:compare
        if (largest == i) return; // @a:settled
        swap(a[i], a[largest]); // @a:swap
        i = largest;
    }
}

void heapSort(vector<int>& a) {
    int n = a.size();
    for (int i = n / 2 - 1; i >= 0; i--) siftDown(a, i, n); // @a:build
    for (int end = n - 1; end >= 1; end--) {
        swap(a[0], a[end]); // @a:extract
        siftDown(a, 0, end); // @a:restore
    }
}

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    heapSort(a);
    for (int i = 0; i < n; i++) cout << a[i] << (i + 1 < n ? " " : "\n"); // @a:end
}
