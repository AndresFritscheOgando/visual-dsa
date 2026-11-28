import java.util.*;

public class Trie {
    static class Node {
        TreeMap<Character, Node> children = new TreeMap<>();
        boolean end;
    }

    static boolean insert(Node root, String word) {
        Node node = root; // @a:walk
        for (char c : word.toCharArray()) {
            if (!node.children.containsKey(c)) node.children.put(c, new Node()); // @a:create
            node = node.children.get(c); // @a:walk
        }
        if (node.end) return false; // @a:dup
        node.end = true; // @a:mark-end
        return true;
    }

    static Node walk(Node root, String word) {
        Node node = root;
        for (char c : word.toCharArray()) {
            if (!node.children.containsKey(c)) return null; // @a:missing
            node = node.children.get(c);
        }
        return node;
    }

    static boolean search(Node root, String word) {
        Node node = walk(root, word);
        if (node != null && node.end) return true; // @a:found
        return false; // missing letter, or no word ends here // @a:not-word
    }

    static boolean startsWith(Node root, String prefix) {
        return walk(root, prefix) != null; // no end-of-word check // @a:prefix-yes
    }

    static int count(Node node) {
        int n = 0;
        for (Node child : node.children.values()) n += 1 + count(child);
        return n;
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int q = in.nextInt();
        Node root = new Node();
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < q; i++) {
            String op = in.next(), word = in.next();
            if (op.equals("insert")) insert(root, word);
            else if (op.equals("search")) out.append(search(root, word) ? "1 " : "0 ");
            else out.append(startsWith(root, word) ? "1 " : "0 ");
        }
        out.append(count(root));
        System.out.println(out.toString().trim());
    }
}
