import heapq
import sys


def dijkstra(adj, s, t):
    dist = [float("inf")] * len(adj)
    dist[s] = 0  # @a:init
    pq = [(0, s)]
    while pq:
        d, u = heapq.heappop(pq)  # @a:pop
        if d > dist[u]:
            continue  # stale entry
        if u == t:  # @a:found
            return d
        for v, w in adj[u]:
            if d + w < dist[v]:  # @a:relax
                dist[v] = d + w  # @a:relax
                heapq.heappush(pq, (dist[v], v))
    return -1  # @a:missing


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, m, s, t = data[:4]
    adj = [[] for _ in range(n)]
    for i in range(m):
        u, v, w = data[4 + 3 * i : 7 + 3 * i]
        adj[u].append((v, w))
        adj[v].append((u, w))
    print(dijkstra(adj, s, t))


main()
