#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

struct Node {
    int key, height = 1;
    Node *left = nullptr, *right = nullptr;
    explicit Node(int k) : key(k) {}
};

int h(Node* n) { return n ? n->height : 0; }
void update(Node* n) { n->height = 1 + max(h(n->left), h(n->right)); }

Node* rotateRight(Node* y) {
    Node* x = y->left;
    y->left = x->right;
    x->right = y;
    update(y);
    update(x);
    return x;
}

Node* rotateLeft(Node* x) {
    Node* y = x->right;
    x->right = y->left;
    y->left = x;
    update(x);
    update(y);
    return y;
}

Node* insert(Node* node, int key) {
    if (node == nullptr) return new Node(key); // @a:attach
    if (key < node->key) node->left = insert(node->left, key); // @a:go
    else if (key > node->key) node->right = insert(node->right, key); // @a:go
    else return node;
    update(node); // @a:height
    int b = h(node->left) - h(node->right);
    if (b > 1 && key < node->left->key) return rotateRight(node); // @a:rotate-right
    if (b < -1 && key > node->right->key) return rotateLeft(node); // @a:rotate-left
    if (b > 1 && key > node->left->key) { // @a:rotate-lr
        node->left = rotateLeft(node->left); // @a:rotate-lr
        return rotateRight(node);
    }
    if (b < -1 && key < node->right->key) { // @a:rotate-rl
        node->right = rotateRight(node->right); // @a:rotate-rl
        return rotateLeft(node);
    }
    return node;
}

void preorder(Node* n, vector<int>& out) {
    if (!n) return;
    out.push_back(n->key);
    preorder(n->left, out);
    preorder(n->right, out);
}

int main() {
    int n;
    cin >> n;
    Node* root = nullptr;
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        root = insert(root, x);
    }
    vector<int> out;
    preorder(root, out);
    for (size_t i = 0; i < out.size(); i++) cout << out[i] << (i + 1 < out.size() ? " " : "\n");
}
