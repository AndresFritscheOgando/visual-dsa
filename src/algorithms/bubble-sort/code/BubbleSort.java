import java.util.Scanner;

public class BubbleSort {
    static void bubbleSort(int[] a) {
        int n = a.length;
        for (int pass = 0; pass < n - 1; pass++) { // @a:pass
            boolean swapped = false;
            for (int j = 0; j < n - 1 - pass; j++) {
                if (a[j] > a[j + 1]) { // @a:compare
                    int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; // @a:swap
                    swapped = true;
                }
            }
            if (!swapped) break; // @a:early
            // a[n - 1 - pass] is now in its final place // @a:settle
        }
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = in.nextInt();
        bubbleSort(a);
        StringBuilder out = new StringBuilder();
        for (int x : a) out.append(x).append(' ');
        System.out.println(out.toString().trim()); // @a:end
    }
}
