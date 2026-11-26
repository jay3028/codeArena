// CodeArena's own short guides, by pattern number. The pattern list and its
// example problems come from the source repository; this wording does not.
const note = (summary, when, concepts) => ({ summary, when, concepts });

export const PATTERN_NOTES = {
  1: note(
    "Keep a window over a contiguous part of an array or string. Grow it from the right and shrink it from the left, updating a running answer instead of recomputing it.",
    ["The answer is about a contiguous subarray or substring", "You are asked for the longest, shortest or best such range", "A brute force would recompute overlapping ranges"],
    ["Running sum or frequency map", "Shrink while the window is invalid", "Each element enters and leaves once: O(n)"],
  ),
  2: note(
    "Use two indices that move towards each other, or in the same direction, so that a pair or partition is found in one pass.",
    ["The input is sorted, or can be sorted", "You need pairs or triplets meeting a condition", "You must rearrange in place with O(1) extra space"],
    ["Which pointer to move, and why it is safe", "Skipping duplicates", "Reader and writer pointers"],
  ),
  3: note(
    "Move one pointer one step and another two steps. If the structure loops, the fast one catches the slow one; if not, the slow one is at the middle when the fast one ends.",
    ["Detecting a cycle in a list or a sequence", "Finding the middle of a linked list in one pass", "Constant extra memory is required"],
    ["Meeting point inside a cycle", "Finding where the cycle starts", "Treating number sequences as linked lists"],
  ),
  4: note(
    "Sort intervals by start time, then walk through them once, merging or counting overlaps.",
    ["The input is made of ranges or time slots", "You need overlaps, gaps or free time", "You are scheduling rooms or resources"],
    ["Overlap test: next start <= current end", "Sort by start or by end", "A min-heap of end times counts parallel intervals"],
  ),
  5: note(
    "When values lie in a known range such as 1 to n, swap each value into the index where it belongs. Anything out of place then reveals what is missing or repeated.",
    ["Numbers are drawn from a range tied to the array length", "Find missing or duplicate values", "No extra array is allowed"],
    ["Value to index mapping", "Swap until the current slot is right", "A second pass reads off the answer"],
  ),
  6: note(
    "Reverse all or part of a linked list by changing the next pointers as you go, without allocating new nodes.",
    ["Reverse a list, a segment, or groups of k nodes", "The task forbids extra memory", "You need to rotate or reorder nodes"],
    ["previous, current and next pointers", "Reconnecting the reversed segment", "A dummy head node"],
  ),
  7: note(
    "Visit a tree level by level using a queue, handling one whole level in each round.",
    ["The question mentions levels or depth order", "You need the minimum depth", "Nodes on the same level must be linked or compared"],
    ["Queue size marks the level boundary", "O(n) time, memory grows with width", "Zigzag and right-side views"],
  ),
  8: note(
    "Follow a path from the root to a leaf before trying the next one, usually with recursion that carries the state of the current path.",
    ["Questions about root-to-leaf paths", "A node's answer depends on its subtrees", "You need heights, diameters or path sums"],
    ["Pass state down, return results up", "Undo changes when backtracking", "Global best versus value returned to the parent"],
  ),
  9: note(
    "Split the numbers into a smaller half in a max-heap and a larger half in a min-heap. The tops give the middle at any time.",
    ["Medians of a stream or window", "Repeatedly pick the best option from a growing set", "Two groups must stay balanced"],
    ["Rebalance after each insert", "Lazy removal for sliding windows", "O(log n) per update"],
  ),
  10: note(
    "Build all subsets, permutations or combinations by extending the results found so far, one element at a time.",
    ["The task asks for all possible arrangements", "Input sizes are small", "Choices are made one at a time"],
    ["Breadth-style expansion or recursion", "Skipping duplicates after sorting", "Output grows as 2^n or n!"],
  ),
  11: note(
    "Binary search on sorted, rotated or monotonic data, including searching for a boundary instead of an exact value.",
    ["The data is sorted, rotated or bitonic", "A yes/no test is false then true", "You need the first or last position"],
    ["Keeping the invariant on low and high", "Choosing which half is sorted", "Avoiding off-by-one loops"],
  ),
  12: note(
    "XOR cancels pairs: x ^ x = 0 and x ^ 0 = x. That finds unpaired values without extra memory.",
    ["Every value appears twice except a few", "Missing-number puzzles", "Bit flipping and complements"],
    ["XOR is commutative and associative", "Isolating the lowest set bit", "Masks"],
  ),
  13: note(
    "Keep a heap of only k items, so the k largest, smallest or most frequent can be found without sorting everything.",
    ["The words top, closest, k-th or most frequent", "Data arrives as a stream", "k is much smaller than n"],
    ["Min-heap for the k largest", "Frequency map first", "O(n log k)"],
  ),
  14: note(
    "Merge several sorted sequences by always taking the smallest head, tracked in a min-heap.",
    ["Several sorted lists, arrays or matrix rows", "The k-th smallest across them", "The smallest range covering all of them"],
    ["Heap entries remember their source", "O(n log k) for k lists", "Early stop at the k-th item"],
  ),
  15: note(
    "Dynamic programming over choices with a capacity: for each item, take it or leave it, and remember the best result for each remaining capacity.",
    ["Pick items under a weight, sum or count limit", "Partition an array into equal parts", "Overlapping subproblems with optimal substructure"],
    ["Define the state clearly", "Top-down memo versus bottom-up table", "Reducing to a one-dimensional array"],
  ),
  16: note(
    "Order the nodes of a directed graph so that every edge points forward, by repeatedly removing nodes that have no remaining prerequisites.",
    ["Tasks have prerequisites", "You must detect circular dependencies", "An order has to be reconstructed from pairs"],
    ["In-degree counts and a queue of sources", "A cycle means no valid order", "O(vertices + edges)"],
  ),
};
