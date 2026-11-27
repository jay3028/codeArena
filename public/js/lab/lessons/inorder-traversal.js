// The tree is written level by level, with "null" for a missing child.
export function buildTree(items) {
  const values = [];
  const left = [];
  const right = [];
  const add = (value) => {
    values.push(value);
    left.push(null);
    right.push(null);
    return values.length - 1;
  };
  if (!items.length || items[0] === null) return { values, left, right, root: null };
  const root = add(items[0]);
  const queue = [root];
  let i = 1;
  while (queue.length && i < items.length) {
    const parent = queue.shift();
    for (const side of [left, right]) {
      if (i < items.length && items[i] !== null) {
        side[parent] = add(items[i]);
        queue.push(side[parent]);
      }
      i++;
    }
  }
  if (items.slice(i).some((item) => item !== null)) throw new Error("Some values have no parent in this tree.");
  return { values, left, right, root };
}

function run({ items }) {
  const { values, left, right, root } = buildTree(items);
  const steps = [];
  const calls = [];
  const output = [];
  const finished = new Set();

  const add = (at, note, current) => {
    const marks = {};
    for (const node of calls) marks[node] = "waiting";
    for (const node of finished) marks[node] = "done";
    if (current !== undefined && current !== null) marks[current] = "current";
    steps.push({
      at,
      note,
      vars: { node: current === undefined || current === null ? "null" : values[current], "call depth": calls.length, visited: output.length },
      view: [
        { kind: "tree", values, left, right, root, marks },
        { kind: "chips", label: "Call stack (newest on the right)", items: calls.map((n) => values[n]), active: calls.length - 1 },
        { kind: "chips", label: "Output", items: [...output] },
      ],
    });
  };

  add("start", "Visit order: the whole left subtree, then the node, then the whole right subtree.", root);
  const visit = (node, from) => {
    if (node === null) {
      add("base", `No ${from} child here. Return at once.`, null);
      return;
    }
    calls.push(node);
    add("left", `Call for ${values[node]}: first go to its left subtree.`, node);
    visit(left[node], "left");
    output.push(values[node]);
    finished.add(node);
    add("visit", `The left side of ${values[node]} is done, so record ${values[node]}.`, node);
    add("right", `Now go to the right subtree of ${values[node]}.`, node);
    visit(right[node], "right");
    calls.pop();
  };
  visit(root, "root");
  add("end", `Every node is recorded: ${output.join(", ")}.`);
  return steps;
}

// A second, separate way of listing in order, used as the expected answer.
function expected(items) {
  const { values, left, right, root } = buildTree(items);
  const out = [];
  const stack = [];
  let node = root;
  while (node !== null || stack.length) {
    while (node !== null) {
      stack.push(node);
      node = left[node];
    }
    node = stack.pop();
    out.push(values[node]);
    node = right[node];
  }
  return out.join(" ");
}

const cpp = (items) => items.map((v) => (v === null ? "NONE" : v)).join(", ");
const java = (items) => items.map((v) => (v === null ? "null" : v)).join(", ");
const python = (items) => items.map((v) => (v === null ? "None" : v)).join(", ");

