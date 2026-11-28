import java.util.*;

public class FastSlowPointers {
    static class Node {
        int val;
        Node next;
        Node(int val) { this.val = val; }
    }

    static Node cycleStart(Node head) {
        Node slow = head, fast = head; // @a:init
        while (true) {
            if (fast == null || fast.next == null) return null; // @a:no-cycle
            slow = slow.next;
            fast = fast.next.next; // @a:move
            if (slow == fast) break; // fast lapped slow // @a:meet
        }
        slow = head; // fast stays at the meeting point // @a:reset
        while (slow != fast) {
            slow = slow.next;
            fast = fast.next; // @a:walk
        }
        return slow; // the cycle's entry // @a:entry,result
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), entry = in.nextInt();
        Node[] nodes = new Node[n];
        for (int i = 0; i < n; i++) nodes[i] = new Node(in.nextInt());
        for (int i = 0; i + 1 < n; i++) nodes[i].next = nodes[i + 1];
        if (entry >= 0) nodes[n - 1].next = nodes[entry];
        Node start = cycleStart(nodes[0]);
        int index = -1;
        for (int i = 0; i < n; i++) if (nodes[i] == start) index = i;
        System.out.println(index);
    }
}
