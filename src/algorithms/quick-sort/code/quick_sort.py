import sys


def choose_pivot(a, lo, hi):
    return (lo + hi) // 2  # middle element


def quick_sort(a, lo, hi):  # @a:call
    if lo >= hi:  # @a:base
        return
    p = choose_pivot(a, lo, hi)
    a[p], a[hi] = a[hi], a[p]  # @a:pivot
    pivot = a[hi]
    i = lo
    for j in range(lo, hi):
        if a[j] < pivot:  # @a:compare
            a[i], a[j] = a[j], a[i]  # @a:swap
            i += 1
    a[i], a[hi] = a[hi], a[i]  # @a:place
    quick_sort(a, lo, i - 1)  # @a:recurse
    quick_sort(a, i + 1, hi)  # @a:recurse


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, a = data[0], data[1 : 1 + data[0]]
    quick_sort(a, 0, n - 1)
    print(" ".join(map(str, a)))  # @a:end


main()
