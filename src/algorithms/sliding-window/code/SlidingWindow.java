import java.util.*;

public class SlidingWindow {
    // Returns {start, length} of the first longest substring without repeats.
    static int[] longestUniqueSubstring(String s) {
        Map<Character, Integer> last = new HashMap<>();
        int left = 0, bestStart = 0, bestLen = 0; // @a:init
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last.containsKey(c) && last.get(c) >= left) { // @a:repeat,expand
                left = last.get(c) + 1; // jump past the earlier copy // @a:shrink
            }
            last.put(c, right); // @a:record,best
            if (right - left + 1 > bestLen) {
                bestStart = left;
                bestLen = right - left + 1; // @a:best
            }
        }
        return new int[] {bestStart, bestLen}; // @a:result
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        String s = in.next();
        int[] best = longestUniqueSubstring(s);
        System.out.println(best[1] + " " + s.substring(best[0], best[0] + best[1]));
    }
}
