#include <iostream>
#include <map>
#include <memory>
#include <string>
using namespace std;

struct Node {
    map<char, unique_ptr<Node>> children;
    bool end = false;
};

bool insert(Node* root, const string& word) {
    Node* node = root; // @a:walk
    for (char c : word) {
        auto& child = node->children[c];
        if (!child) child = make_unique<Node>(); // @a:create
        node = child.get(); // @a:walk
    }
    if (node->end) return false; // @a:dup
    node->end = true; // @a:mark-end
    return true;
}

Node* walk(Node* root, const string& word) {
    Node* node = root;
    for (char c : word) {
        auto it = node->children.find(c);
        if (it == node->children.end()) return nullptr; // @a:missing
        node = it->second.get();
    }
    return node;
}

bool search(Node* root, const string& word) {
    Node* node = walk(root, word);
    if (node != nullptr && node->end) return true; // @a:found
    return false; // missing letter, or no word ends here // @a:not-word
}

bool startsWith(Node* root, const string& prefix) {
    return walk(root, prefix) != nullptr; // no end-of-word check // @a:prefix-yes
}

int count(const Node* node) {
    int n = 0;
    for (const auto& [c, child] : node->children) n += 1 + count(child.get());
    return n;
}

int main() {
    int q;
    cin >> q;
    Node root;
    string out;
    for (int i = 0; i < q; i++) {
        string op, word;
        cin >> op >> word;
        if (op == "insert") insert(&root, word);
        else if (op == "search") out += search(&root, word) ? "1 " : "0 ";
        else out += startsWith(&root, word) ? "1 " : "0 ";
    }
    cout << out << count(&root) << "\n";
}
