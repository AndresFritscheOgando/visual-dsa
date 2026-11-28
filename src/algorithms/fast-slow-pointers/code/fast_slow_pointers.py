import sys


class Node:
    def __init__(self, val):
        self.val, self.next = val, None


def cycle_start(head):
    slow = fast = head  # @a:init
    while True:
        if fast is None or fast.next is None:  # @a:no-cycle
            return None
        slow, fast = slow.next, fast.next.next  # @a:move
        if slow is fast:  # fast lapped slow  # @a:meet
            break
    slow = head  # fast stays at the meeting point  # @a:reset
    while slow is not fast:
        slow, fast = slow.next, fast.next  # @a:walk
    return slow  # the cycle's entry  # @a:entry,result


def main():
    data = list(map(int, sys.stdin.read().split()))
    n, entry = data[0], data[1]
    nodes = [Node(v) for v in data[2 : 2 + n]]
    for a, b in zip(nodes, nodes[1:]):
        a.next = b
    if entry >= 0:
        nodes[-1].next = nodes[entry]
    start = cycle_start(nodes[0])
    print(-1 if start is None else next(i for i, x in enumerate(nodes) if x is start))


main()
