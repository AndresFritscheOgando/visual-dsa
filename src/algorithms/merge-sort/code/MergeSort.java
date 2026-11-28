import java.util.Arrays;
import java.util.Scanner;

public class MergeSort {
    static void mergeSort(int[] a, int lo, int hi) { // @a:call
        if (lo >= hi) return; // @a:base
        int mid = (lo + hi) >>> 1; // @a:split
        mergeSort(a, lo, mid); // @a:recurse
        mergeSort(a, mid + 1, hi); // @a:recurse
        merge(a, lo, mid, hi);
    }

    static void merge(int[] a, int lo, int mid, int hi) {
        int[] left = Arrays.copyOfRange(a, lo, mid + 1);
        int[] right = Arrays.copyOfRange(a, mid + 1, hi + 1);
        int i = 0, j = 0, k = lo;
        while (i < left.length && j < right.length) {
            if (left[i] <= right[j]) { // @a:compare
                a[k] = left[i++]; // @a:take
            } else {
                a[k] = right[j++]; // @a:take
            }
            k++;
        }
        while (i < left.length) a[k++] = left[i++]; // @a:rest
        while (j < right.length) a[k++] = right[j++]; // @a:rest
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = in.nextInt();
        mergeSort(a, 0, n - 1);
        StringBuilder out = new StringBuilder();
        for (int x : a) out.append(x).append(' ');
        System.out.println(out.toString().trim()); // @a:end
    }
}
