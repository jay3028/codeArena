// Flashcards written for CodeArena. Ids must stay the same: review history is
// stored under them.
const deck = (id, title, cards) => ({
  id,
  title,
  cards: cards.map(([key, front, back]) => ({ id: `${id}-${key}`, front, back })),
});

export const DECKS = [
  deck("complexity", "Complexity", [
    ["binary-search", "Time of binary search on a sorted array?", "O(log n): each comparison halves the candidates."],
    ["hash-lookup", "Time of a hash table lookup?", "O(1) on average; O(n) in the worst case, when keys collide."],
    ["merge-sort", "Time and extra space of merge sort on an array?", "O(n log n) time in every case; O(n) extra space."],
    ["quick-sort", "Average and worst time of quick sort?", "Average O(n log n). Worst O(n²), when pivots split very unevenly."],
    ["heap-sort", "Time and extra space of heap sort?", "O(n log n) time; O(1) extra space."],
    ["build-heap", "Cost of building a heap from n items at once?", "O(n). Inserting them one by one would be O(n log n)."],
    ["heap-ops", "Cost of insert and remove-top on a binary heap?", "O(log n) each. Reading the top is O(1)."],
    ["counting-sort", "Time of counting sort for n values in a range of size k?", "O(n + k). It does not compare elements."],
    ["bfs-dfs", "Time of BFS or DFS with an adjacency list?", "O(V + E)."],
    ["dijkstra", "Time of Dijkstra with a binary heap, and its restriction?", "O((V + E) log V). Edge weights must not be negative."],
    ["bellman-ford", "Time of Bellman-Ford, and what can it do that Dijkstra cannot?", "O(V·E). It handles negative edges and detects negative cycles."],
    ["floyd-warshall", "Time and space of Floyd-Warshall?", "O(V³) time and O(V²) space, for all pairs of shortest paths."],
    ["append", "Cost of appending to a dynamic array?", "Amortised O(1). A single append that resizes costs O(n)."],
    ["list-access", "Cost of reading the k-th node of a singly linked list?", "O(k): you must follow the links from the head."],
    ["bst", "Search time in a binary search tree?", "O(h) for height h: O(log n) if balanced, O(n) if it is a chain."],
    ["union-find", "Cost of union-find with path compression and union by rank?", "Amortised O(α(n)) per operation, which is practically constant."],
    ["trie", "Cost of inserting or finding a word of length L in a trie?", "O(L), however many words are stored."],
    ["segment-tree", "Segment tree: build, query and point update?", "Build O(n); range query and point update O(log n)."],
    ["fenwick", "Fenwick tree: point update and prefix sum?", "Both O(log n), using one array of size n."],
    ["subsets", "Time to generate every subset of n items?", "O(n · 2ⁿ): there are 2ⁿ subsets of up to n items each."],
    ["permutations", "Time to generate every permutation of n items?", "O(n · n!)."],
    ["kmp", "Time of KMP string search, text n and pattern m?", "O(n + m)."],
    ["sieve", "Time of the Sieve of Eratosthenes up to n?", "O(n log log n)."],
  ]),
  deck("concepts", "Concepts", [
    ["stable", "What is a stable sort?", "One that keeps items with equal keys in their original order."],
    ["stack-queue", "How do a stack and a queue differ?", "A stack is last in, first out; a queue is first in, first out."],
    ["amortised", "What does amortised cost mean?", "The average cost per operation over a whole sequence, even if one operation is expensive."],
    ["dp", "Which two properties make dynamic programming fit?", "Overlapping subproblems and optimal substructure."],
    ["memo-tab", "Memoisation versus tabulation?", "Memoisation caches results of recursive calls (top down); tabulation fills a table in order (bottom up)."],
    ["greedy", "When is a greedy algorithm correct?", "Only when a locally best choice can be proved to lead to a best overall answer."],
    ["invariant", "What is a loop invariant?", "A statement that is true before and after every iteration, used to argue the loop is correct."],
    ["min-heap", "What is the min-heap property?", "Every node is no larger than its children, so the smallest item is at the root."],
    ["bst-rule", "What is the binary search tree rule?", "Everything in a node's left subtree is smaller and everything in its right subtree is larger, not just its two children."],
    ["topological", "When does a directed graph have a topological order?", "Exactly when it has no cycle."],
    ["tree", "When is a graph a tree?", "When it is connected and has no cycle; with n nodes it then has n - 1 edges."],
    ["collision", "Two ways to handle hash collisions?", "Chaining (a list per bucket) and open addressing (probe for another slot)."],
    ["backtracking", "What are the three moves of backtracking?", "Choose, explore, then undo the choice."],
    ["prefix", "How does a prefix sum answer a range sum?", "sum(l..r) = prefix[r] - prefix[l - 1], in O(1) after O(n) preparation."],
  ]),
  deck("interview", "Interview revision", [
    ["clarify", "What should you clarify before coding?", "Input sizes and ranges, duplicates, empty input, whether it is sorted, and what to return on ties or failure."],
    ["limit-1e5", "n is up to 100,000. Is O(n²) acceptable?", "Usually not: about 10¹⁰ steps. Aim for O(n log n) or O(n)."],
    ["limit-20", "n is at most 20. What does that suggest?", "Exponential methods are possible: try all subsets, backtracking or bitmask DP."],
    ["stuck", "You are stuck. What is a good first move?", "State a brute force solution, then look for the work it repeats."],
    ["overflow", "Summing 100,000 values of up to 10⁹: what type?", "A 64-bit integer (long long, long). A 32-bit one overflows."],
    ["mid", "A safe way to compute the middle index?", "lo + (hi - lo) / 2."],
    ["test", "How do you check your code before saying it is done?", "Dry run a small example, then the edge cases: empty, one element, duplicates, extremes."],
    ["tradeoff", "How should you present a solution's cost?", "Give time and extra space, and say what you traded for what."],
  ]),
];

export const ALL_CARDS = DECKS.flatMap((d) => d.cards.map((card) => ({ ...card, deck: d.id })));
