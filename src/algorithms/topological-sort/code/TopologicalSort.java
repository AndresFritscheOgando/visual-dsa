import java.util.*;

public class TopologicalSort {
    static List<Integer> topologicalSort(int n, int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[] indeg = new int[n];
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            indeg[e[1]]++; // @a:count
        }
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        for (int u = 0; u < n; u++) if (indeg[u] == 0) queue.add(u); // @a:seed-queue
        List<Integer> order = new ArrayList<>();
        while (!queue.isEmpty()) {
            int u = queue.poll(); // @a:dequeue
            order.add(u);
            for (int v : adj.get(u)) {
                indeg[v]--; // @a:relax,ready
                if (indeg[v] == 0) queue.add(v); // @a:ready
            }
        }
        if (order.size() == n) return order; // @a:result
        return null; // cycle: some nodes never reach in-degree 0 // @a:cycle
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt();
        int[][] edges = new int[m][2];
        for (int i = 0; i < m; i++) {
            edges[i][0] = in.nextInt();
            edges[i][1] = in.nextInt();
        }
        List<Integer> order = topologicalSort(n, edges);
        if (order == null) {
            System.out.println("CYCLE");
            return;
        }
        StringBuilder out = new StringBuilder();
        for (int u : order) out.append(u).append(' ');
        System.out.println(out.toString().trim());
    }
}
