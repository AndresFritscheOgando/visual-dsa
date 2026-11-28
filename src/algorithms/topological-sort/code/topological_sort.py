import sys
from collections import deque


def topological_sort(n, edges):
    adj = [[] for _ in range(n)]
    indeg = [0] * n
    for u, v in edges:
        adj[u].append(v)
        indeg[v] += 1  # @a:count
    queue = deque(u for u in range(n) if indeg[u] == 0)  # @a:seed-queue
    order = []
    while queue:
        u = queue.popleft()  # @a:dequeue
        order.append(u)
        for v in adj[u]:
            indeg[v] -= 1  # @a:relax,ready
            if indeg[v] == 0:  # @a:ready
                queue.append(v)
    if len(order) == n:  # @a:result
        return order
    return None  # cycle: some nodes never reach in-degree 0  # @a:cycle


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, m = data[0], data[1]
    edges = [(data[2 + 2 * i], data[3 + 2 * i]) for i in range(m)]
    order = topological_sort(n, edges)
    print("CYCLE" if order is None else " ".join(map(str, order)))


main()
