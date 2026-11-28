import sys


def longest_unique_substring(s):
    last, left, best_start, best_len = {}, 0, 0, 0  # @a:init
    for right, c in enumerate(s):
        if c in last and last[c] >= left:  # @a:repeat,expand
            left = last[c] + 1  # jump past the earlier copy  # @a:shrink
        last[c] = right  # @a:record,best
        if right - left + 1 > best_len:
            best_start, best_len = left, right - left + 1  # @a:best
    return best_start, best_len  # @a:result


def main():
    s = sys.stdin.read().split()[0]
    start, length = longest_unique_substring(s)
    print(length, s[start : start + length])


main()