export default {
  id: "inorder-traversal",
  title: "Inorder Traversal",
  module: "binary-trees",
  summary: "Visit left subtree, node, then right subtree; on a search tree this lists values in order.",
  intro: {
    what: "A depth-first way of visiting every node of a binary tree: left, node, right.",
    why: "Recursion on trees underlies most tree questions, and this is the clearest case.",
    solves: "Listing all nodes in a fixed order; for a binary search tree, in sorted order.",
    use: ["Reading a binary search tree in sorted order", "Finding the k-th smallest value", "Checking that a tree is a valid search tree"],
    avoid: ["Level-by-level questions: use breadth-first search", "Extremely deep trees with recursion, which can overflow the stack"],
  },
  concept: {
    idea: "A tree is a node with two smaller trees. Solve the left one, handle the node, solve the right one.",
    how: [
      "If the node is empty, return.",
      "Traverse the left subtree.",
      "Record the node.",
      "Traverse the right subtree.",
    ],
    observations: [
      "The call stack remembers the ancestors still waiting to be recorded.",
      "Preorder and postorder differ only in when the node is recorded.",
      "The deepest the stack gets equals the height of the tree.",
    ],
    prerequisites: ["Recursion", "Binary tree terms: root, child, leaf"],
    realWorld: ["Printing sorted keys from a search tree index", "Turning expression trees back into infix text"],
  },
  input: {
    fields: [{ name: "items", label: "Level order, with null for gaps (up to 15)", value: "4, 2, 6, 1, 3, 5, 7" }],
    parse(raw) {
      const parts = String(raw.items).split(/[\s,]+/).filter(Boolean);
      if (!parts.length) throw new Error("Enter at least a root value.");
      if (parts.length > 15) throw new Error("Use at most 15 entries.");
      const items = parts.map((part) => {
        if (part.toLowerCase() === "null") return null;
        const value = Number(part);
        if (!Number.isInteger(value) || Math.abs(value) > 999) throw new Error(`"${part}" is not a whole number from -999 to 999.`);
        return value;
      });
      if (items[0] === null) throw new Error("The root cannot be null.");
      buildTree(items);
      return { items };
    },
  },
  run,
  output: ({ items }) => expected(items),
  code: {
    cpp: ({ items }) => `#include <iostream>
#include <queue>
#include <vector>
#include <climits>
using namespace std;

const int NONE = INT_MIN;

struct Node {
    int value;
    Node* left = nullptr;
    Node* right = nullptr;
};

void inorder(Node* node, vector<int>& out) {
    if (node == nullptr) return;            //@base
    inorder(node->left, out);               //@left
    out.push_back(node->value);             //@visit
    inorder(node->right, out);              //@right
}

Node* build(const vector<int>& items) {
    Node* root = new Node{items[0]};
    queue<Node*> waiting;
    waiting.push(root);
    size_t i = 1;
    while (!waiting.empty() && i < items.size()) {
        Node* parent = waiting.front();
        waiting.pop();
        for (Node** child : {&parent->left, &parent->right}) {
            if (i < items.size() && items[i] != NONE) {
                *child = new Node{items[i]};
                waiting.push(*child);
            }
            i++;
        }
    }
    return root;
}

int main() {
    vector<int> out;
    inorder(build({${cpp(items)}}), out);                           //@start
    for (size_t i = 0; i < out.size(); i++) cout << (i ? " " : "") << out[i];
    cout << endl;                                                   //@end
}
`,
    java: ({ items }) => `import java.util.*;

public class Main {
    static class Node {
        int value;
        Node left, right;
        Node(int value) { this.value = value; }
    }

    static void inorder(Node node, List<Integer> out) {
        if (node == null) return;               //@base
        inorder(node.left, out);                //@left
        out.add(node.value);                    //@visit
        inorder(node.right, out);               //@right
    }

    static Node build(Integer[] items) {
        Node root = new Node(items[0]);
        Deque<Node> waiting = new ArrayDeque<>();
        waiting.add(root);
        int i = 1;
        while (!waiting.isEmpty() && i < items.length) {
            Node parent = waiting.remove();
            if (items[i] != null) waiting.add(parent.left = new Node(items[i]));
            i++;
            if (i < items.length && items[i] != null) waiting.add(parent.right = new Node(items[i]));
            i++;
        }
        return root;
    }

    public static void main(String[] args) {
        List<Integer> out = new ArrayList<>();
        inorder(build(new Integer[] {${java(items)}}), out);        //@start
        StringBuilder text = new StringBuilder();
        for (int value : out) text.append(text.length() > 0 ? " " : "").append(value);
        System.out.println(text);                                   //@end
    }
}
`,
    python: ({ items }) => `class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None

def inorder(node, out):
    if node is None:
        return                      #@base
    inorder(node.left, out)         #@left
    out.append(node.value)          #@visit
    inorder(node.right, out)        #@right

def build(items):
    root = Node(items[0])
    waiting, i = [root], 1
    while waiting and i < len(items):
        parent = waiting.pop(0)
        for side in ("left", "right"):
            if i < len(items) and items[i] is not None:
                child = Node(items[i])
                setattr(parent, side, child)
                waiting.append(child)
            i += 1
    return root

out = []
inorder(build([${python(items)}]), out)     #@start
print(*out)                                 #@end
`,
    javascript: ({ items }) => `function inorder(node, out) {
  if (node === null) return;        //@base
  inorder(node.left, out);          //@left
  out.push(node.value);             //@visit
  inorder(node.right, out);         //@right
}

function build(items) {
  const make = (value) => ({ value, left: null, right: null });
  const root = make(items[0]);
  const waiting = [root];
  let i = 1;
  while (waiting.length && i < items.length) {
    const parent = waiting.shift();
    for (const side of ["left", "right"]) {
      if (i < items.length && items[i] !== null) {
        parent[side] = make(items[i]);
        waiting.push(parent[side]);
      }
      i++;
    }
  }
  return root;
}

const out = [];
inorder(build([${java(items)}]), out);     //@start
console.log(out.join(" "));                 //@end
`,
  },
  explain: [
    ["The base case", "An empty child ends the recursion; without it the program follows a null reference."],
    ["Order of the three lines", "Moving the record line first gives preorder; moving it last gives postorder."],
    ["Passing out along", "One shared list avoids building and joining new lists at every node."],
  ],
  complexity: {
    time: [
      ["Best", "O(n)", "Every node must be visited."],
      ["Average", "O(n)", "A constant amount of work per node and per empty child."],
      ["Worst", "O(n)", "Shape changes memory use, not the number of visits."],
    ],
    space: ["O(h)", "The call stack holds one path: O(log n) for a balanced tree, O(n) for a chain (output not counted)."],
  },
  examples: [
    { level: "Basic", title: "Three nodes", values: { items: "2, 1, 3" }, note: "A search tree: the output is sorted." },
    { level: "Intermediate", title: "A one-sided chain", values: { items: "1, null, 2, null, 3" }, note: "Only right children." },
    { level: "Interview", title: "Not a search tree", values: { items: "5, 9, 1, 4, null, 8" }, note: "The order is still left, node, right, but not sorted." },
  ],
  edgeCases: ["Empty tree: no output", "A single node", "A chain of n nodes: recursion depth n", "Duplicate values"],
  practice: ["binary-tree-inorder-traversal", "validate-binary-search-tree", "kth-smallest-element-in-a-bst", "recover-binary-search-tree", "binary-search-tree-iterator"],
  mistakes: [
    "Leaving out the null check.",
    "Expecting sorted output from a tree that is not a binary search tree.",
    "Checking a search tree by comparing each node with its children only, instead of with its whole subtree.",
    "Saying the space is O(1): the call stack grows with the height.",
    "Creating a new result list inside each recursive call and losing the values.",
  ],
  quiz: [
    { q: "Inorder visits in which order?", options: ["Node, left, right", "Left, node, right", "Left, right, node", "Level by level"], answer: 1, why: "\"In\" means the node comes between its two subtrees." },
    { q: "Inorder output of a tree with root 2, left 1, right 3?", options: ["2 1 3", "1 2 3", "1 3 2", "3 2 1"], answer: 1, why: "Left (1), node (2), right (3)." },
    { q: "Find the error: inorder(node) { inorder(node.left); print(node.value); inorder(node.right); }", options: ["The calls are swapped, so the output comes out reversed", "There is no base case, so an empty child makes it fail", "print must come before both calls for an inorder walk", "Nothing: leaves have no children, so it stops there"], answer: 1, why: "Without returning on null, node.left fails when node is empty." },
    { q: "The left subtree of the root has just been fully traversed. What comes next?", options: ["The right subtree", "Record the root", "Record the leftmost leaf again", "Stop"], answer: 1, why: "The node sits between its left and right subtrees." },
    { q: "Extra space for a tree that is a single chain of n nodes?", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], answer: 2, why: "The height is n, so n calls are open at once." },
  ],
};
