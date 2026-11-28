import sys


def failure_table(p):
    lps = [0] * len(p)
    length, i = 0, 1  # @a:lps-init
    while i < len(p):
        if p[i] == p[length]:
            length += 1
            lps[i] = length  # @a:lps-match
            i += 1
        elif length > 0:
            length = lps[length - 1]  # try the next shorter border  # @a:lps-fallback
        else:
            lps[i] = 0  # @a:lps-zero
            i += 1
    return lps


def kmp_search(text, p):
    lps = failure_table(p)
    i = j = 0
    found = []
    while i < len(text):
        if text[i] == p[j]:
            i, j = i + 1, j + 1  # @a:match
            if j == len(p):
                found.append(i - j)  # @a:found
                j = lps[j - 1]  # keep the overlap, slide on  # @a:shift
        elif j > 0:
            j = lps[j - 1]  # slide the pattern, i stays  # @a:shift
        else:
            i += 1  # @a:advance
    return found  # @a:result


def main():
    text, p = sys.stdin.read().split()
    found = kmp_search(text, p)
    print(" ".join(map(str, found)) if found else "-1")


main()
