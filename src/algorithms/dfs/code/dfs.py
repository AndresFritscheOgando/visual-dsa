import sys

sys.setrecursionlimit(10000)


def dfs(adj, u, goal, visited, order):
    visited[u] = True
    order.append(u)  # @a:visit
    if u == goal:  # @a:found
        return True
    for v in adj[u]:
        if not visited[v] and dfs(adj, v, goal, visited, order):
            return True
    return False  # @a:backtrack


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, m, s, t = data[:4]
    adj = [[] for _ in range(n)]
    for i in range(m):
        u, v = data[4 + 2 * i], data[5 + 2 * i]
        adj[u].append(v)
        adj[v].append(u)
    order = []
    reached = dfs(adj, s, t, [False] * n, order)
    # reached is False when the goal is unreachable  # @a:missing
    print(" ".join(map(str, order)))


main()
