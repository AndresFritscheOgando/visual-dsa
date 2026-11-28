#include <iostream>
#include <utility>
#include <vector>
using namespace std;

void bubbleSort(vector<int>& a) {
    int n = a.size();
    for (int pass = 0; pass < n - 1; pass++) { // @a:pass
        bool swapped = false;
        for (int j = 0; j < n - 1 - pass; j++) {
            if (a[j] > a[j + 1]) { // @a:compare
                swap(a[j], a[j + 1]); // @a:swap
                swapped = true;
            }
        }
        if (!swapped) break; // @a:early
        // a[n - 1 - pass] is now in its final place // @a:settle
    }
}

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    bubbleSort(a);
    for (int i = 0; i < n; i++) cout << a[i] << (i + 1 < n ? " " : "\n"); // @a:end
}
