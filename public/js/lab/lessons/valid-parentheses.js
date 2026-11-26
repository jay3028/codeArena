const CLOSER = { "(": ")", "[": "]", "{": "}" };

function run({ text }) {
  const chars = [...text];
  const stack = [];
  const steps = [];

  const add = (at, note, i, tone = "current") => {
    const marks = {};
    for (let j = 0; j < Math.min(i, chars.length); j++) marks[j] = "done";
    if (i >= 0 && i < chars.length) marks[i] = tone;
    steps.push({
      at,
      note,
      vars: { i: i < 0 ? "-" : i, char: chars[i] ?? "-", "stack size": stack.length, "expected next closer": stack.at(-1) ?? "-" },
      view: [
        { kind: "array", label: "Input", values: chars, marks },
        { kind: "chips", label: "Stack of expected closers (top on the right)", items: [...stack], active: stack.length - 1 },
      ],
    });
  };

  add("start", "Start with an empty stack.", -1);
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (CLOSER[c]) {
      stack.push(CLOSER[c]);
      add("push", `"${c}" opens a pair. Push the closer it expects: "${CLOSER[c]}".`, i);
    } else {
      const top = stack.pop();
      if (top !== c) {
        add("mismatch", top === undefined
          ? `"${c}" closes something, but nothing is open. The answer is false.`
          : `"${c}" arrived, but "${top}" was expected. The answer is false.`, i, "compare");
        return steps;
      }
      add("match", `"${c}" is exactly what the top of the stack expected. Pop it.`, i);
    }
  }
  add("end", stack.length
    ? `The input is finished but ${stack.length} bracket(s) were never closed. The answer is false.`
    : "The input is finished and the stack is empty. The answer is true.", chars.length);
  return steps;
}

function valid(text) {
  let current = text;
  let before;
  do {
    before = current;
    current = current.replace(/\(\)|\[\]|\{\}/g, "");
  } while (current !== before);
  return current === "";
}

