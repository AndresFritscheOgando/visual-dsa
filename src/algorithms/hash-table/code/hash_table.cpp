#include <iostream>
#include <optional>
#include <string>
#include <vector>
using namespace std;

int simpleHash(const string& key) {
    int h = 0;
    for (char c : key) h += c; // @a:hash
    return h;
}

struct HashTable {
    struct Entry {
        string key;
        int value;
    };
    vector<vector<Entry>> buckets;
    int size = 0;
    bool canResize;

    HashTable(int capacity, bool resize) : buckets(capacity), canResize(resize) {}

    vector<Entry>& bucketOf(const string& key) {
        return buckets[simpleHash(key) % buckets.size()]; // @a:hash,probe
    }

    void put(const string& key, int value) {
        auto& chain = bucketOf(key);
        for (auto& e : chain) {
            if (e.key == key) { // @a:chain
                e.value = value; // @a:update
                return;
            }
        }
        chain.push_back({key, value}); // @a:insert
        size++;
        if (canResize && size > 0.75 * buckets.size()) resize(); // @a:resize
    }

    optional<int> get(const string& key) {
        for (auto& e : bucketOf(key)) {
            if (e.key == key) return e.value; // @a:chain,found
        }
        return nullopt; // @a:missing
    }

    bool remove(const string& key) {
        auto& chain = bucketOf(key);
        for (size_t i = 0; i < chain.size(); i++) {
            if (chain[i].key == key) { // @a:chain
                chain.erase(chain.begin() + i); // @a:remove
                size--;
                return true;
            }
        }
        return false; // @a:missing
    }

    void resize() {
        vector<vector<Entry>> old = move(buckets);
        buckets = vector<vector<Entry>>(2 * old.size()); // @a:resize
        for (auto& chain : old) {
            for (auto& e : chain) bucketOf(e.key).push_back(e); // new capacity, new bucket // @a:rehash
        }
    }
};

int main() {
    int cap, resize, q;
    cin >> cap >> resize >> q;
    HashTable table(cap, resize == 1);
    string out;
    for (int i = 0; i < q; i++) {
        string op, key;
        cin >> op >> key;
        if (op == "put") {
            int v;
            cin >> v;
            table.put(key, v);
        } else if (op == "get") {
            auto v = table.get(key);
            out += to_string(v ? *v : -1) + " ";
        } else {
            table.remove(key);
        }
    }
    out += to_string(table.buckets.size());
    for (auto& chain : table.buckets)
        for (auto& e : chain) out += " " + e.key + "=" + to_string(e.value);
    cout << out << "\n";
}
