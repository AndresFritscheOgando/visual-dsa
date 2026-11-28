import java.util.*;

public class Avl {
    static class Node {
        int key, height = 1; Node left, right;
        Node(int key) { this.key = key; }
    }

    static int h(Node n) { return n == null ? 0 : n.height; }
    static void update(Node n) { n.height = 1 + Math.max(h(n.left), h(n.right)); }

    static Node rotateRight(Node y) {
        Node x = y.left;
        y.left = x.right;
        x.right = y;
        update(y);
        update(x);
        return x;
    }

    static Node rotateLeft(Node x) {
        Node y = x.right;
        x.right = y.left;
        y.left = x;
        update(x);
        update(y);
        return y;
    }

    static Node insert(Node node, int key) {
        if (node == null) return new Node(key); // @a:attach
        if (key < node.key) node.left = insert(node.left, key); // @a:go
        else if (key > node.key) node.right = insert(node.right, key); // @a:go
        else return node;
        update(node); // @a:height
        int b = h(node.left) - h(node.right);
        if (b > 1 && key < node.left.key) return rotateRight(node); // @a:rotate-right
        if (b < -1 && key > node.right.key) return rotateLeft(node); // @a:rotate-left
        if (b > 1 && key > node.left.key) { // @a:rotate-lr
            node.left = rotateLeft(node.left); // @a:rotate-lr
            return rotateRight(node);
        }
        if (b < -1 && key < node.right.key) { // @a:rotate-rl
            node.right = rotateRight(node.right); // @a:rotate-rl
            return rotateLeft(node);
        }
        return node;
    }

    static void preorder(Node n, StringBuilder out) {
        if (n == null) return;
        out.append(n.key).append(' ');
        preorder(n.left, out);
        preorder(n.right, out);
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        Node root = null;
        for (int i = 0; i < n; i++) root = insert(root, in.nextInt());
        StringBuilder out = new StringBuilder();
        preorder(root, out);
        System.out.println(out.toString().trim());
    }
}
