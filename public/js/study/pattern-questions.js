// Practice at naming the approach. Scenarios are written for CodeArena; the
// numbers are the 16 patterns of the pattern list (see PATTERN_NAMES).
export const PATTERN_NAMES = {
  1: "Sliding Window",
  2: "Two Pointers",
  3: "Fast & Slow Pointers",
  4: "Merge Intervals",
  5: "Cyclic Sort",
  6: "In-place Linked List Reversal",
  7: "Tree Breadth-First Search",
  8: "Tree Depth-First Search",
  9: "Two Heaps",
  10: "Subsets",
  11: "Modified Binary Search",
  12: "Bitwise XOR",
  13: "Top K Elements",
  14: "K-way Merge",
  15: "0/1 Knapsack",
  16: "Topological Sort",
};

const q = (id, pattern, scenario, why) => ({ id, pattern, scenario, why });

export const PATTERN_QUESTIONS = [
  q("unique-substring", 1, "Find the longest substring with no repeated character.", "The answer is a contiguous range that you can grow and shrink while tracking what is inside."),
  q("k-sum", 1, "Find the largest sum of any k consecutive numbers.", "Slide a fixed window: add the new number, drop the old one."),
  q("pair-sorted", 2, "In a sorted array, find two numbers adding to a target, using O(1) extra space.", "Move one index from each end; sortedness says which to move."),
  q("dedupe", 2, "Remove duplicates from a sorted array in place.", "A reader index and a writer index walk the same array."),
  q("loop", 3, "Decide whether a linked list loops back on itself, using O(1) memory.", "A fast pointer meets a slow one only if there is a cycle."),
  q("middle", 3, "Find the middle node of a linked list in one pass, not knowing its length.", "When the fast pointer reaches the end, the slow one is halfway."),
  q("rooms", 4, "Given meeting start and end times, find how many rooms are needed.", "These are intervals: sort them and count how many overlap."),
  q("combine-ranges", 4, "Combine all overlapping time ranges into as few as possible.", "Sort by start and merge each range into the previous one when they overlap."),
  q("all-duplicates", 5, "n numbers are all between 1 and n. List those appearing twice, using O(1) extra space; you may reorder the array.", "Values map to indices, so swap each into its own slot."),
  q("first-missing", 5, "Find the smallest missing positive integer in O(n) time and constant space.", "Place each value v at index v - 1, then find the first slot that is wrong."),
  q("reverse-middle", 6, "Reverse the nodes of a linked list between two positions in one pass.", "Rewire next pointers in place and reconnect both ends."),
  q("reverse-groups", 6, "Reverse a linked list in groups of k nodes.", "Repeat the in-place reversal on each segment."),
  q("levels", 7, "Return the values of a binary tree level by level.", "A queue handles one whole level at a time."),
  q("min-depth", 7, "Find the minimum depth of a binary tree, stopping as early as possible.", "Level order reaches the nearest leaf first."),
  q("path-target", 8, "Does any root-to-leaf path of a tree add up to a target?", "Follow each path down, carrying the remaining sum."),
  q("diameter", 8, "Find the length of the longest path between any two nodes of a binary tree.", "Each node combines the depths returned by its two subtrees."),
  q("stream-median", 9, "Numbers arrive one at a time; report the median after each.", "Keep the lower half in a max-heap and the upper half in a min-heap."),
  q("capital", 9, "Each project needs some capital and gives a profit. Pick at most k to end with the most capital.", "One heap releases projects you can now afford; the other picks the most profitable."),
  q("all-subsets", 10, "List every subset of a set of distinct numbers.", "Extend all subsets found so far with the next number."),
  q("letter-case", 10, "Produce every string you can get by changing the case of the letters.", "Each letter doubles the set of results built so far."),
  q("rotated", 11, "Find a value in a sorted array rotated at an unknown point, in O(log n).", "One half around the middle is always sorted, so you can discard a half."),
  q("first-last", 11, "Find the first and last position of a value in a sorted array.", "Binary search for each boundary."),
  q("single", 12, "Every number appears twice except one. Find it with O(1) space.", "x ^ x = 0, so XOR of everything leaves the single value."),
  q("two-singles", 12, "Two numbers appear once and all others twice. Find both with O(1) space.", "XOR everything, then split the numbers by a bit where the two differ."),
  q("frequent", 13, "Return the k most frequent values.", "Count, then keep a heap of size k."),
  q("closest", 13, "Find the k points closest to the origin.", "A heap of k keeps the best so far without sorting all points."),
  q("merge-lists", 14, "Merge k sorted linked lists into one.", "A heap holds the current head of each list."),
  q("smallest-range", 14, "Find the smallest range containing at least one number from each of k sorted lists.", "Advance whichever list currently holds the minimum."),
  q("equal-split", 15, "Can an array be split into two parts with equal sums?", "Choose or skip each number to reach half the total."),
  q("capacity", 15, "Items have weights and values. Each may be taken once. Maximise value under a weight limit.", "The classic take-it-or-leave-it table over capacity."),
  q("courses", 16, "Courses have prerequisites. Find an order in which to take them all.", "Repeatedly take a course whose prerequisites are done."),
  q("alien", 16, "Words are sorted in an unknown alphabet. Work out the order of the letters.", "Each neighbouring pair gives a 'comes before' edge to order."),
];

/** The right answer and three others, in random order. */
export function options(question, random = Math.random) {
  const others = Object.keys(PATTERN_NAMES).map(Number).filter((n) => n !== question.pattern);
  const chosen = [question.pattern];
  while (chosen.length < 4) chosen.push(others.splice(Math.floor(random() * others.length), 1)[0]);
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  return chosen;
}
