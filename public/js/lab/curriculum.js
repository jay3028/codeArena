// The whole curriculum. A module lists the lessons that exist and the topics
// still to be written. To add a lesson: write it in lessons/, then import it
// here. `npm run lab:check` tests every lesson listed.
import bubbleSort from "./lessons/bubble-sort.js";
import binarySearch from "./lessons/binary-search.js";
import reverseLinkedList from "./lessons/reverse-linked-list.js";
import validParentheses from "./lessons/valid-parentheses.js";
import inorderTraversal from "./lessons/inorder-traversal.js";
import bfs from "./lessons/bfs.js";
import climbingStairs from "./lessons/climbing-stairs.js";

export const LESSONS = [binarySearch, bubbleSort, reverseLinkedList, validParentheses, inorderTraversal, bfs, climbingStairs];
export const lessonById = (id) => LESSONS.find((lesson) => lesson.id === id);

// [id, title, LeetCode topics it covers, topics still planned]
const modules = [
  ["foundations", "Programming Foundations and Complexity", [], ["Big-O notation", "Time and space trade-offs", "Recurrence relations"]],
  ["arrays", "Arrays and Matrices", ["Array", "Matrix"], ["Kadane's Algorithm", "Matrix traversal", "Rotate in place"]],
  ["strings", "Strings", ["String"], ["Palindromes", "Anagrams", "String building"]],
  ["searching", "Searching Algorithms", ["Binary Search"], ["Linear Search", "Lower Bound", "Upper Bound", "Search in Rotated Sorted Array"]],
  ["sorting", "Sorting Algorithms", ["Sorting"], ["Selection Sort", "Insertion Sort", "Merge Sort", "Quick Sort", "Heap Sort", "Counting Sort"]],
  ["two-pointers", "Two Pointers", ["Two Pointers"], ["Pair with target sum", "Remove duplicates", "Three-sum"]],
  ["sliding-window", "Sliding Window", ["Sliding Window"], ["Fixed-size window", "Variable-size window"]],
  ["prefix-sum", "Prefix Sum", ["Prefix Sum"], ["Range sums", "Subarray sum equals K"]],
  ["hashing", "Hashing", ["Hash Table"], ["Hash maps and sets", "Frequency counting"]],
  ["linked-lists", "Linked Lists", ["Linked List"], ["Detect Cycle", "Find Middle Node", "Merge Two Sorted Lists"]],
  ["stacks-queues", "Stacks and Queues", ["Stack", "Queue", "Monotonic Stack"], ["Monotonic Stack", "Queue from two stacks"]],
  ["recursion", "Recursion", ["Recursion"], ["Recursion trees", "Memoisation"]],
  ["backtracking", "Backtracking", ["Backtracking"], ["Subsets", "Permutations", "N-Queens"]],
  ["binary-trees", "Binary Trees", ["Binary Tree", "Tree"], ["Preorder", "Postorder", "Level Order", "Tree Height", "Lowest Common Ancestor"]],
  ["bst", "Binary Search Trees", ["Binary Search Tree"], ["Search and insert", "Delete", "Validate a BST"]],
  ["heaps", "Heaps and Priority Queues", ["Heap (Priority Queue)"], ["Heap operations", "Top K elements"]],
  ["graphs", "Graphs", ["Graph Theory", "Breadth-First Search", "Depth-First Search"], ["Depth-First Search", "Topological Sort", "Connected components"]],
  ["greedy", "Greedy Algorithms", ["Greedy"], ["Interval scheduling", "Jump game"]],
  ["dynamic-programming", "Dynamic Programming", ["Dynamic Programming"], ["Fibonacci", "0/1 Knapsack", "Longest Common Subsequence", "Longest Increasing Subsequence", "Coin Change", "Grid DP"]],
  ["tries", "Tries", ["Trie"], ["Insert and search", "Prefix queries"]],
  ["bits", "Bit Manipulation", ["Bit Manipulation"], ["Masks", "XOR tricks"]],
  ["dsu", "Disjoint Set Union", ["Union-Find"], ["Union by rank", "Path compression"]],
  ["segment-trees", "Segment Trees", ["Segment Tree"], ["Range queries", "Lazy propagation"]],
  ["fenwick", "Fenwick Trees", ["Binary Indexed Tree"], ["Point updates and prefix queries"]],
  ["advanced-graphs", "Advanced Graph Algorithms", ["Shortest Path", "Minimum Spanning Tree", "Topological Sort"], ["Dijkstra", "Bellman-Ford", "Floyd-Warshall", "Prim", "Kruskal"]],
  ["advanced-strings", "Advanced String Algorithms", ["String Matching", "Rolling Hash"], ["KMP", "Z Algorithm", "Rabin-Karp"]],
];

export const MODULES = modules.map(([id, title, topics, planned], i) => ({
  id,
  number: i + 1,
  title,
  topics,
  planned,
  lessons: LESSONS.filter((lesson) => lesson.module === id),
}));
export const moduleById = (id) => MODULES.find((m) => m.id === id);

export const ROADMAPS = [
  {
    id: "beginner",
    title: "Beginner",
    text: "From no DSA background to comfortable with the basic structures.",
    modules: ["foundations", "arrays", "strings", "searching", "sorting", "two-pointers", "sliding-window", "hashing", "stacks-queues", "linked-lists", "recursion"],
  },
  {
    id: "intermediate",
    title: "Intermediate",
    text: "Trees, graphs and dynamic programming, once the basics are solid.",
    modules: ["prefix-sum", "backtracking", "binary-trees", "bst", "heaps", "graphs", "greedy", "dynamic-programming"],
  },
  {
    id: "advanced",
    title: "Advanced",
    text: "Specialised structures and algorithms.",
    modules: ["tries", "bits", "dsu", "segment-trees", "fenwick", "advanced-graphs", "advanced-strings"],
  },
  {
    id: "placement",
    title: "Placement Preparation",
    text: "The topics campus and entry-level interviews return to most.",
    modules: ["arrays", "strings", "hashing", "two-pointers", "sliding-window", "searching", "linked-lists", "stacks-queues", "binary-trees", "graphs", "dynamic-programming"],
  },
];
