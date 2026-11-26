import { numberList, whole } from "../format.js";

function run({ values }) {
  const a = [...values];
  const n = a.length;
  const steps = [];
  let comparisons = 0;
  let swaps = 0;
  let sorted = n; // positions from here on are final

  const add = (at, note, extra = {}, vars = {}) => {
    const marks = {};
    for (let i = sorted; i < n; i++) marks[i] = "done";
    Object.assign(marks, extra);
    steps.push({
      at,
      note,
      vars: { ...vars, comparisons, swaps },
      view: [{ kind: "array", bars: true, values: [...a], marks }],
    });
  };

  add("start", `Start with ${n} numbers. Each pass moves the largest remaining number to the end.`);
  for (let pass = 0; pass < n - 1; pass++) {
    let swapped = false;
    add("pass", `Pass ${pass + 1}: compare neighbours up to index ${n - 1 - pass}.`, {}, { pass: pass + 1 });
    for (let j = 0; j < n - 1 - pass; j++) {
      comparisons++;
      const vars = { pass: pass + 1, j };
      const pair = { [j]: "compare", [j + 1]: "compare" };
      if (a[j] > a[j + 1]) {
        add("compare", `Comparing arr[${j}] and arr[${j + 1}]. Since ${a[j]} > ${a[j + 1]}, they are out of order.`, pair, vars);
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swaps++;
        swapped = true;
        add("swap", `Swap them: arr[${j}] is now ${a[j]} and arr[${j + 1}] is ${a[j + 1]}.`, { [j]: "current", [j + 1]: "current" }, vars);
      } else {
        add("compare", `Comparing arr[${j}] and arr[${j + 1}]. ${a[j]} is not greater than ${a[j + 1]}, so leave them.`, pair, vars);
      }
    }
    sorted = n - 1 - pass;
    add("settled", `${a[sorted]} has reached index ${sorted}, its final place.`, {}, { pass: pass + 1 });
    if (!swapped) {
      sorted = 0;
      add("early", "No swap happened in this pass, so the array is already sorted. Stop early.", {}, { pass: pass + 1 });
      break;
    }
  }
  sorted = 0;
  add("end", `Sorted: [${a.join(", ")}] after ${comparisons} comparisons and ${swaps} swaps.`);
  return steps;
}

const list = (values) => values.join(", ");

