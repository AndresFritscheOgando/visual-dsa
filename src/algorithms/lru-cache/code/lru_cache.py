import sys


class Node:
    def __init__(self, key, value):
        self.key, self.value = key, value
        self.prev = self.next = None


class LRUCache:
    # map: key -> node; list: most recent at head, least recent at tail
    def __init__(self, capacity):
        self.capacity, self.map = capacity, {}  # @a:init
        self.head = self.tail = None

    def get(self, key):
        node = self.map.get(key)  # O(1), no list walk  # @a:lookup
        if node is None:
            return -1  # @a:miss
        if node is not self.head:  # @a:hit
            self.move_to_front(node)
        return node.value

    def put(self, key, value):
        node = self.map.get(key)  # @a:lookup
        if node is not None:
            node.value = value  # @a:update
            if node is not self.head:
                self.move_to_front(node)
            return
        if len(self.map) == self.capacity:
            lru = self.tail
            self.unlink(lru)
            del self.map[lru.key]  # @a:evict
        node = Node(key, value)
        self.map[key] = node  # @a:insert
        self.push_front(node)

    def move_to_front(self, node):
        self.unlink(node)
        self.push_front(node)

    def unlink(self, node):  # O(1) because node knows its prev
        if node.prev is not None:  # @a:unlink
            node.prev.next = node.next
        else:
            self.head = node.next
        if node.next is not None:  # @a:unlink
            node.next.prev = node.prev
        else:
            self.tail = node.prev

    def push_front(self, node):
        node.prev, node.next = None, self.head  # @a:to-head
        if self.head is not None:
            self.head.prev = node  # @a:to-head
        self.head = node  # @a:to-head
        if self.tail is None:
            self.tail = node

    def keys(self):
        out, node = [], self.head
        while node is not None:
            out.append(node.key)
            node = node.next
        return out


def main():
    lines = sys.stdin.read().strip().split("\n")
    cap, q = map(int, lines[0].split())
    cache, out = LRUCache(cap), []
    for line in lines[1 : 1 + q]:
        parts = line.split()
        if parts[0] == "put":
            cache.put(int(parts[1]), int(parts[2]))
        else:
            out.append(cache.get(int(parts[1])))
    print(" ".join(map(str, out + cache.keys())))


main()
