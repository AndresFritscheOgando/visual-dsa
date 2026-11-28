import java.util.*;

public class Dijkstra {
    static long dijkstra(List<List<int[]>> adj, int s, int t) {
        long[] dist = new long[adj.size()];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[s] = 0; // @a:init
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.add(new long[] {0, s});
        while (!pq.isEmpty()) {
            long[] top = pq.poll(); // @a:pop
            long d = top[0];
            int u = (int) top[1];
            if (d > dist[u]) continue; // stale entry
            if (u == t) return d; // @a:found
            for (int[] e : adj.get(u)) {
                int v = e[0], w = e[1];
                if (d + w < dist[v]) { // @a:relax
                    dist[v] = d + w; // @a:relax
                    pq.add(new long[] {dist[v], v});
                }
            }
        }
        return -1; // @a:missing
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt(), s = in.nextInt(), t = in.nextInt();
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) {
            int u = in.nextInt(), v = in.nextInt(), w = in.nextInt();
            adj.get(u).add(new int[] {v, w});
            adj.get(v).add(new int[] {u, w});
        }
        System.out.println(dijkstra(adj, s, t));
    }
}
