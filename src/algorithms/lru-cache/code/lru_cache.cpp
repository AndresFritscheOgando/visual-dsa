#include <iostream>
#include <string>
#include <unordered_map>
using namespace std;

// map: key -> node; list: most recent at head, least recent at tail
struct LruCache {
    struct Node {
        int key, value;
        Node* prev = nullptr;
        Node* next = nullptr;
    };
    int capacity;
    unordered_map<int, Node*> map; // @a:init
    Node* head = nullptr;
    Node* tail = nullptr;

    explicit LruCache(int cap) : capacity(cap) {}

    int get(int key) {
        auto it = map.find(key); // O(1), no list walk // @a:lookup
        if (it == map.end()) return -1; // @a:miss
        Node* node = it->second;
        if (node != head) moveToFront(node); // @a:hit
        return node->value;
    }

    void put(int key, int value) {
        auto it = map.find(key); // @a:lookup
        if (it != map.end()) {
            it->second->value = value; // @a:update
            if (it->second != head) moveToFront(it->second);
            return;
        }
        if ((int)map.size() == capacity) {
            Node* lru = tail;
            unlink(lru);
            map.erase(lru->key); // @a:evict
            delete lru;
        }
        Node* node = new Node{key, value};
        map[key] = node; // @a:insert
        pushFront(node);
    }

    void moveToFront(Node* node) {
        unlink(node);
        pushFront(node);
    }

    // O(1) because the node knows its prev
    void unlink(Node* node) {
        if (node->prev != nullptr) node->prev->next = node->next; // @a:unlink
        else head = node->next;
        if (node->next != nullptr) node->next->prev = node->prev; // @a:unlink
        else tail = node->prev;
    }

    void pushFront(Node* node) {
        node->prev = nullptr;
        node->next = head; // @a:to-head
        if (head != nullptr) head->prev = node; // @a:to-head
        head = node; // @a:to-head
        if (tail == nullptr) tail = node;
    }
};

int main() {
    int cap, q;
    cin >> cap >> q;
    LruCache cache(cap);
    string out;
    for (int i = 0; i < q; i++) {
        string op;
        int key;
        cin >> op >> key;
        if (op == "put") {
            int value;
            cin >> value;
            cache.put(key, value);
        } else {
            out += to_string(cache.get(key)) + " ";
        }
    }
    for (auto* n = cache.head; n != nullptr; n = n->next) out += to_string(n->key) + " ";
    if (!out.empty()) out.pop_back();
    cout << out << "\n";
}
