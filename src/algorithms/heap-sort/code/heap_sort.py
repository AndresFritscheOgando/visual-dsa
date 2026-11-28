import sys


def sift_down(a, i, size):
    while True:
        largest, l, r = i, 2 * i + 1, 2 * i + 2
        if l < size and a[l] > a[largest]:  # @a:compare
            largest = l
        if r < size and a[r] > a[largest]:  # @a:compare
            largest = r
        if largest == i:  # @a:settled
            return
        a[i], a[largest] = a[largest], a[i]  # @a:swap
        i = largest


def heap_sort(a):
    n = len(a)
    for i in range(n // 2 - 1, -1, -1):
        sift_down(a, i, n)  # @a:build
    for end in range(n - 1, 0, -1):
        a[0], a[end] = a[end], a[0]  # @a:extract
        sift_down(a, 0, end)  # @a:restore


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, a = data[0], data[1 : 1 + data[0]]
    heap_sort(a)
    print(" ".join(map(str, a)))  # @a:end


main()
