import { whole } from "../format.js";

function run({ n }) {
  const ways = Array(n + 1).fill(null);
  const steps = [];

  const add = (at, note, current = null, from = [], vars = {}) => {
    const marks = {};
    ways.forEach((value, i) => {
      if (value !== null) marks[i] = "done";
    });
    for (const i of from) marks[i] = "compare";
    if (current !== null) marks[current] = "current";
    steps.push({
      at,
      note,
      vars: { n, ...vars },
      view: [{ kind: "array", label: "ways[i] = number of ways to reach step i", values: ways.map((v) => v ?? "?"), marks }],
    });
  };

  add("start", `How many ways are there to climb ${n} step(s), taking 1 or 2 at a time? ways[i] will hold the answer for i steps.`);
  ways[0] = 1;
  add("base", "There is exactly one way to be at the bottom: do nothing.", 0);
  ways[1] = 1;
  add("base", "There is exactly one way to reach step 1.", 1);
  for (let i = 2; i <= n; i++) {
    add("loop", `Step ${i}: the last move was either 1 step from ${i - 1} or 2 steps from ${i - 2}.`, i, [i - 1, i - 2], { i });
    ways[i] = ways[i - 1] + ways[i - 2];
    add("fill", `ways[${i}] = ways[${i - 1}] + ways[${i - 2}] = ${ways[i - 1]} + ${ways[i - 2]} = ${ways[i]}.`, i, [i - 1, i - 2], { i });
  }
  add("end", `Answer: ways[${n}] = ${ways[n]}.`, n);
  return steps;
}

// Counted a second way: choose which of the moves are double steps.
function expected({ n }) {
  let total = 0;
  for (let doubles = 0; 2 * doubles <= n; doubles++) {
    let choose = 1;
    for (let i = 1; i <= doubles; i++) choose = (choose * (n - doubles - i + 1)) / i;
    total += Math.round(choose);
  }
  return String(total);
}