export default {
  id: "bubble-sort",
  title: "Bubble Sort",
  module: "sorting",
  summary: "Repeatedly swap neighbours that are out of order until nothing moves.",
  intro: {
    what: "A comparison sort that walks along the array, swapping each pair of neighbours that is in the wrong order.",
    why: "It is the clearest first example of how a sorting algorithm works, and of how to count its cost.",
    solves: "Rearranging a list into increasing order, in place.",
    use: ["Learning how sorting works", "Very small arrays", "Data that is already almost sorted, with the early-stop check"],
    avoid: ["Any large input: the work grows with the square of the size", "Production code, where the library sort is far better"],
  },
  concept: {
    idea: "After one full pass, the largest value has been carried to the end. Repeating on what is left sorts everything.",
    how: [
      "Compare positions j and j + 1.",
      "If the left value is larger, swap them.",
      "Move j one step right and repeat to the end of the unsorted part.",
      "The last position of that part is now final; shorten the part by one.",
      "If a whole pass makes no swap, stop.",
    ],
    observations: [
      "After pass k, the k largest values are in their final places.",
      "Equal values are never swapped, so the sort is stable.",
      "Each swap removes exactly one inversion (a pair in the wrong order).",
    ],
    prerequisites: ["Arrays and indexing", "Loops", "Swapping two variables"],
    realWorld: ["Mostly teaching", "Checking cheaply whether data is already sorted"],
  },
  input: {
    fields: [{ name: "values", label: "Numbers (up to 10)", value: "5, 1, 4, 2, 8" }],
    parse: (raw) => ({ values: numberList(raw.values, { max: 10 }) }),
  },
  run,
  output: ({ values }) => [...values].sort((a, b) => a - b).join(" "),
  code: {
    cpp: ({ values }) => `#include <iostream>
#include <vector>
using namespace std;

void bubbleSort(vector<int>& arr) {                 //@start
    int n = arr.size();
    for (int pass = 0; pass < n - 1; pass++) {      //@pass
        bool swapped = false;
        for (int j = 0; j < n - 1 - pass; j++) {
            if (arr[j] > arr[j + 1]) {              //@compare
                swap(arr[j], arr[j + 1]);           //@swap
                swapped = true;
            }
        }                                           //@settled
        if (!swapped) break;                        //@early
    }
}                                                   //@end

int main() {
    vector<int> arr = {${list(values)}};
    bubbleSort(arr);
    for (size_t i = 0; i < arr.size(); i++) cout << (i ? " " : "") << arr[i];
    cout << endl;
}
`,
    java: ({ values }) => `public class Main {
    static void bubbleSort(int[] arr) {                 //@start
        int n = arr.length;
        for (int pass = 0; pass < n - 1; pass++) {      //@pass
            boolean swapped = false;
            for (int j = 0; j < n - 1 - pass; j++) {
                if (arr[j] > arr[j + 1]) {              //@compare
                    int temp = arr[j];                  //@swap
                    arr[j] = arr[j + 1];                //@swap
                    arr[j + 1] = temp;                  //@swap
                    swapped = true;
                }
            }                                           //@settled
            if (!swapped) break;                        //@early
        }
    }                                                   //@end

    public static void main(String[] args) {
        int[] arr = {${list(values)}};
        bubbleSort(arr);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < arr.length; i++) out.append(i > 0 ? " " : "").append(arr[i]);
        System.out.println(out);
    }
}
`,
    python: ({ values }) => `def bubble_sort(arr):                       #@start
    n = len(arr)
    for p in range(n - 1):                  #@pass
        swapped = False
        for j in range(n - 1 - p):
            if arr[j] > arr[j + 1]:         #@compare
                arr[j], arr[j + 1] = arr[j + 1], arr[j]   #@swap
                swapped = True
        # arr[n - 1 - p] is now final       #@settled
        if not swapped:                     #@early
            break
    return arr                              #@end

print(*bubble_sort([${list(values)}]))
`,
    javascript: ({ values }) => `function bubbleSort(arr) {                          //@start
  const n = arr.length;
  for (let pass = 0; pass < n - 1; pass++) {        //@pass
    let swapped = false;
    for (let j = 0; j < n - 1 - pass; j++) {
      if (arr[j] > arr[j + 1]) {                    //@compare
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]]; //@swap
        swapped = true;
      }
    }                                               //@settled
    if (!swapped) break;                            //@early
  }
  return arr;                                       //@end
}

console.log(bubbleSort([${list(values)}]).join(" "));
`,
  },
  explain: [
    ["Inner loop bound n - 1 - pass", "The last `pass` positions are already final, and j + 1 must stay inside the array."],
    ["The comparison", "Uses > and not >=, so equal values keep their order."],
    ["The swapped flag", "A pass without a swap proves the array is sorted, which gives the O(n) best case."],
  ],
  complexity: {
    time: [
      ["Best", "O(n)", "Already sorted: one pass of n - 1 comparisons, then the early stop."],
      ["Average", "O(n²)", "Roughly half of all pairs are out of order and each needs its own swap."],
      ["Worst", "O(n²)", "Reverse order: (n - 1) + (n - 2) + ... + 1 comparisons and swaps."],
    ],
    space: ["O(1)", "Only a few variables; the array is sorted where it is."],
  },
  examples: [
    { level: "Basic", title: "Small unsorted array", values: { values: "3, 2, 1" }, note: "Every comparison swaps." },
    { level: "Intermediate", title: "Almost sorted", values: { values: "1, 2, 3, 5, 4, 6" }, note: "One pass fixes it and the next one stops early." },
    { level: "Interview", title: "Duplicates and negatives", values: { values: "4, -1, 4, 0, -1" }, note: "Equal values are never swapped with each other." },
  ],
  edgeCases: ["One element: no comparison at all", "All elements equal: one pass, no swaps", "Already sorted: the early stop"],
  practice: ["sort-an-array", "sort-colors", "merge-sorted-array", "height-checker"],
  mistakes: [
    "Looping j up to n - 1 and reading arr[n]: an out-of-bounds read.",
    "Forgetting - pass: still correct, but wastes work re-checking final values.",
    "Using >= to compare: breaks stability and can swap equal values for ever in a flag-controlled loop.",
    "Resetting the swapped flag outside the outer loop, so the early stop never triggers.",
    "Claiming O(n) in general: that holds only for sorted input with the flag.",
  ],
  quiz: [
    { q: "After the first pass of bubble sort (ascending), what is guaranteed?", options: ["The smallest value is first", "The largest value is last", "The first half is sorted", "Nothing"], answer: 1, why: "The largest value wins every comparison it meets and is carried to the end." },
    { q: "What does one pass turn [4, 2, 3, 1] into?", options: ["[1, 2, 3, 4]", "[2, 3, 1, 4]", "[2, 4, 1, 3]", "[4, 3, 2, 1]"], answer: 1, why: "4 swaps with 2, then with 3, then with 1, ending at the right: [2, 3, 1, 4]." },
    { q: "Find the error: for (j = 0; j < n; j++) if (arr[j] > arr[j+1]) swap(...)", options: ["The comparison should be <", "j + 1 goes past the end of the array", "swap cannot be used inside a loop", "There is no error"], answer: 1, why: "When j = n - 1, arr[j + 1] is outside the array. The bound must be j < n - 1." },
    { q: "The array is [1, 5, 3] and j has just become 1. What happens next?", options: ["Compare 1 and 5", "Compare 5 and 3, then swap them", "Compare 5 and 3, leave them", "The pass ends"], answer: 1, why: "j = 1 compares arr[1] = 5 with arr[2] = 3; 5 > 3, so they swap." },
    { q: "Best-case time with the early-stop flag?", options: ["O(1)", "O(n)", "O(n log n)", "O(n²)"], answer: 1, why: "A sorted array needs one pass to discover that no swap is needed." },
  ],
};
