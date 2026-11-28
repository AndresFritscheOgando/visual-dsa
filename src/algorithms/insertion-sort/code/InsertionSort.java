import java.util.Scanner;

public class InsertionSort {
    static void insertionSort(int[] a) {
        for (int i = 1; i < a.length; i++) {
            int key = a[i]; // @a:pick
            int j = i - 1;
            while (j >= 0 && a[j] > key) { // @a:compare
                a[j + 1] = a[j]; // @a:shift
                j--;
            }
            a[j + 1] = key; // @a:insert
        }
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = in.nextInt();
        insertionSort(a);
        StringBuilder out = new StringBuilder();
        for (int x : a) out.append(x).append(' ');
        System.out.println(out.toString().trim()); // @a:end
    }
}
