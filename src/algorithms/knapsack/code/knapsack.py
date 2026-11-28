import sys


def knapsack(items, cap):
    n = len(items)
    dp = [[0] * (cap + 1) for _ in range(n + 1)]  # @a:base
    for k in range(1, n + 1):
        w, v = items[k - 1]
        for c in range(cap + 1):
            if w > c:
                dp[k][c] = dp[k - 1][c]  # doesn't fit: skip  # @a:no-fit
            else:
                dp[k][c] = max(dp[k - 1][c], v + dp[k - 1][c - w])  # @a:choose
    # walk back up: a value that changed means item k was taken
    c, taken = cap, []
    for k in range(n, 0, -1):
        if dp[k][c] != dp[k - 1][c]:  # @a:traceback
            taken.insert(0, k)
            c -= items[k - 1][0]  # @a:traceback
    return dp[n][cap], taken  # @a:result


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, cap = data[0], data[1]
    items = [(data[2 + 2 * i], data[3 + 2 * i]) for i in range(n)]
    best, taken = knapsack(items, cap)
    print(" ".join(map(str, [best] + taken)))


main()
