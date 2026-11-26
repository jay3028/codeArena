export interface SeedTest {
  input: string;
  output: string;
  sample?: boolean;
}

export interface SeedProblem {
  title: string;
  statement: string;
  timeLimitMs?: number;
  memoryLimitMb?: number;
  tests: SeedTest[];
}

// The order of `tests` is the order they are judged in.
export const problems: SeedProblem[] = [
  {
    title: "Sum of Two Numbers",
    statement: `Print the sum of two integers.

Input: one line with two integers a and b (-10^12 <= a, b <= 10^12).
Output: a single integer, a + b.`,
    tests: [
      { input: "2 3\n", output: "5\n", sample: true },
      { input: "-7 4\n", output: "-3\n", sample: true },
      { input: "0 0\n", output: "0\n" },
      { input: "-5 -9\n", output: "-14\n" },
      { input: "2147483647 1\n", output: "2147483648\n" },
      { input: "1000000000000 1000000000000\n", output: "2000000000000\n" },
      { input: "-1000000000000 1000000000000\n", output: "0\n" },
    ],
  },
  {
    title: "Maximum Element",
    statement: `Find the largest value in a list.

Input: the first line has n (1 <= n <= 10^5). The second line has n integers, each between -10^9 and 10^9.
Output: the largest of the n integers.`,
    tests: [
      { input: "5\n1 9 3 7 2\n", output: "9\n", sample: true },
      { input: "3\n-4 -2 -8\n", output: "-2\n", sample: true },
      { input: "1\n42\n", output: "42\n" },
      { input: "4\n6 6 6 6\n", output: "6\n" },
      { input: "5\n100 1 2 3 4\n", output: "100\n" },
      { input: "5\n1 2 3 4 100\n", output: "100\n" },
      { input: "2\n-1000000000 -999999999\n", output: "-999999999\n" },
    ],
  },
  {
    title: "Reverse a String",
    statement: `Print a string backwards.

Input: one line with a string s of lowercase and uppercase English letters and digits, with no spaces (1 <= length <= 10^5).
Output: s reversed.`,
    tests: [
      { input: "hello\n", output: "olleh\n", sample: true },
      { input: "Code123\n", output: "321edoC\n", sample: true },
      { input: "a\n", output: "a\n" },
      { input: "level\n", output: "level\n" },
      { input: "ab\n", output: "ba\n" },
      { input: "AaBbCc\n", output: "cCbBaA\n" },
      { input: "1000000\n", output: "0000001\n" },
    ],
  },
  {
    title: "Balanced Brackets",
    statement: `Decide whether a bracket sequence is balanced: every opening bracket is closed by the same kind of bracket, in the correct order.

Input: one line with a string made only of the characters ()[]{} (1 <= length <= 10^5).
Output: YES if the sequence is balanced, otherwise NO.`,
    tests: [
      { input: "([]{})\n", output: "YES\n", sample: true },
      { input: "([)]\n", output: "NO\n", sample: true },
      { input: "()\n", output: "YES\n" },
      { input: "(\n", output: "NO\n" },
      { input: ")(\n", output: "NO\n" },
      { input: "{[()()]}[]\n", output: "YES\n" },
      { input: "(()\n", output: "NO\n" },
      { input: "())\n", output: "NO\n" },
    ],
  },
  {
    title: "Count Primes",
    statement: `Count the prime numbers that are less than or equal to n.

Input: one integer n (1 <= n <= 2000000).
Output: the number of primes p with p <= n.`,
    tests: [
      { input: "10\n", output: "4\n", sample: true },
      { input: "2\n", output: "1\n", sample: true },
      { input: "1\n", output: "0\n" },
      { input: "97\n", output: "25\n" },
      { input: "1000\n", output: "168\n" },
      { input: "100000\n", output: "9592\n" },
      { input: "2000000\n", output: "148933\n" },
    ],
  },
];
