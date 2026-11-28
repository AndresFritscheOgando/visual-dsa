import sys


class Node:
    def __init__(self, val):
        self.val, self.next = val, None


class LinkedList:
    def __init__(self):
        self.head = None  # @a:start

    def append(self, val):
        node = Node(val)  # @a:create
        if self.head is None:
            self.head = node  # @a:link-head
            return
        curr = self.head
        while curr.next is not None:  # @a:walk
            curr = curr.next
        curr.next = node  # @a:link

    def prepend(self, val):
        node = Node(val)  # @a:create
        node.next = self.head  # @a:link
        self.head = node  # @a:link-head

    def insert(self, val, pos):
        # pos <= 0 prepends; a position past the end appends
        if pos <= 0 or self.head is None:
            return self.prepend(val)
        prev = self.head
        for _ in range(pos - 1):
            if prev.next is None:
                break
            prev = prev.next  # @a:walk
        node = Node(val)  # @a:create
        node.next = prev.next  # first keep the rest reachable  # @a:link
        prev.next = node  # then re-point prev  # @a:link

    def delete(self, val):
        prev, curr = None, self.head
        while curr is not None:
            if curr.val == val:  # @a:found
                if prev is None:
                    self.head = curr.next  # @a:unlink
                else:
                    prev.next = curr.next  # @a:unlink
                return True
            prev, curr = curr, curr.next  # @a:walk
        return False  # @a:missing

    def find(self, val):
        curr, i = self.head, 0
        while curr is not None:
            if curr.val == val:  # @a:found
                return i
            curr, i = curr.next, i + 1  # @a:walk
        return -1  # @a:missing

    def reverse(self):
        prev, curr = None, self.head  # @a:reverse-start
        while curr is not None:
            nxt = curr.next  # save it before breaking the link  # @a:save-next
            curr.next = prev  # @a:flip
            prev, curr = curr, nxt  # @a:advance
        self.head = prev  # @a:reverse-done

    def values(self):
        out, curr = [], self.head
        while curr is not None:
            out.append(curr.val)
            curr = curr.next
        return out


def main():
    lines = sys.stdin.read().strip().split("\n")
    lst, out = LinkedList(), []
    for line in lines[1 : 1 + int(lines[0])]:
        parts = line.split()
        op = parts[0]
        if op == "append":
            lst.append(int(parts[1]))
        elif op == "prepend":
            lst.prepend(int(parts[1]))
        elif op == "insert":
            lst.insert(int(parts[1]), int(parts[2]))
        elif op == "delete":
            lst.delete(int(parts[1]))
        elif op == "find":
            out.append(lst.find(int(parts[1])))
        else:
            lst.reverse()
    print(" ".join(map(str, out + lst.values())))


main()
