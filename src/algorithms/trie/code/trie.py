import sys


class Node:
    def __init__(self):
        self.children = {}
        self.end = False


def insert(root, word):
    node = root  # @a:walk
    for c in word:
        if c not in node.children:
            node.children[c] = Node()  # @a:create
        node = node.children[c]  # @a:walk
    if node.end:  # @a:dup
        return False
    node.end = True  # @a:mark-end
    return True


def walk(root, word):
    node = root
    for c in word:
        if c not in node.children:
            return None  # @a:missing
        node = node.children[c]
    return node


def search(root, word):
    node = walk(root, word)
    if node is not None and node.end:  # @a:found
        return True
    return False  # missing letter, or no word ends here  # @a:not-word


def starts_with(root, prefix):
    return walk(root, prefix) is not None  # no end-of-word check  # @a:prefix-yes


def count(node):
    return sum(1 + count(child) for child in node.children.values())


def main():
    tokens = sys.stdin.read().split()
    q, root, out = int(tokens[0]), Node(), []
    for i in range(q):
        op, word = tokens[1 + 2 * i], tokens[2 + 2 * i]
        if op == "insert":
            insert(root, word)
        elif op == "search":
            out.append("1" if search(root, word) else "0")
        else:
            out.append("1" if starts_with(root, word) else "0")
    print(" ".join(out + [str(count(root))]))


main()
