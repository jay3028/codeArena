import { numberList, whole } from "../format.js";

function run({ values, target }) {
  const steps = [];
  let lo = 0;
  let hi = values.length - 1;
  let mid = null;

  const add = (at, note, marks = {}) => {
    const pointers = { lo, hi };
    if (mid !== null) pointers.mid = mid;
    steps.push({
      at,
      note,
      vars: { target, lo, hi, mid: mid ?? "-", "candidates left": Math.max(0, hi - lo + 1) },
      view: [{ kind: "array", values, marks, pointers, range: [lo, hi] }],
    });
  };

  add("start", `Search for ${target}. At first every index from 0 to ${hi} is a candidate.`);
  while (lo <= hi) {
    mid = lo + Math.floor((hi - lo) / 2);
    add("mid", `Middle index: ${lo} + (${hi} - ${lo}) / 2 = ${mid}, holding ${values[mid]}.`, { [mid]: "current" });
    if (values[mid] === target) {
      add("found", `arr[${mid}] equals ${target}. Return index ${mid}.`, { [mid]: "done" });
      return steps;
    }
    add("compare", `Is arr[${mid}] = ${values[mid]} smaller than ${target}? ${values[mid] < target ? "Yes" : "No"}.`, { [mid]: "compare" });
    if (values[mid] < target) {
      lo = mid + 1;
      mid = null;
      add("right", `The target can only be to the right. Move lo to ${lo}.`);
    } else {
      hi = mid - 1;
      mid = null;
      add("left", `The target can only be to the left. Move hi to ${hi}.`);
    }
  }
  add("missing", `lo (${lo}) has passed hi (${hi}): no candidates are left. Return -1.`);
  return steps;
}

const list = (values) => values.join(", ");

