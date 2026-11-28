import heapq
import sys


def a_star(grid, start, goal):
    rows, cols = len(grid), len(grid[0])

    def h(cell):
        return abs(cell[0] - goal[0]) + abs(cell[1] - goal[1])  # Manhattan

    g = {start: 0}  # @a:init
    open_heap = [(h(start), start)]
    closed = set()
    while open_heap:
        _, u = heapq.heappop(open_heap)  # @a:pop
        if u in closed:
            continue
        closed.add(u)
        if u == goal:  # @a:found
            return g[u]
        r, c = u
        for v in ((r - 1, c), (r, c + 1), (r + 1, c), (r, c - 1)):
            if 0 <= v[0] < rows and 0 <= v[1] < cols and grid[v[0]][v[1]] != "#":
                if g[u] + 1 < g.get(v, float("inf")):  # @a:relax
                    g[v] = g[u] + 1  # @a:relax
                    heapq.heappush(open_heap, (g[v] + h(v), v))
    return -1  # @a:missing


def main():
    lines = sys.stdin.read().split()
    rows, cols = int(lines[0]), int(lines[1])
    grid = lines[2 : 2 + rows]
    find = lambda ch: next((r, row.index(ch)) for r, row in enumerate(grid) if ch in row)
    print(a_star(grid, find("S"), find("G")))


main()
