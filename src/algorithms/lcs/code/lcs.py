import sys


def lcs(a, b):
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]  # @a:base
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1  # @a:match
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])  # @a:skip
    # walk back from the corner to recover the letters
    i, j, out = n, m, []
    while i > 0 and j > 0:
        if a[i - 1] == b[j - 1]:  # @a:traceback
            out.append(a[i - 1])
            i, j = i - 1, j - 1
        elif dp[i - 1][j] >= dp[i][j - 1]:  # @a:traceback
            i -= 1
        else:
            j -= 1  # @a:traceback
    return dp[n][m], "".join(reversed(out))  # @a:result


def main():
    lines = sys.stdin.read().split()
    length, seq = lcs(lines[0], lines[1])
    print(f"{length} {seq}".strip())


main()
