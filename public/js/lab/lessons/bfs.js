import { whole } from "../format.js";

// Neighbours are taken in increasing order, in every language below.
export function neighbours(count, edges) {
  const lists = Array.from({ length: count }, () => new Set());
  for (const [a, b] of edges) {
    lists[a].add(b);
    lists[b].add(a);
  }
  return lists.map((set) => [...set].sort((a, b) => a - b));
}

function run({ count, edges, source }) {
  const graph = neighbours(count, edges);
  const distance = Array(count).fill(-1);
  const queue = [source];
  const order = [];
  const done = new Set();
  const steps = [];
  distance[source] = 0;

  const add = (at, note, current = null, active = null) => {
    const marks = {};
    for (const node of queue) marks[node] = "waiting";
    for (const node of done) marks[node] = "done";
    if (current !== null) marks[current] = "current";
    steps.push({
      at,
      note,
      vars: { node: current ?? "-", "queue length": queue.length, distances: distance.map((d) => (d < 0 ? "?" : d)).join(" ") },
      view: [
        { kind: "graph", count, edges, marks, active },
        { kind: "chips", label: "Queue (front on the left)", items: [...queue], active: 0 },
        { kind: "chips", label: "Visit order", items: [...order] },
      ],
    });
  };

  add("start", `Put the start node ${source} in the queue with distance 0.`);
  while (queue.length) {
    const node = queue.shift();
    order.push(node);
    add("take", `Take ${node} from the front of the queue and visit it.`, node);
    for (const other of graph[node]) {
      if (distance[other] >= 0) {
        add("seen", `Neighbour ${other} was already discovered. Skip it.`, node, [node, other]);
        continue;
      }
      distance[other] = distance[node] + 1;
      queue.push(other);
      add("discover", `New neighbour ${other}: its distance is ${distance[other]}. Add it to the back of the queue.`, node, [node, other]);
    }
    done.add(node);
  }
  const unreached = distance.filter((d) => d < 0).length;
  add("end", `The queue is empty. Visit order: ${order.join(", ")}.${unreached ? ` ${unreached} node(s) cannot be reached from ${source}.` : ""}`);
  return steps;
}

function expected({ count, edges, source }) {
  const graph = neighbours(count, edges);
  const order = [source];
  const seen = new Set(order);
  for (let i = 0; i < order.length; i++) {
    for (const other of graph[order[i]]) {
      if (!seen.has(other)) {
        seen.add(other);
        order.push(other);
      }
    }
  }
  return order.join(" ");
}

const pairs = (edges, open, close) => edges.map(([a, b]) => `${open}${a}, ${b}${close}`).join(", ");

