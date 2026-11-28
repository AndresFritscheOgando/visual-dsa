import type { AlgorithmModule } from "../engine/module";
import { aStar } from "./a-star";
import { avl } from "./avl";
import { bfs } from "./bfs";
import { binarySearch } from "./binary-search";
import { bst } from "./bst";
import { bubbleSort } from "./bubble-sort";
import { dfs } from "./dfs";
import { dijkstra } from "./dijkstra";
import { fastSlowPointers } from "./fast-slow-pointers";
import { hashTable } from "./hash-table";
import { heapSort } from "./heap-sort";
import { insertionSort } from "./insertion-sort";
import { kmp } from "./kmp";
import { knapsack } from "./knapsack";
import { lcs } from "./lcs";
import { linkedList } from "./linked-list";
import { lruCache } from "./lru-cache";
import { mergeSort } from "./merge-sort";
import { quickSort } from "./quick-sort";
import { slidingWindow } from "./sliding-window";
import { topologicalSort } from "./topological-sort";
import { trie } from "./trie";

export const ALGORITHMS: AlgorithmModule[] = [
  bubbleSort,
  insertionSort,
  mergeSort,
  quickSort,
  heapSort,
  binarySearch,
  bfs,
  dfs,
  dijkstra,
  aStar,
  bst,
  avl,
  topologicalSort,
  trie,
  lcs,
  knapsack,
  kmp,
  slidingWindow,
  linkedList,
  fastSlowPointers,
  hashTable,
  lruCache,
].sort((a, b) => a.meta.order - b.meta.order);

export function getModule(slug: string): AlgorithmModule | undefined {
  return ALGORITHMS.find((m) => m.meta.slug === slug);
}
