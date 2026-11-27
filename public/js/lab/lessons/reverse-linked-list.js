import { numberList } from "../format.js";

function run({ values }) {
  const next = values.map((_, i) => (i + 1 < values.length ? i + 1 : null));
  const steps = [];
  let prev = null;
  let curr = 0;
  let ahead = null;
  const name = (i) => (i === null ? "null" : values[i]);

  const add = (at, note, withAhead = false) => {
    const marks = {};
    // Everything from prev backwards already points the new way.
    if (prev !== null) for (let i = 0; i <= prev; i++) marks[i] = "done";
    if (curr !== null) marks[curr] = "current";
    const pointers = { prev, curr };
    if (withAhead) pointers.next = ahead;
    steps.push({
      at,
      note,
      vars: { prev: name(prev), curr: name(curr), next: withAhead ? name(ahead) : "-" },
      view: [{ kind: "list", values, next: [...next], pointers, marks }],
    });
  };

  add("start", "prev is null and curr is the head. Nothing has been reversed yet.");
  while (curr !== null) {
    ahead = next[curr];
    add("save", `Remember the node after ${values[curr]} (${name(ahead)}), before its link is changed.`, true);
    next[curr] = prev;
    add("flip", `Point ${values[curr]} backwards, at ${name(prev)}.`, true);
    prev = curr;
    add("prev", `Move prev to ${values[prev]}.`, true);
    curr = ahead;
    add("curr", curr === null ? "Move curr to null: there are no more nodes." : `Move curr to ${values[curr]}.`);
  }
  add("end", `Done. prev (${values[prev]}) is the new head.`);
  return steps;
}

const list = (values) => values.join(", ");

