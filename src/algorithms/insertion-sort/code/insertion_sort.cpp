#include <iostream>
#include <vector>
using namespace std;

void insertionSort(vector<int>& a) {
    for (int i = 1; i < (int)a.size(); i++) {
        int key = a[i]; // @a:pick
        int j = i - 1;
        while (j >= 0 && a[j] > key) { // @a:compare
            a[j + 1] = a[j]; // @a:shift
            j--;
        }
        a[j + 1] = key; // @a:insert
    }
}

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    insertionSort(a);
    for (int i = 0; i < n; i++) cout << a[i] << (i + 1 < n ? " " : "\n"); // @a:end
}
