import sys


def merge_sort(a, lo, hi):  # @a:call
    if lo >= hi:  # @a:base
        return
    mid = (lo + hi) // 2  # @a:split
    merge_sort(a, lo, mid)  # @a:recurse
    merge_sort(a, mid + 1, hi)  # @a:recurse
    merge(a, lo, mid, hi)


def merge(a, lo, mid, hi):
    left, right = a[lo : mid + 1], a[mid + 1 : hi + 1]
    i = j = 0
    k = lo
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:  # @a:compare
            a[k] = left[i]  # @a:take
            i += 1
        else:
            a[k] = right[j]  # @a:take
            j += 1
        k += 1
    a[k : hi + 1] = left[i:] + right[j:]  # @a:rest


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, a = data[0], data[1 : 1 + data[0]]
    merge_sort(a, 0, n - 1)
    print(" ".join(map(str, a)))  # @a:end


main()
