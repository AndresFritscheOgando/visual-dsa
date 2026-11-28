#include <iostream>
#include <string>
#include <vector>
using namespace std;

struct Node {
    int key;
    Node *left = nullptr, *right = nullptr;
    explicit Node(int k) : key(k) {}
};

Node* insert(Node* node, int key) {
    if (node == nullptr) return new Node(key); // @a:attach
    if (key < node->key) node->left = insert(node->left, key); // @a:insert-go
    else if (key > node->key) node->right = insert(node->right, key); // @a:insert-go
    // equal keys are ignored // @a:dup
    return node;
}

bool search(Node* node, int key) {
    while (node != nullptr) {
        if (key == node->key) return true; // @a:found
        node = key < node->key ? node->left : node->right; // @a:search-go
    }
    return false; // @a:missing
}

Node* erase(Node* node, int key) {
    if (node == nullptr) return nullptr; // @a:missing
    if (key < node->key) node->left = erase(node->left, key); // @a:delete-go
    else if (key > node->key) node->right = erase(node->right, key); // @a:delete-go
    else {
        if (node->left == nullptr) { Node* r = node->right; delete node; return r; } // @a:unlink
        if (node->right == nullptr) { Node* l = node->left; delete node; return l; } // @a:unlink
        Node* succ = node->right;
        while (succ->left != nullptr) succ = succ->left; // @a:successor
        node->key = succ->key; // @a:successor
        node->right = erase(node->right, succ->key);
    }
    return node;
}

void inorder(Node* n, vector<int>& out) {
    if (!n) return;
    inorder(n->left, out);
    out.push_back(n->key);
    inorder(n->right, out);
}

int main() {
    int q;
    cin >> q;
    Node* root = nullptr;
    vector<string> out;
    for (int i = 0; i < q; i++) {
        string op;
        int x;
        cin >> op >> x;
        if (op == "i") root = insert(root, x);
        else if (op == "s") out.push_back(search(root, x) ? "1" : "0");
        else root = erase(root, x);
    }
    vector<int> keys;
    inorder(root, keys);
    for (int k : keys) out.push_back(to_string(k));
    for (size_t i = 0; i < out.size(); i++) cout << out[i] << (i + 1 < out.size() ? " " : "");
    cout << "\n";
}
