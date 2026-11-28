#include <iostream>
#include <sstream>
#include <string>
using namespace std;

struct Node {
    int val;
    Node* next = nullptr;
    explicit Node(int v) : val(v) {}
};

struct LinkedList {
    Node* head = nullptr; // @a:start

    void append(int val) {
        Node* node = new Node(val); // @a:create
        if (head == nullptr) {
            head = node; // @a:link-head
            return;
        }
        Node* curr = head;
        while (curr->next != nullptr) curr = curr->next; // @a:walk
        curr->next = node; // @a:link
    }

    void prepend(int val) {
        Node* node = new Node(val); // @a:create
        node->next = head; // @a:link
        head = node; // @a:link-head
    }

    // pos <= 0 prepends; a position past the end appends
    void insert(int val, int pos) {
        if (pos <= 0 || head == nullptr) return prepend(val);
        Node* prev = head;
        for (int k = 0; k < pos - 1 && prev->next != nullptr; k++) prev = prev->next; // @a:walk
        Node* node = new Node(val); // @a:create
        node->next = prev->next; // first keep the rest reachable // @a:link
        prev->next = node; // then re-point prev // @a:link
    }

    bool remove(int val) {
        Node* prev = nullptr;
        Node* curr = head;
        while (curr != nullptr) {
            if (curr->val == val) { // @a:found
                if (prev == nullptr) head = curr->next; // @a:unlink
                else prev->next = curr->next; // @a:unlink
                delete curr;
                return true;
            }
            prev = curr;
            curr = curr->next; // @a:walk
        }
        return false; // @a:missing
    }

    int find(int val) const {
        Node* curr = head;
        for (int i = 0; curr != nullptr; i++) {
            if (curr->val == val) return i; // @a:found
            curr = curr->next; // @a:walk
        }
        return -1; // @a:missing
    }

    void reverse() {
        Node* prev = nullptr;
        Node* curr = head; // @a:reverse-start
        while (curr != nullptr) {
            Node* next = curr->next; // save it before breaking the link // @a:save-next
            curr->next = prev; // @a:flip
            prev = curr;
            curr = next; // @a:advance
        }
        head = prev; // @a:reverse-done
    }
};

int main() {
    string line;
    getline(cin, line);
    int q = stoi(line);
    LinkedList list;
    string out;
    for (int i = 0; i < q; i++) {
        getline(cin, line);
        istringstream ss(line);
        string op;
        int a = 0, b = 0;
        ss >> op >> a >> b;
        if (op == "append") list.append(a);
        else if (op == "prepend") list.prepend(a);
        else if (op == "insert") list.insert(a, b);
        else if (op == "delete") list.remove(a);
        else if (op == "find") out += to_string(list.find(a)) + " ";
        else list.reverse();
    }
    for (Node* c = list.head; c != nullptr; c = c->next) out += to_string(c->val) + " ";
    if (!out.empty()) out.pop_back();
    cout << out << "\n";
}
