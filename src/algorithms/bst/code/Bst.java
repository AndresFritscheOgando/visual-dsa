import java.util.*;

public class Bst {
    static class Node {
        int key; Node left, right;
        Node(int key) { this.key = key; }
    }

    static Node insert(Node node, int key) {
        if (node == null) return new Node(key); // @a:attach
        if (key < node.key) node.left = insert(node.left, key); // @a:insert-go
        else if (key > node.key) node.right = insert(node.right, key); // @a:insert-go
        // equal keys are ignored // @a:dup
        return node;
    }

    static boolean search(Node node, int key) {
        while (node != null) {
            if (key == node.key) return true; // @a:found
            node = key < node.key ? node.left : node.right; // @a:search-go
        }
        return false; // @a:missing
    }

    static Node delete(Node node, int key) {
        if (node == null) return null; // @a:missing
        if (key < node.key) node.left = delete(node.left, key); // @a:delete-go
        else if (key > node.key) node.right = delete(node.right, key); // @a:delete-go
        else {
            if (node.left == null) return node.right; // @a:unlink
            if (node.right == null) return node.left; // @a:unlink
            Node succ = node.right;
            while (succ.left != null) succ = succ.left; // @a:successor
            node.key = succ.key; // @a:successor
            node.right = delete(node.right, succ.key);
        }
        return node;
    }

    static void inorder(Node n, StringBuilder out) {
        if (n == null) return;
        inorder(n.left, out);
        out.append(n.key).append(' ');
        inorder(n.right, out);
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int q = in.nextInt();
        Node root = null;
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < q; i++) {
            String op = in.next();
            int x = in.nextInt();
            if (op.equals("i")) root = insert(root, x);
            else if (op.equals("s")) out.append(search(root, x) ? "1 " : "0 ");
            else root = delete(root, x);
        }
        inorder(root, out);
        System.out.println(out.toString().trim());
    }
}
