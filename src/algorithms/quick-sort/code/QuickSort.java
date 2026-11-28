import java.util.Scanner;

public class QuickSort {
    static int choosePivot(int[] a, int lo, int hi) {
        return (lo + hi) >>> 1; // middle element
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i]; a[i] = a[j]; a[j] = t;
    }

    static void quickSort(int[] a, int lo, int hi) { // @a:call
        if (lo >= hi) return; // @a:base
        swap(a, choosePivot(a, lo, hi), hi); // @a:pivot
        int pivot = a[hi];
        int i = lo;
        for (int j = lo; j < hi; j++) {
            if (a[j] < pivot) { // @a:compare
                swap(a, i, j); i++; // @a:swap
            }
        }
        swap(a, i, hi); // @a:place
        quickSort(a, lo, i - 1); // @a:recurse
        quickSort(a, i + 1, hi); // @a:recurse
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = in.nextInt();
        quickSort(a, 0, n - 1);
        StringBuilder out = new StringBuilder();
        for (int x : a) out.append(x).append(' ');
        System.out.println(out.toString().trim()); // @a:end
    }
}
