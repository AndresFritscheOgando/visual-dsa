import java.util.*;

public class Bfs {
    static int bfs(List<List<Integer>> adj, int s, int t) {
        int[] dist = new int[adj.size()];
        Arrays.fill(dist, -1);
        dist[s] = 0; // @a:init
        ArrayDeque<Integer> queue = new ArrayDeque<>(List.of(s));
        while (!queue.isEmpty()) {
            int u = queue.poll(); // @a:dequeue
            if (u == t) return dist[t]; // @a:found
            for (int v : adj.get(u)) {
                if (dist[v] == -1) { // @a:enqueue
                    dist[v] = dist[u] + 1; // @a:enqueue
                    queue.add(v); // @a:enqueue
                }
            }
        }
        return -1; // @a:missing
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
        System.out.println(bfs(adj, s, t));
    }
}
