import sys


class Node:
    def __init__(self, key):
        self.key, self.left, self.right = key, None, None


def insert(node, key):
    if node is None:  # @a:attach
        return Node(key)
    if key < node.key:  # @a:insert-go
        node.left = insert(node.left, key)
    elif key > node.key:  # @a:insert-go
        node.right = insert(node.right, key)
    # equal keys are ignored  # @a:dup
    return node


def search(node, key):
    while node is not None:
        if key == node.key:  # @a:found
            return True
        node = node.left if key < node.key else node.right  # @a:search-go
    return False  # @a:missing


def delete(node, key):
    if node is None:  # @a:missing
        return None
    if key < node.key:  # @a:delete-go
        node.left = delete(node.left, key)
    elif key > node.key:  # @a:delete-go
        node.right = delete(node.right, key)
    else:
        if node.left is None:  # @a:unlink
            return node.right
        if node.right is None:  # @a:unlink
            return node.left
        succ = node.right
        while succ.left is not None:  # @a:successor
            succ = succ.left
        node.key = succ.key  # @a:successor
        node.right = delete(node.right, succ.key)
    return node


def inorder(node, out):
    if node:
        inorder(node.left, out)
        out.append(node.key)
        inorder(node.right, out)
    return out


def main():
    tokens = sys.stdin.read().split()
    q, root, out = int(tokens[0]), None, []
    for i in range(q):
        op, x = tokens[1 + 2 * i], int(tokens[2 + 2 * i])
        if op == "i":
            root = insert(root, x)
        elif op == "s":
            out.append("1" if search(root, x) else "0")
        else:
            root = delete(root, x)
    print(" ".join(out + [str(k) for k in inorder(root, [])]))


main()
