import sys


class Node:
    def __init__(self, key):
        self.key, self.left, self.right, self.height = key, None, None, 1


def h(n):
    return n.height if n else 0


def update(n):
    n.height = 1 + max(h(n.left), h(n.right))


def rotate_right(y):
    x = y.left
    y.left, x.right = x.right, y
    update(y)
    update(x)
    return x


def rotate_left(x):
    y = x.right
    x.right, y.left = y.left, x
    update(x)
    update(y)
    return y


def insert(node, key):
    if node is None:  # @a:attach
        return Node(key)
    if key < node.key:  # @a:go
        node.left = insert(node.left, key)
    elif key > node.key:  # @a:go
        node.right = insert(node.right, key)
    else:
        return node
    update(node)  # @a:height
    b = h(node.left) - h(node.right)
    if b > 1 and key < node.left.key:  # @a:rotate-right
        return rotate_right(node)
    if b < -1 and key > node.right.key:  # @a:rotate-left
        return rotate_left(node)
    if b > 1 and key > node.left.key:  # @a:rotate-lr
        node.left = rotate_left(node.left)  # @a:rotate-lr
        return rotate_right(node)
    if b < -1 and key < node.right.key:  # @a:rotate-rl
        node.right = rotate_right(node.right)  # @a:rotate-rl
        return rotate_left(node)
    return node


def preorder(n, out):
    if n:
        out.append(n.key)
        preorder(n.left, out)
        preorder(n.right, out)
    return out


def main():
    data = list(map(int, sys.stdin.read().split()))
    root = None
    for x in data[1 : 1 + data[0]]:
        root = insert(root, x)
    print(" ".join(map(str, preorder(root, []))))


main()
