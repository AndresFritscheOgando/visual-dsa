import sys
from collections import deque


def bfs(adj, s, t):
    dist = [-1] * len(adj)
    dist[s] = 0  # @a:init
    queue = deque([s])
    while queue:
        u = queue.popleft()  # @a:dequeue
        if u == t:  # @a:found
            return dist[t]
        for v in adj[u]:
            if dist[v] == -1:  # @a:enqueue
                dist[v] = dist[u] + 1  # @a:enqueue
                queue.append(v)  # @a:enqueue
    return -1  # @a:missing


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, m, s, t = data[:4]
    adj = [[] for _ in range(n)]
    for i in range(m):
        u, v = data[4 + 2 * i], data[5 + 2 * i]
        adj[u].append(v)
        adj[v].append(u)
    print(bfs(adj, s, t))


main()
