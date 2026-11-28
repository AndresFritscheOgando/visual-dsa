#include <iostream>
#include <vector>
using namespace std;

struct Node {
    int val;
    Node* next = nullptr;
};

Node* cycleStart(Node* head) {
    Node* slow = head;
    Node* fast = head; // @a:init
    while (true) {
        if (fast == nullptr || fast->next == nullptr) return nullptr; // @a:no-cycle
        slow = slow->next;
        fast = fast->next->next; // @a:move
        if (slow == fast) break; // fast lapped slow // @a:meet
    }
    slow = head; // fast stays at the meeting point // @a:reset
    while (slow != fast) {
        slow = slow->next;
        fast = fast->next; // @a:walk
    }
    return slow; // the cycle's entry // @a:entry,result
}

int main() {
    int n, entry;
    cin >> n >> entry;
    vector<Node> nodes(n);
    for (auto& node : nodes) cin >> node.val;
    for (int i = 0; i + 1 < n; i++) nodes[i].next = &nodes[i + 1];
    if (entry >= 0) nodes[n - 1].next = &nodes[entry];
    Node* start = cycleStart(&nodes[0]);
    cout << (start == nullptr ? -1 : (int)(start - &nodes[0])) << "\n";
}
