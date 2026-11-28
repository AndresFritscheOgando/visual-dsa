import java.util.*;

public class Lcs {
    static String lcs(String a, String b) {
        int n = a.length(), m = b.length();
        int[][] dp = new int[n + 1][m + 1]; // @a:base
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= m; j++) {
                if (a.charAt(i - 1) == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1] + 1; // @a:match
                else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]); // @a:skip
            }
        }
        // walk back from the corner to recover the letters
        StringBuilder out = new StringBuilder();
        int i = n, j = m;
        while (i > 0 && j > 0) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) { // @a:traceback
                out.append(a.charAt(i - 1));
                i--;
                j--;
            } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; // @a:traceback
            else j--; // @a:traceback
        }
        return (dp[n][m] + " " + out.reverse()).trim(); // @a:result
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        String a = in.next(), b = in.next();
        System.out.println(lcs(a, b));
    }
}
