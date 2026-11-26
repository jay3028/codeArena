// The categories on the home page, as groups of LeetCode topic names.
const list = [
  ["arrays", "Arrays", ["Array"], "Index tricks, prefix sums and in-place work."],
  ["strings", "Strings", ["String"], "Parsing, matching and counting characters."],
  ["linked-lists", "Linked Lists", ["Linked List", "Doubly-Linked List"], "Pointer rewiring without losing the tail."],
  ["binary-search", "Binary Search", ["Binary Search"], "Halve the answer space, not just the array."],
  ["two-pointers", "Two Pointers", ["Two Pointers"], "Walk from both ends or at two speeds."],
  ["sliding-window", "Sliding Window", ["Sliding Window"], "Keep a moving range and update it cheaply."],
  ["stack-queue", "Stack & Queue", ["Stack", "Queue", "Monotonic Stack", "Monotonic Queue"], "Order of processing, including monotonic tricks."],
  ["trees", "Trees", ["Tree", "Binary Tree", "Binary Search Tree"], "Traversals, depth, paths and ordering."],
  ["graphs", "Graphs", ["Graph Theory", "Topological Sort", "Shortest Path", "Union-Find"], "Connectivity, ordering and shortest routes."],
  ["dynamic-programming", "Dynamic Programming", ["Dynamic Programming"], "Reuse the answers to overlapping subproblems."],
  ["greedy", "Greedy Algorithms", ["Greedy"], "Choose locally, then prove it is enough."],
  ["backtracking", "Backtracking", ["Backtracking"], "Build choices, test them, undo them."],
  ["heaps", "Heaps", ["Heap (Priority Queue)", "Heap"], "Always get the next best item fast."],
  ["tries", "Tries", ["Trie"], "Share prefixes across many words."],
  ["recursion", "Recursion", ["Recursion"], "Solve a problem in terms of a smaller one."],
  ["bit-manipulation", "Bit Manipulation", ["Bit Manipulation"], "Masks, XOR and counting bits."],
];

export const CATEGORIES = list.map(([id, name, topics, blurb]) => ({ id, name, topics, blurb }));

export const inCategory = (problems, category) =>
  problems.filter((p) => p.topics.some((topic) => category.topics.includes(topic)));
