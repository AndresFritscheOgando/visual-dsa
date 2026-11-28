import sys


def binary_search(a, target):
    lo, hi = 0, len(a) - 1  # @a:init
    while lo <= hi:
        mid = (lo + hi) // 2  # @a:mid
        if a[mid] == target:  # @a:found
            return mid
        if a[mid] < target:  # @a:right
            lo = mid + 1
        else:
            hi = mid - 1  # @a:left
    return -1  # @a:missing


def main():
    data = list(map(int, sys.stdin.read().split()))
    n = data[0]
    a, target = data[1 : 1 + n], data[1 + n]
    print(binary_search(a, target))


main()
