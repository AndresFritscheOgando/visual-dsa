import java.util.Scanner;

public class BinarySearch {
    static int binarySearch(int[] a, int target) {
        int lo = 0, hi = a.length - 1; // @a:init
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1; // @a:mid
            if (a[mid] == target) return mid; // @a:found
            if (a[mid] < target) lo = mid + 1; // @a:right
            else hi = mid - 1; // @a:left
        }
        return -1; // @a:missing
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = in.nextInt();
        System.out.println(binarySearch(a, in.nextInt()));
    }
}