export default {
  id: "binary-search",
  title: "Binary Search",
  module: "searching",
  summary: "Find a value in a sorted array by halving the part that can still contain it.",
  intro: {
    what: "A search that looks at the middle of a sorted range and throws away the half that cannot hold the target.",
    why: "It turns a search over a million items into about twenty looks.",
    solves: "Finding a value, or a boundary, in data that is sorted or behaves like it.",
    use: ["Sorted arrays", "Finding the first value that satisfies a condition", "Answers that are monotonic: too small, too small, big enough, big enough"],
    avoid: ["Unsorted data that you search only once", "Linked lists, where jumping to the middle is itself slow"],
  },
  concept: {
    idea: "Because the array is sorted, one comparison with the middle tells you which side the target must be on.",
    how: [
      "Keep lo and hi around every index that might hold the target.",
      "Look at mid = lo + (hi - lo) / 2.",
      "If arr[mid] is the target, stop.",
      "If it is smaller, set lo = mid + 1; otherwise set hi = mid - 1.",
      "When lo passes hi, the target is not there.",
    ],
    observations: [
      "The invariant: if the target exists, it is between lo and hi.",
      "The range at least halves on every round.",
      "mid must be removed from the range each time, or the loop may never end.",
    ],
    prerequisites: ["Sorted order", "Integer division", "Loop invariants"],
    realWorld: ["Database indexes", "Finding which commit introduced a bug (git bisect)", "Dictionary lookup"],
  },
  input: {
    fields: [
      { name: "values", label: "Sorted, distinct numbers (up to 12)", value: "2, 5, 8, 12, 16, 23, 38, 56, 72, 91" },
      { name: "target", label: "Target", value: "23" },
    ],
    parse(raw) {
      const values = numberList(raw.values);
      if (values.some((v, i) => i && v <= values[i - 1])) {
        throw new Error("Binary search needs increasing numbers with no repeats.");
      }
      return { values, target: whole(raw.target) };
    },
  },
  run,
  output: ({ values, target }) => String(values.indexOf(target)),
  code: {
    cpp: ({ values, target }) => `#include <iostream>
#include <vector>
using namespace std;

int binarySearch(const vector<int>& arr, int target) {
    int lo = 0, hi = (int)arr.size() - 1;           //@start
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;               //@mid
        if (arr[mid] == target) return mid;         //@found
        if (arr[mid] < target)                      //@compare
            lo = mid + 1;                           //@right
        else
            hi = mid - 1;                           //@left
    }
    return -1;                                      //@missing
}

int main() {
    vector<int> arr = {${list(values)}};
    cout << binarySearch(arr, ${target}) << endl;
}
`,
    java: ({ values, target }) => `public class Main {
    static int binarySearch(int[] arr, int target) {
        int lo = 0, hi = arr.length - 1;                //@start
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;               //@mid
            if (arr[mid] == target) return mid;         //@found
            if (arr[mid] < target)                      //@compare
                lo = mid + 1;                           //@right
            else
                hi = mid - 1;                           //@left
        }
        return -1;                                      //@missing
    }

    public static void main(String[] args) {
        int[] arr = {${list(values)}};
        System.out.println(binarySearch(arr, ${target}));
    }
}
`,
    python: ({ values, target }) => `def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1            #@start
    while lo <= hi:
        mid = lo + (hi - lo) // 2       #@mid
        if arr[mid] == target:
            return mid                  #@found
        if arr[mid] < target:           #@compare
            lo = mid + 1                #@right
        else:
            hi = mid - 1                #@left
    return -1                           #@missing

print(binary_search([${list(values)}], ${target}))
`,
    javascript: ({ values, target }) => `function binarySearch(arr, target) {
  let lo = 0, hi = arr.length - 1;              //@start
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2); //@mid
    if (arr[mid] === target) return mid;        //@found
    if (arr[mid] < target)                      //@compare
      lo = mid + 1;                             //@right
    else
      hi = mid - 1;                             //@left
  }
  return -1;                                    //@missing
}

console.log(binarySearch([${list(values)}], ${target}));
`,
  },
  explain: [
    ["lo + (hi - lo) / 2", "The same middle as (lo + hi) / 2, but it cannot overflow a fixed-size integer."],
    ["lo <= hi", "With <=, a range of one element is still checked."],
    ["mid + 1 and mid - 1", "mid was just ruled out, so it leaves the range. This guarantees progress."],
  ],
  complexity: {
    time: [
      ["Best", "O(1)", "The first middle is the target."],
      ["Average", "O(log n)", "Each round halves the candidates."],
      ["Worst", "O(log n)", "About log₂ n + 1 rounds when the target is absent or found last."],
    ],
    space: ["O(1)", "Three indices. A recursive version would use O(log n) stack."],
  },
  examples: [
    { level: "Basic", title: "Target in the middle", values: { values: "1, 3, 5, 7, 9", target: "5" }, note: "Found on the first look." },
    { level: "Intermediate", title: "Target at the end", values: { values: "1, 3, 5, 7, 9, 11", target: "11" }, note: "lo keeps moving right." },
    { level: "Interview", title: "Target missing", values: { values: "2, 4, 6, 8, 10, 12, 14", target: "7" }, note: "Watch lo pass hi." },
  ],
  edgeCases: ["One element", "Target smaller than everything", "Target larger than everything", "Repeated values need a lower-bound version"],
  practice: ["binary-search", "search-insert-position", "find-first-and-last-position-of-element-in-sorted-array", "search-in-rotated-sorted-array", "koko-eating-bananas"],
  mistakes: [
    "while (lo < hi) with hi = mid - 1: the last candidate is never checked.",
    "lo = mid instead of mid + 1: with two elements the range stops shrinking and loops for ever.",
    "(lo + hi) / 2 can overflow in C++ and Java for very large indices.",
    "Running it on unsorted data: it returns wrong answers without any error.",
    "Expecting the first occurrence among duplicates; plain binary search returns any one.",
  ],
  quiz: [
    { q: "What must be true before binary search can be used?", options: ["All values are positive", "The data is sorted", "The size is a power of two", "No value repeats"], answer: 1, why: "Sorted order is what lets one comparison discard half the range." },
    { q: "Searching 9 in [1, 3, 5, 7, 9]: what is the second mid index?", options: ["2", "3", "4", "1"], answer: 1, why: "First mid is 2 (value 5), so lo = 3. Then mid = 3 + (4 - 3) / 2 = 3." },
    { q: "Find the error: while (lo <= hi) { mid = ...; if (arr[mid] < t) lo = mid; else hi = mid - 1; }", options: ["hi = mid - 1 can skip the answer, so use hi = mid", "lo = mid may never move, so the loop can run for ever", "lo <= hi runs one round too many, so use lo < hi", "Nothing: every round still makes the range smaller"], answer: 1, why: "When mid equals lo, assigning lo = mid changes nothing." },
    { q: "lo = 4, hi = 5, arr[4] < target. What happens next?", options: ["lo becomes 5", "hi becomes 3", "Return -1", "lo becomes 4"], answer: 0, why: "mid is 4, its value is too small, so lo = mid + 1 = 5." },
    { q: "About how many rounds does searching 1,000,000 sorted items take at worst?", options: ["1,000", "500,000", "20", "6"], answer: 2, why: "2²⁰ is just over a million, so about 20 halvings." },
  ],
};
