import sys


def simple_hash(key):
    return sum(ord(c) for c in key)  # @a:hash


class HashTable:
    def __init__(self, capacity, resize=True):
        self.buckets = [[] for _ in range(capacity)]
        self.size, self.can_resize = 0, resize

    def bucket_of(self, key):
        return self.buckets[simple_hash(key) % len(self.buckets)]  # @a:hash,probe

    def put(self, key, value):
        chain = self.bucket_of(key)
        for entry in chain:
            if entry[0] == key:  # @a:chain
                entry[1] = value  # @a:update
                return
        chain.append([key, value])  # @a:insert
        self.size += 1
        if self.can_resize and self.size > 0.75 * len(self.buckets):
            self.resize()  # @a:resize

    def get(self, key):
        for k, v in self.bucket_of(key):
            if k == key:  # @a:chain,found
                return v
        return None  # @a:missing

    def delete(self, key):
        chain = self.bucket_of(key)
        for i, entry in enumerate(chain):
            if entry[0] == key:  # @a:chain
                chain.pop(i)  # @a:remove
                self.size -= 1
                return True
        return False  # @a:missing

    def resize(self):
        old = self.buckets
        self.buckets = [[] for _ in range(2 * len(old))]  # @a:resize
        for chain in old:
            for entry in chain:
                self.bucket_of(entry[0]).append(entry)  # new capacity, new bucket  # @a:rehash


def main():
    lines = sys.stdin.read().strip().split("\n")
    cap, resize, q = map(int, lines[0].split())
    table, out = HashTable(cap, resize == 1), []
    for line in lines[1 : 1 + q]:
        parts = line.split()
        if parts[0] == "put":
            table.put(parts[1], int(parts[2]))
        elif parts[0] == "get":
            v = table.get(parts[1])
            out.append(-1 if v is None else v)
        else:
            table.delete(parts[1])
    out.append(len(table.buckets))
    out += [f"{k}={v}" for chain in table.buckets for k, v in chain]
    print(" ".join(map(str, out)))


main()
