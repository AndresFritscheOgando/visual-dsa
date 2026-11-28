import java.util.*;

// map: key -> node; list: most recent at head, least recent at tail
public class LruCache {
    static class Node {
        int key, value;
        Node prev, next;
        Node(int key, int value) { this.key = key; this.value = value; }
    }

    final int capacity;
    final Map<Integer, Node> map = new HashMap<>(); // @a:init
    Node head, tail;

    LruCache(int capacity) { this.capacity = capacity; }

    int get(int key) {
        Node node = map.get(key); // O(1), no list walk // @a:lookup
        if (node == null) return -1; // @a:miss
        if (node != head) moveToFront(node); // @a:hit
        return node.value;
    }

    void put(int key, int value) {
        Node node = map.get(key); // @a:lookup
        if (node != null) {
            node.value = value; // @a:update
            if (node != head) moveToFront(node);
            return;
        }
        if (map.size() == capacity) {
            Node lru = tail;
            unlink(lru);
            map.remove(lru.key); // @a:evict
        }
        node = new Node(key, value);
        map.put(key, node); // @a:insert
        pushFront(node);
    }

    void moveToFront(Node node) {
        unlink(node);
        pushFront(node);
    }

    // O(1) because the node knows its prev
    void unlink(Node node) {
        if (node.prev != null) node.prev.next = node.next; // @a:unlink
        else head = node.next;
        if (node.next != null) node.next.prev = node.prev; // @a:unlink
        else tail = node.prev;
    }

    void pushFront(Node node) {
        node.prev = null;
        node.next = head; // @a:to-head
        if (head != null) head.prev = node; // @a:to-head
        head = node; // @a:to-head
        if (tail == null) tail = node;
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int cap = in.nextInt(), q = in.nextInt();
        LruCache cache = new LruCache(cap);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < q; i++) {
            String op = in.next();
            int key = in.nextInt();
            if (op.equals("put")) cache.put(key, in.nextInt());
            else out.append(cache.get(key)).append(' ');
        }
        for (Node n = cache.head; n != null; n = n.next) out.append(n.key).append(' ');
        System.out.println(out.toString().trim());
    }
}
