import sys


def insertion_sort(a):
    for i in range(1, len(a)):
        key = a[i]  # @a:pick
        j = i - 1
        while j >= 0 and a[j] > key:  # @a:compare
            a[j + 1] = a[j]  # @a:shift
            j -= 1
        a[j + 1] = key  # @a:insert


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, a = data[0], data[1 : 1 + data[0]]
    insertion_sort(a)
    print(" ".join(map(str, a)))  # @a:end


main()
