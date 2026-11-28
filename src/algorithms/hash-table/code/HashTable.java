import java.util.*;

public class HashTable {
    static class Entry {
        String key;
        int value;
        Entry(String key, int value) { this.key = key; this.value = value; }
    }

    List<List<Entry>> buckets = new ArrayList<>();
    int size = 0;
    boolean canResize;

    HashTable(int capacity, boolean resize) {
        for (int i = 0; i < capacity; i++) buckets.add(new ArrayList<>());
        canResize = resize;
    }

    static int simpleHash(String key) {
        int h = 0;
        for (char c : key.toCharArray()) h += c; // @a:hash
        return h;
    }

    List<Entry> bucketOf(String key) {
        return buckets.get(simpleHash(key) % buckets.size()); // @a:hash,probe
    }

    void put(String key, int value) {
        List<Entry> chain = bucketOf(key);
        for (Entry e : chain) {
            if (e.key.equals(key)) { // @a:chain
                e.value = value; // @a:update
                return;
            }
        }
        chain.add(new Entry(key, value)); // @a:insert
        size++;
        if (canResize && size > 0.75 * buckets.size()) resize(); // @a:resize
    }

    Integer get(String key) {
        for (Entry e : bucketOf(key)) {
            if (e.key.equals(key)) return e.value; // @a:chain,found
        }
        return null; // @a:missing
    }

    boolean delete(String key) {
        List<Entry> chain = bucketOf(key);
        for (int i = 0; i < chain.size(); i++) {
            if (chain.get(i).key.equals(key)) { // @a:chain
                chain.remove(i); // @a:remove
                size--;
                return true;
            }
        }
        return false; // @a:missing
    }

    void resize() {
        List<List<Entry>> old = buckets;
        buckets = new ArrayList<>();
        for (int i = 0; i < 2 * old.size(); i++) buckets.add(new ArrayList<>()); // @a:resize
        for (List<Entry> chain : old) {
            for (Entry e : chain) bucketOf(e.key).add(e); // new capacity, new bucket // @a:rehash
        }
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int cap = in.nextInt(), resize = in.nextInt(), q = in.nextInt();
        HashTable table = new HashTable(cap, resize == 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < q; i++) {
            String op = in.next(), key = in.next();
            if (op.equals("put")) table.put(key, in.nextInt());
            else if (op.equals("get")) {
                Integer v = table.get(key);
                out.append(v == null ? -1 : v).append(' ');
            } else table.delete(key);
        }
        out.append(table.buckets.size());
        for (List<Entry> chain : table.buckets)
            for (Entry e : chain) out.append(' ').append(e.key).append('=').append(e.value);
        System.out.println(out);
    }
}