export default {
  id: "bfs",
  title: "Breadth-First Search",
  module: "graphs",
  summary: "Explore a graph in rings around the start, using a queue.",
  intro: {
    what: "A graph traversal that visits the start, then all nodes one step away, then two steps away, and so on.",
    why: "On graphs without weights it finds the fewest-edges path to every node.",
    solves: "Reachability, shortest paths by number of edges, and level-by-level processing.",
    use: ["Fewest moves or steps", "Spreading processes (grids, infections)", "Level order of a tree"],
    avoid: ["Weighted graphs: use Dijkstra", "Very wide graphs where memory is tight: depth-first search keeps less"],
  },
  concept: {
    idea: "A queue serves nodes in the order they were found, so nearer nodes are always handled before farther ones.",
    how: [
      "Mark the start as discovered and queue it.",
      "Take the front node.",
      "For each neighbour not yet discovered: mark it, record distance + 1, queue it.",
      "Repeat until the queue is empty.",
    ],
    observations: [
      "A node is marked when it is queued, not when it is taken out. Otherwise it can be queued twice.",
      "The queue only ever holds nodes from two neighbouring distances.",
      "Nodes never discovered are in a different connected part.",
    ],
    prerequisites: ["Graphs and adjacency lists", "Queues"],
    realWorld: ["Friend suggestions by degrees of separation", "Route planning with equal step costs", "Web crawlers"],
  },
  input: {
    fields: [
      { name: "count", label: "Number of nodes (2 to 9)", value: "6" },
      { name: "edges", label: "Edges as a-b pairs", value: "0-1, 0-2, 1-3, 2-3, 2-4, 3-5, 4-5" },
      { name: "source", label: "Start node", value: "0" },
    ],
    parse(raw) {
      const count = whole(raw.count, { low: 2, high: 9, name: "The number of nodes" });
      const parts = String(raw.edges).split(/[,\s]+/).filter(Boolean);
      if (!parts.length) throw new Error("Enter at least one edge, such as 0-1.");
      if (parts.length > 20) throw new Error("Use at most 20 edges.");
      const edges = parts.map((part) => {
        const match = /^(\d+)-(\d+)$/.exec(part);
        if (!match) throw new Error(`Write edges like 0-1; "${part}" is not one.`);
        const [a, b] = [Number(match[1]), Number(match[2])];
        if (a >= count || b >= count) throw new Error(`Edge ${part} uses a node outside 0 to ${count - 1}.`);
        if (a === b) throw new Error(`Edge ${part} joins a node to itself.`);
        return [a, b];
      });
      return { count, edges, source: whole(raw.source, { low: 0, high: count - 1, name: "The start node" }) };
    },
  },
  run,
  output: expected,
  code: {
    cpp: ({ count, edges, source }) => `#include <iostream>
#include <queue>
#include <set>
#include <vector>
using namespace std;

vector<int> bfs(const vector<set<int>>& graph, int source) {
    vector<int> order, distance(graph.size(), -1);
    queue<int> waiting;
    distance[source] = 0;                           //@start
    waiting.push(source);                           //@start
    while (!waiting.empty()) {
        int node = waiting.front();                 //@take
        waiting.pop();                              //@take
        order.push_back(node);                      //@take
        for (int other : graph[node]) {             // a set iterates in increasing order
            if (distance[other] >= 0) continue;     //@seen
            distance[other] = distance[node] + 1;   //@discover
            waiting.push(other);                    //@discover
        }
    }
    return order;                                   //@end
}

int main() {
    vector<set<int>> graph(${count});
    vector<pair<int, int>> edges = {${pairs(edges, "{", "}")}};
    for (auto& edge : edges) {
        graph[edge.first].insert(edge.second);
        graph[edge.second].insert(edge.first);
    }
    vector<int> order = bfs(graph, ${source});
    for (size_t i = 0; i < order.size(); i++) cout << (i ? " " : "") << order[i];
    cout << endl;
}
`,
    java: ({ count, edges, source }) => `import java.util.*;

public class Main {
    static List<Integer> bfs(List<TreeSet<Integer>> graph, int source) {
        List<Integer> order = new ArrayList<>();
        int[] distance = new int[graph.size()];
        Arrays.fill(distance, -1);
        Deque<Integer> waiting = new ArrayDeque<>();
        distance[source] = 0;                           //@start
        waiting.add(source);                            //@start
        while (!waiting.isEmpty()) {
            int node = waiting.remove();                //@take
            order.add(node);                            //@take
            for (int other : graph.get(node)) {         // a TreeSet iterates in increasing order
                if (distance[other] >= 0) continue;     //@seen
                distance[other] = distance[node] + 1;   //@discover
                waiting.add(other);                     //@discover
            }
        }
        return order;                                   //@end
    }

    public static void main(String[] args) {
        List<TreeSet<Integer>> graph = new ArrayList<>();
        for (int i = 0; i < ${count}; i++) graph.add(new TreeSet<>());
        int[][] edges = {${pairs(edges, "{", "}")}};
        for (int[] edge : edges) {
            graph.get(edge[0]).add(edge[1]);
            graph.get(edge[1]).add(edge[0]);
        }
        StringBuilder out = new StringBuilder();
        for (int node : bfs(graph, ${source})) out.append(out.length() > 0 ? " " : "").append(node);
        System.out.println(out);
    }
}
`,
    python: ({ count, edges, source }) => `from collections import deque

def bfs(graph, source):
    order = []
    distance = [-1] * len(graph)
    distance[source] = 0                    #@start
    waiting = deque([source])               #@start
    while waiting:
        node = waiting.popleft()            #@take
        order.append(node)                  #@take
        for other in sorted(graph[node]):
            if distance[other] >= 0:
                continue                    #@seen
            distance[other] = distance[node] + 1   #@discover
            waiting.append(other)                  #@discover
    return order                            #@end

graph = [set() for _ in range(${count})]
for a, b in [${pairs(edges, "(", ")")}]:
    graph[a].add(b)
    graph[b].add(a)

print(*bfs(graph, ${source}))
`,
    javascript: ({ count, edges, source }) => `function bfs(graph, source) {
  const order = [];
  const distance = Array(graph.length).fill(-1);
  distance[source] = 0;                         //@start
  const waiting = [source];                     //@start
  let front = 0;                                // moving an index is O(1); shift() is not
  while (front < waiting.length) {
    const node = waiting[front++];              //@take
    order.push(node);                           //@take
    for (const other of [...graph[node]].sort((a, b) => a - b)) {
      if (distance[other] >= 0) continue;       //@seen
      distance[other] = distance[node] + 1;     //@discover
      waiting.push(other);                      //@discover
    }
  }
  return order;                                 //@end
}

const graph = Array.from({ length: ${count} }, () => new Set());
for (const [a, b] of [${pairs(edges, "[", "]")}]) {
  graph[a].add(b);
  graph[b].add(a);
}

console.log(bfs(graph, ${source}).join(" "));
`,
  },
  explain: [
    ["distance doubles as visited", "-1 means not discovered, so no separate array is needed."],
    ["Mark when queuing", "Marking only when taken out lets the same node enter the queue many times."],
    ["A real queue", "Removing from the front of a plain array can cost O(n); deque or an index keeps it O(1)."],
  ],
  complexity: {
    time: [
      ["Best", "O(V + E)", "For the reachable part: every node is taken once and every edge looked at from both ends."],
      ["Average", "O(V + E)", "The same."],
      ["Worst", "O(V + E)", "The listings also sort neighbours so every language visits in the same order, which adds a logarithmic factor."],
    ],
    space: ["O(V)", "The queue and the distance array each hold at most one entry per node."],
  },
  examples: [
    { level: "Basic", title: "A path", values: { count: "4", edges: "0-1, 1-2, 2-3", source: "0" }, note: "Visited in line order." },
    { level: "Intermediate", title: "A star from a leaf", values: { count: "5", edges: "0-1, 0-2, 0-3, 0-4", source: "3" }, note: "All other leaves are two steps away." },
    { level: "Interview", title: "Disconnected graph", values: { count: "6", edges: "0-1, 1-2, 3-4", source: "0" }, note: "Some nodes keep distance \"?\"." },
  ],
  edgeCases: ["A node with no edges", "Disconnected parts", "Cycles", "The same edge listed twice"],
  practice: ["number-of-islands", "rotting-oranges", "binary-tree-level-order-traversal", "word-ladder", "shortest-path-in-binary-matrix"],
  mistakes: [
    "Marking a node visited only when it leaves the queue, so it is queued repeatedly.",
    "Using a stack by accident (pop from the end), which gives a depth-first order.",
    "Using BFS for shortest paths when edges have different weights.",
    "Assuming one BFS reaches every node of a disconnected graph.",
    "Adding only one direction of an undirected edge.",
  ],
  quiz: [
    { q: "Which structure drives breadth-first search?", options: ["Stack", "Queue", "Priority queue", "Set only"], answer: 1, why: "First in, first out keeps nodes in order of distance." },
    { q: "Edges 0-1, 0-2, 1-3. Starting at 0, neighbours in increasing order, what is the visit order?", options: ["0 1 3 2", "0 1 2 3", "0 2 1 3", "0 3 1 2"], answer: 1, why: "1 and 2 are one step away; 3 is two steps away." },
    { q: "Find the error: nodes are marked visited when removed from the queue, not when added.", options: ["Nothing changes, since marking only happens later", "A node can be added to the queue several times", "Some reachable nodes are never put in the queue", "Nodes come out in depth-first order instead"], answer: 1, why: "Until it is marked, every neighbour that sees it adds it again." },
    { q: "The queue is [2, 3] and node 2 is taken; its only undiscovered neighbour is 4. What is the queue after?", options: ["[4, 3]", "[3, 4]", "[3]", "[2, 3, 4]"], answer: 1, why: "2 leaves the front and 4 joins the back." },
    { q: "Time complexity with an adjacency list?", options: ["O(V)", "O(E)", "O(V + E)", "O(V × E)"], answer: 2, why: "Each node is processed once and each edge is examined a constant number of times." },
  ],
};
