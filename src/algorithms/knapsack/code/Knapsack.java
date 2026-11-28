import java.util.*;

public class Knapsack {
    static List<Integer> knapsack(int[][] items, int cap) {
        int n = items.length;
        int[][] dp = new int[n + 1][cap + 1]; // @a:base
        for (int k = 1; k <= n; k++) {
            int w = items[k - 1][0], v = items[k - 1][1];
            for (int c = 0; c <= cap; c++) {
                if (w > c) dp[k][c] = dp[k - 1][c]; // doesn't fit: skip // @a:no-fit
                else dp[k][c] = Math.max(dp[k - 1][c], v + dp[k - 1][c - w]); // @a:choose
            }
        }
        // walk back up: a value that changed means item k was taken
        LinkedList<Integer> taken = new LinkedList<>();
        int c = cap;
        for (int k = n; k >= 1; k--) {
            if (dp[k][c] != dp[k - 1][c]) { // @a:traceback
                taken.addFirst(k);
                c -= items[k - 1][0]; // @a:traceback
            }
        }
        taken.addFirst(dp[n][cap]); // best value first, then the items // @a:result
        return taken;
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), cap = in.nextInt();
        int[][] items = new int[n][2];
        for (int i = 0; i < n; i++) {
            items[i][0] = in.nextInt();
            items[i][1] = in.nextInt();
        }
        StringBuilder out = new StringBuilder();
        for (int x : knapsack(items, cap)) out.append(x).append(' ');
        System.out.println(out.toString().trim());
    }
}
