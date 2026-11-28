import java.util.*;

public class LinkedList {
    static class Node {
        int val;
        Node next;
        Node(int val) { this.val = val; }
    }

    Node head = null; // @a:start

    void append(int val) {
        Node node = new Node(val); // @a:create
        if (head == null) {
            head = node; // @a:link-head
            return;
        }
        Node curr = head;
        while (curr.next != null) curr = curr.next; // @a:walk
        curr.next = node; // @a:link
    }

    void prepend(int val) {
        Node node = new Node(val); // @a:create
        node.next = head; // @a:link
        head = node; // @a:link-head
    }

    // pos <= 0 prepends; a position past the end appends
    void insert(int val, int pos) {
        if (pos <= 0 || head == null) {
            prepend(val);
            return;
        }
        Node prev = head;
        for (int k = 0; k < pos - 1 && prev.next != null; k++) prev = prev.next; // @a:walk
        Node node = new Node(val); // @a:create
        node.next = prev.next; // first keep the rest reachable // @a:link
        prev.next = node; // then re-point prev // @a:link
    }

    boolean delete(int val) {
        Node prev = null, curr = head;
        while (curr != null) {
            if (curr.val == val) { // @a:found
                if (prev == null) head = curr.next; // @a:unlink
                else prev.next = curr.next; // @a:unlink
                return true;
            }
            prev = curr;
            curr = curr.next; // @a:walk
        }
        return false; // @a:missing
    }

    int find(int val) {
        Node curr = head;
        for (int i = 0; curr != null; i++) {
            if (curr.val == val) return i; // @a:found
            curr = curr.next; // @a:walk
        }
        return -1; // @a:missing
    }

    void reverse() {
        Node prev = null, curr = head; // @a:reverse-start
        while (curr != null) {
            Node next = curr.next; // save it before breaking the link // @a:save-next
            curr.next = prev; // @a:flip
            prev = curr;
            curr = next; // @a:advance
        }
        head = prev; // @a:reverse-done
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int q = Integer.parseInt(in.nextLine().trim());
        LinkedList list = new LinkedList();
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < q; i++) {
            String[] p = in.nextLine().trim().split("\\s+");
            switch (p[0]) {
                case "append" -> list.append(Integer.parseInt(p[1]));
                case "prepend" -> list.prepend(Integer.parseInt(p[1]));
                case "insert" -> list.insert(Integer.parseInt(p[1]), Integer.parseInt(p[2]));
                case "delete" -> list.delete(Integer.parseInt(p[1]));
                case "find" -> out.append(list.find(Integer.parseInt(p[1]))).append(' ');
                default -> list.reverse();
            }
        }
        for (Node c = list.head; c != null; c = c.next) out.append(c.val).append(' ');
        System.out.println(out.toString().trim());
    }
}
