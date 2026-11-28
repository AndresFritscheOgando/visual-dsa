import sys


def bubble_sort(a):
    n = len(a)
    for p in range(n - 1):  # @a:pass
        swapped = False
        for j in range(n - 1 - p):
            if a[j] > a[j + 1]:  # @a:compare
                a[j], a[j + 1] = a[j + 1], a[j]  # @a:swap
                swapped = True
        if not swapped:  # @a:early
            break
        # a[n - 1 - p] is now in its final place  # @a:settle


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, a = data[0], data[1 : 1 + data[0]]
    bubble_sort(a)
    print(" ".join(map(str, a)))  # @a:end


main()
