import java.util.*;

public class AStar {
    static int aStar(String[] grid, int[] start, int[] goal) {
        int rows = grid.length, cols = grid[0].length();
        int[] g = new int[rows * cols];
        Arrays.fill(g, Integer.MAX_VALUE);
        g[start[0] * cols + start[1]] = 0; // @a:init
        PriorityQueue<int[]> open = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));
        open.add(new int[] {h(start[0], start[1], goal), start[0], start[1]});
        boolean[] closed = new boolean[rows * cols];
        int[][] dirs = {{-1, 0}, {0, 1}, {1, 0}, {0, -1}};
        while (!open.isEmpty()) {
            int[] top = open.poll(); // @a:pop
            int r = top[1], c = top[2], u = r * cols + c;
            if (closed[u]) continue;
            closed[u] = true;
            if (r == goal[0] && c == goal[1]) return g[u]; // @a:found
            for (int[] d : dirs) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || grid[nr].charAt(nc) == '#') continue;
                int v = nr * cols + nc;
                if (g[u] + 1 < g[v]) { // @a:relax
                    g[v] = g[u] + 1; // @a:relax
                    open.add(new int[] {g[v] + h(nr, nc, goal), nr, nc});
                }
            }
        }
        return -1; // @a:missing
    }

    static int h(int r, int c, int[] goal) {
        return Math.abs(r - goal[0]) + Math.abs(c - goal[1]); // Manhattan
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int rows = in.nextInt(), cols = in.nextInt();
        String[] grid = new String[rows];
        int[] s = null, t = null;
        for (int r = 0; r < rows; r++) {
            grid[r] = in.next();
            if (grid[r].indexOf('S') >= 0) s = new int[] {r, grid[r].indexOf('S')};
            if (grid[r].indexOf('G') >= 0) t = new int[] {r, grid[r].indexOf('G')};
        }
        System.out.println(aStar(grid, s, t));
    }
}