export default {
  id: "reverse-linked-list",
  title: "Reverse a Linked List",
  module: "linked-lists",
  summary: "Turn every next pointer around using three references and no extra list.",
  intro: {
    what: "Changing each node of a singly linked list to point at the node before it.",
    why: "It is the basic pointer-rewiring skill behind many linked list problems.",
    solves: "Producing the list in the opposite order, in place.",
    use: ["Reversing a list or a segment of it", "Checking whether a list is a palindrome", "Adding numbers stored as lists"],
    avoid: ["When the original order is still needed: copy first", "When an array would serve and needs no pointer work"],
  },
  concept: {
    idea: "Walk the list once. At each node, save what comes next, point the node backwards, then step forward.",
    how: [
      "Start with prev = null and curr = head.",
      "Save next = curr.next.",
      "Set curr.next = prev.",
      "Move prev to curr, then curr to next.",
      "When curr is null, prev is the new head.",
    ],
    observations: [
      "The next node must be saved before the link is overwritten, or the rest of the list is lost.",
      "The list is always in two valid parts: a reversed part headed by prev and an untouched part headed by curr.",
    ],
    prerequisites: ["References or pointers", "Linked list nodes", "Loops"],
    realWorld: ["Undo histories", "Reordering queues of tasks", "A building block of reverse-in-groups problems"],
  },
  input: {
    fields: [{ name: "values", label: "Node values (up to 7)", value: "1, 2, 3, 4" }],
    parse: (raw) => ({ values: numberList(raw.values, { max: 7 }) }),
  },
  run,
  output: ({ values }) => [...values].reverse().join(" "),
  code: {
    cpp: ({ values }) => `#include <iostream>
#include <vector>
using namespace std;

struct Node {
    int value;
    Node* next;
};

Node* reverseList(Node* head) {
    Node* prev = nullptr;                   //@start
    Node* curr = head;                      //@start
    while (curr != nullptr) {
        Node* next = curr->next;            //@save
        curr->next = prev;                  //@flip
        prev = curr;                        //@prev
        curr = next;                        //@curr
    }
    return prev;                            //@end
}

int main() {
    vector<int> values = {${list(values)}};
    Node* head = nullptr;
    for (int i = (int)values.size() - 1; i >= 0; i--) head = new Node{values[i], head};

    bool first = true;
    for (Node* n = reverseList(head); n != nullptr; n = n->next) {
        cout << (first ? "" : " ") << n->value;
        first = false;
    }
    cout << endl;
}
`,
    java: ({ values }) => `public class Main {
    static class Node {
        int value;
        Node next;
        Node(int value, Node next) { this.value = value; this.next = next; }
    }

    static Node reverseList(Node head) {
        Node prev = null;                       //@start
        Node curr = head;                       //@start
        while (curr != null) {
            Node next = curr.next;              //@save
            curr.next = prev;                   //@flip
            prev = curr;                        //@prev
            curr = next;                        //@curr
        }
        return prev;                            //@end
    }

    public static void main(String[] args) {
        int[] values = {${list(values)}};
        Node head = null;
        for (int i = values.length - 1; i >= 0; i--) head = new Node(values[i], head);

        StringBuilder out = new StringBuilder();
        for (Node n = reverseList(head); n != null; n = n.next) {
            if (out.length() > 0) out.append(" ");
            out.append(n.value);
        }
        System.out.println(out);
    }
}
`,
    python: ({ values }) => `class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def reverse_list(head):
    prev = None                 #@start
    curr = head                 #@start
    while curr is not None:
        nxt = curr.next         #@save
        curr.next = prev        #@flip
        prev = curr             #@prev
        curr = nxt              #@curr
    return prev                 #@end

head = None
for value in reversed([${list(values)}]):
    head = Node(value, head)

node = reverse_list(head)
out = []
while node:
    out.append(node.value)
    node = node.next
print(*out)
`,
    javascript: ({ values }) => `function reverseList(head) {
  let prev = null;              //@start
  let curr = head;              //@start
  while (curr !== null) {
    const next = curr.next;     //@save
    curr.next = prev;           //@flip
    prev = curr;                //@prev
    curr = next;                //@curr
  }
  return prev;                  //@end
}

let head = null;
for (const value of [${list(values)}].reverse()) head = { value, next: head };

const out = [];
for (let n = reverseList(head); n !== null; n = n.next) out.push(n.value);
console.log(out.join(" "));
`,
  },
  explain: [
    ["Saving next first", "Once curr.next is overwritten, the old link is the only way to the rest of the list."],
    ["Return prev, not curr", "curr is null when the loop ends; prev is the last node visited."],
    ["No new nodes", "Only the links change, so the extra space stays constant."],
  ],
  complexity: {
    time: [
      ["Best", "O(n)", "Every node's link must change."],
      ["Average", "O(n)", "One visit per node."],
      ["Worst", "O(n)", "The same single pass."],
    ],
    space: ["O(1)", "Three references. The recursive version uses O(n) call stack."],
  },
  examples: [
    { level: "Basic", title: "Two nodes", values: { values: "1, 2" }, note: "The smallest list where anything changes." },
    { level: "Intermediate", title: "Five nodes", values: { values: "1, 2, 3, 4, 5" }, note: "Follow prev as the reversed part grows." },
    { level: "Interview", title: "Repeated values", values: { values: "7, 7, 2, 7" }, note: "Nodes are moved by reference, so equal values are no problem." },
  ],
  edgeCases: ["Empty list: return null", "One node: it is already reversed", "A list with a cycle would loop for ever"],
  practice: ["reverse-linked-list", "reverse-linked-list-ii", "palindrome-linked-list", "reverse-nodes-in-k-group", "swap-nodes-in-pairs"],
  mistakes: [
    "Setting curr.next = prev before saving the next node: the rest of the list is lost.",
    "Returning head or curr instead of prev.",
    "Moving curr before prev, so prev points at the wrong node.",
    "Forgetting that the old head now ends the list and must point to null.",
    "Calling the recursive version O(1) space: its call stack grows with the list.",
  ],
  quiz: [
    { q: "Which line must come before curr.next = prev?", options: ["prev = curr", "next = curr.next", "curr = next", "head = prev"], answer: 1, why: "Without a saved reference, the rest of the list cannot be reached after the link changes." },
    { q: "For 1 → 2 → 3, what is prev after two rounds of the loop?", options: ["Node 1", "Node 2", "Node 3", "null"], answer: 1, why: "After round one prev is 1; after round two it is 2." },
    { q: "Find the error: while (curr) { curr.next = prev; prev = curr; curr = curr.next; }", options: ["prev = curr runs too early, so prev skips over a node", "curr.next was overwritten, so curr = curr.next goes backwards", "while (curr) stops before the last link has been turned", "Nothing: every link is turned and no node is ever lost"], answer: 1, why: "curr.next now equals the old prev, so the walk turns around and the list is lost." },
    { q: "prev is 2, curr is 3 and next is 4. What happens when curr.next = prev runs?", options: ["3 points to 4", "3 points to 2", "2 points to 3", "4 points to 3"], answer: 1, why: "curr (3) is made to point at prev (2)." },
    { q: "Extra space of the iterative reversal?", options: ["O(n)", "O(log n)", "O(1)", "O(n²)"], answer: 2, why: "Only a fixed number of references are used." },
  ],
};