export default {
  id: "valid-parentheses",
  title: "Valid Parentheses (Stack)",
  module: "stacks-queues",
  summary: "Use a stack to check that every bracket is closed by the right one, in the right order.",
  intro: {
    what: "A check that brackets are properly nested.",
    why: "It shows exactly what a stack is for: the last thing opened must be the first thing closed.",
    solves: "Deciding whether a string of ()[]{} is balanced.",
    use: ["Nested structures", "Matching pairs", "Undoing things in reverse order"],
    avoid: ["A single bracket type, where a counter is enough", "Problems where order of processing is first-in, first-out"],
  },
  concept: {
    idea: "Whenever a bracket opens, remember which closer it needs. Each closer must be the one most recently remembered.",
    how: [
      "Read the characters left to right.",
      "For an opening bracket, push its matching closer.",
      "For a closing bracket, pop: the popped item must equal it.",
      "At the end, the stack must be empty.",
    ],
    observations: [
      "A stack returns items in reverse order, which is the order nesting needs.",
      "Pushing the expected closer makes the comparison a single equality test.",
      "An odd-length string can never be balanced.",
    ],
    prerequisites: ["Stack: push, pop, top", "Strings"],
    realWorld: ["Code editors and compilers", "Parsing JSON and HTML", "The function call stack itself"],
  },
  input: {
    fields: [{ name: "text", label: "Brackets (up to 12 of ()[]{})", value: "{[()()]}" }],
    parse(raw) {
      const text = String(raw.text).replace(/\s+/g, "");
      if (!text) throw new Error("Enter at least one bracket.");
      if (text.length > 12) throw new Error("Use at most 12 characters.");
      if (!/^[()[\]{}]+$/.test(text)) throw new Error("Only the characters ( ) [ ] { } are allowed.");
      return { text };
    },
  },
  run,
  output: ({ text }) => (valid(text) ? "true" : "false"),
  code: {
    cpp: ({ text }) => `#include <iostream>
#include <stack>
#include <string>
using namespace std;

bool isValid(const string& text) {
    stack<char> expected;                                   //@start
    for (char c : text) {
        if (c == '(') expected.push(')');                   //@push
        else if (c == '[') expected.push(']');              //@push
        else if (c == '{') expected.push('}');              //@push
        else {
            if (expected.empty() || expected.top() != c)
                return false;                               //@mismatch
            expected.pop();                                 //@match
        }
    }
    return expected.empty();                                //@end
}

int main() {
    cout << (isValid("${text}") ? "true" : "false") << endl;
}
`,
    java: ({ text }) => `import java.util.ArrayDeque;
import java.util.Deque;

public class Main {
    static boolean isValid(String text) {
        Deque<Character> expected = new ArrayDeque<>();         //@start
        for (char c : text.toCharArray()) {
            if (c == '(') expected.push(')');                   //@push
            else if (c == '[') expected.push(']');              //@push
            else if (c == '{') expected.push('}');              //@push
            else {
                if (expected.isEmpty() || expected.pop() != c)  //@match
                    return false;                               //@mismatch
            }
        }
        return expected.isEmpty();                              //@end
    }

    public static void main(String[] args) {
        System.out.println(isValid("${text}"));
    }
}
`,
    python: ({ text }) => `def is_valid(text):
    closer = {"(": ")", "[": "]", "{": "}"}
    expected = []                                   #@start
    for c in text:
        if c in closer:
            expected.append(closer[c])              #@push
        elif not expected or expected.pop() != c:   #@match
            return False                            #@mismatch
    return not expected                             #@end

print("true" if is_valid("${text}") else "false")
`,
    javascript: ({ text }) => `function isValid(text) {
  const closer = { "(": ")", "[": "]", "{": "}" };
  const expected = [];                      //@start
  for (const c of text) {
    if (closer[c]) {
      expected.push(closer[c]);             //@push
    } else if (expected.pop() !== c) {      //@match
      return false;                         //@mismatch
    }
  }
  return expected.length === 0;             //@end
}

console.log(isValid("${text}"));
`,
  },
  explain: [
    ["Push the closer, not the opener", "Then every closing bracket is checked with one comparison."],
    ["Check for an empty stack", "A closer with nothing open must fail, not crash."],
    ["The final empty check", "\"((\" never mismatches, yet is not valid."],
  ],
  complexity: {
    time: [
      ["Best", "O(1)", "The first character is a closer, so it fails at once."],
      ["Average", "O(n)", "Each character is pushed or popped at most once."],
      ["Worst", "O(n)", "A valid string is read to the end."],
    ],
    space: ["O(n)", "All characters may be openers waiting on the stack."],
  },
  examples: [
    { level: "Basic", title: "One pair", values: { text: "()" }, note: "Push, then pop." },
    { level: "Intermediate", title: "Wrong order", values: { text: "([)]" }, note: "Counting each type would wrongly accept this." },
    { level: "Interview", title: "Never closed", values: { text: "{[()" }, note: "No mismatch, but the stack is not empty at the end." },
  ],
  edgeCases: ["A single bracket", "Starts with a closer", "Only openers", "Deeply nested input"],
  practice: ["valid-parentheses", "min-stack", "daily-temperatures", "generate-parentheses", "longest-valid-parentheses"],
  mistakes: [
    "Popping an empty stack (an error in C++ and Java).",
    "Returning true after the loop without checking the stack is empty.",
    "Counting each bracket type separately: \"([)]\" has matching counts but wrong order.",
    "Using a queue, which gives back the oldest opener instead of the newest.",
    "In Java, comparing Character objects with == instead of letting them unbox to char.",
  ],
  quiz: [
    { q: "Which data structure fits bracket matching?", options: ["Queue", "Stack", "Heap", "Hash set"], answer: 1, why: "The most recently opened bracket must close first: last in, first out." },
    { q: "After reading \"{[(\", what is on top of the stack of expected closers?", options: ["}", "]", ")", "("], answer: 2, why: "The last opener was \"(\", so \")\" is expected next." },
    { q: "Find the error: the loop ends and the function simply returns true.", options: ["It should return false", "Unclosed openers would be accepted", "The stack must be sorted first", "No error"], answer: 1, why: "\"((\" passes the loop. The answer must be whether the stack is empty." },
    { q: "Stack is empty and the next character is \")\". What happens?", options: ["Push \")\"", "Ignore it", "Return false", "Pop twice"], answer: 2, why: "Nothing is open, so the closer has no partner." },
    { q: "Worst-case extra space for input of length n?", options: ["O(1)", "O(log n)", "O(n)", "O(n²)"], answer: 2, why: "A string of only openers puts all n on the stack." },
  ],
};