export default {
  id: "climbing-stairs",
  title: "Climbing Stairs (Dynamic Programming)",
  module: "dynamic-programming",
  summary: "Count the ways up a staircase by reusing the answers for smaller staircases.",
  intro: {
    what: "Counting the ways to climb n steps when each move is 1 or 2 steps.",
    why: "It is the smallest complete example of dynamic programming: state, recurrence, base cases and order.",
    solves: "Counting problems where the last choice splits the problem into smaller copies of itself.",
    use: ["Overlapping subproblems", "Counting or optimising over sequences of choices", "When plain recursion repeats the same calls"],
    avoid: ["Problems without repeated subproblems, where divide and conquer is enough", "When a direct formula is available and exact"],
  },
  concept: {
    idea: "To arrive at step i, the last move came from i - 1 or from i - 2. Those two groups of routes never overlap.",
    how: [
      "Define ways[i] as the number of ways to reach step i.",
      "Set ways[0] = 1 and ways[1] = 1.",
      "For i from 2 up to n, add ways[i - 1] and ways[i - 2].",
      "Read the answer from ways[n].",
    ],
    observations: [
      "The values are the Fibonacci numbers, shifted by one place.",
      "Only the last two values are needed, so the table can become two variables.",
      "Plain recursion recomputes the same i many times and takes exponential time.",
    ],
    prerequisites: ["Recursion", "Arrays", "Addition of independent cases"],
    realWorld: ["Counting routes or schedules", "A model for many sequence problems such as house robber and decode ways"],
  },
  input: {
    fields: [{ name: "n", label: "Number of steps (1 to 14)", value: "6" }],
    parse: (raw) => ({ n: whole(raw.n, { low: 1, high: 14, name: "The number of steps" }) }),
  },
  run,
  output: expected,
  code: {
    cpp: ({ n }) => `#include <iostream>
#include <vector>
using namespace std;

long long climbStairs(int n) {
    vector<long long> ways(n + 1);          //@start
    ways[0] = 1;                            //@base
    ways[1] = 1;                            //@base
    for (int i = 2; i <= n; i++) {          //@loop
        ways[i] = ways[i - 1] + ways[i - 2];   //@fill
    }
    return ways[n];                         //@end
}

int main() {
    cout << climbStairs(${n}) << endl;
}
`,
    java: ({ n }) => `public class Main {
    static long climbStairs(int n) {
        long[] ways = new long[n + 1];          //@start
        ways[0] = 1;                            //@base
        ways[1] = 1;                            //@base
        for (int i = 2; i <= n; i++) {          //@loop
            ways[i] = ways[i - 1] + ways[i - 2];   //@fill
        }
        return ways[n];                         //@end
    }

    public static void main(String[] args) {
        System.out.println(climbStairs(${n}));
    }
}
`,
    python: ({ n }) => `def climb_stairs(n):
    ways = [0] * (n + 1)                    #@start
    ways[0] = 1                             #@base
    ways[1] = 1                             #@base
    for i in range(2, n + 1):               #@loop
        ways[i] = ways[i - 1] + ways[i - 2]    #@fill
    return ways[n]                          #@end

print(climb_stairs(${n}))
`,
    javascript: ({ n }) => `function climbStairs(n) {
  const ways = Array(n + 1).fill(0);        //@start
  ways[0] = 1;                              //@base
  ways[1] = 1;                              //@base
  for (let i = 2; i <= n; i++) {            //@loop
    ways[i] = ways[i - 1] + ways[i - 2];    //@fill
  }
  return ways[n];                           //@end
}

console.log(climbStairs(${n}));
`,
  },
  explain: [
    ["Table size n + 1", "Index n itself must exist."],
    ["ways[0] = 1", "It makes ways[2] = 2 come out of the same formula as every other step."],
    ["Loop from small to large", "ways[i - 1] and ways[i - 2] are ready before ways[i] needs them."],
  ],
  complexity: {
    time: [
      ["Best", "O(n)", "Every entry up to n is filled once."],
      ["Average", "O(n)", "The same."],
      ["Worst", "O(n)", "The same. Recursion without memory would be about O(1.6ⁿ)."],
    ],
    space: ["O(n)", "The table. Keeping only the last two values reduces it to O(1)."],
  },
  examples: [
    { level: "Basic", title: "Two steps", values: { n: "2" }, note: "1+1 or 2: two ways." },
    { level: "Intermediate", title: "Five steps", values: { n: "5" }, note: "Watch each entry use the previous two." },
    { level: "Interview", title: "A longer staircase", values: { n: "14" }, note: "Recursion without memory would already make hundreds of calls." },
  ],
  edgeCases: ["n = 1", "n = 0 has one way (do nothing)", "Large n overflows 32-bit integers (from n = 46) and later 64-bit ones"],
  practice: ["climbing-stairs", "min-cost-climbing-stairs", "house-robber", "decode-ways", "fibonacci-number"],
  mistakes: [
    "Making the table of size n and then reading ways[n].",
    "Setting ways[0] = 0, which makes ways[2] equal 1 instead of 2.",
    "Writing the loop as i < n, so the last entry is never filled.",
    "Using plain recursion and wondering why n = 45 is slow.",
    "Ignoring overflow for large n in C++ and Java.",
  ],
  quiz: [
    { q: "Why is ways[i] = ways[i-1] + ways[i-2]?", options: ["Each step can be taken in two ways, so the count keeps doubling", "The last move is 1 step or 2 steps, and these cases do not overlap", "A staircase splits into two halves that are counted separately", "Every route to step i must pass through both i - 1 and i - 2"], answer: 1, why: "Every route ends in exactly one of the two moves, so the counts add." },
    { q: "What is the answer for n = 4?", options: ["4", "5", "6", "8"], answer: 1, why: "ways: 1, 1, 2, 3, 5." },
    { q: "Find the error: vector<long long> ways(n); ... return ways[n];", options: ["long long is too small for the value held at ways[n]", "The table is one element too small to have index n", "The loop must run downwards for ways[n] to be filled", "Nothing: a vector grows when ways[n] is first used"], answer: 1, why: "Indices run to n - 1, so ways[n] is out of bounds. It needs n + 1." },
    { q: "The table is 1, 1, 2, 3, ? . What is filled next?", options: ["4", "5", "6", "9"], answer: 1, why: "The sum of the previous two entries: 3 + 2." },
    { q: "Time of the table method?", options: ["O(2ⁿ)", "O(n²)", "O(n)", "O(log n)"], answer: 2, why: "One addition per step." },
  ],
};
