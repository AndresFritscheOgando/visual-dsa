import java.util.*;

public class Kmp {
    static int[] failureTable(String p) {
        int[] lps = new int[p.length()];
        int len = 0, i = 1; // @a:lps-init
        while (i < p.length()) {
            if (p.charAt(i) == p.charAt(len)) {
                len++;
                lps[i] = len; // @a:lps-match
                i++;
            } else if (len > 0) {
                len = lps[len - 1]; // try the next shorter border // @a:lps-fallback
            } else {
                lps[i] = 0; // @a:lps-zero
                i++;
            }
        }
        return lps;
    }

    static List<Integer> kmpSearch(String text, String p) {
        int[] lps = failureTable(p);
        List<Integer> found = new ArrayList<>();
        int i = 0, j = 0;
        while (i < text.length()) {
            if (text.charAt(i) == p.charAt(j)) {
                i++;
                j++; // @a:match
                if (j == p.length()) {
                    found.add(i - j); // @a:found
                    j = lps[j - 1]; // keep the overlap, slide on // @a:shift
                }
            } else if (j > 0) {
                j = lps[j - 1]; // slide the pattern, i stays // @a:shift
            } else {
                i++; // @a:advance
            }
        }
        return found; // @a:result
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        String text = in.next(), p = in.next();
        List<Integer> found = kmpSearch(text, p);
        StringBuilder out = new StringBuilder();
        for (int x : found) out.append(x).append(' ');
        System.out.println(found.isEmpty() ? "-1" : out.toString().trim());
    }
}
