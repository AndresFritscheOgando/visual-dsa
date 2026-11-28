import java.util.Scanner;

public class HeapSort {
    static void swap(int[] a, int i, int j) {
        int t = a[i]; a[i] = a[j]; a[j] = t;
    }

    static void siftDown(int[] a, int i, int size) {
        while (true) {
            int largest = i, l = 2 * i + 1, r = 2 * i + 2;
            if (l < size && a[l] > a[largest]) largest = l; // @a:compare
            if (r < size && a[r] > a[largest]) largest = r; // @a:compare
            if (largest == i) return; // @a:settled
            swap(a, i, largest); // @a:swap
            i = largest;
        }
    }

    static void heapSort(int[] a) {
        int n = a.length;
        for (int i = n / 2 - 1; i >= 0; i--) siftDown(a, i, n); // @a:build
        for (int end = n - 1; end >= 1; end--) {
            swap(a, 0, end); // @a:extract
            siftDown(a, 0, end); // @a:restore
        }
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = in.nextInt();
        heapSort(a);
        StringBuilder out = new StringBuilder();
        for (int x : a) out.append(x).append(' ');
        System.out.println(out.toString().trim()); // @a:end
    }
}
