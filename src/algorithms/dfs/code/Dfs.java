import java.util.*;

public class Dfs {
    static boolean dfs(List<List<Integer>> adj, int u, int goal, boolean[] visited, List<Integer> order) {
        visited[u] = true;
        order.add(u); // @a:visit
        if (u == goal) return true; // @a:found
        for (int v : adj.get(u)) {
            if (!visited[v] && dfs(adj, v, goal, visited, order)) return true;
        }
        return false; // @a:backtrack
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt(), s = in.nextInt(), t = in.nextInt();
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) {
            int u = in.nextInt(), v = in.nextInt();
            adj.get(u).add(v);
            adj.get(v).add(u);
        }
        List<Integer> order = new ArrayList<>();
        boolean reached = dfs(adj, s, t, new boolean[n], order);
        // reached is false when the goal is unreachable // @a:missing
        StringBuilder out = new StringBuilder();
        for (int x : order) out.append(x).append(' ');
        System.out.println(out.toString().trim());
    }
}
