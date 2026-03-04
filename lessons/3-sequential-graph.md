# Sequential Graph

In the last lesson you built a graph with a single node. Now you'll chain multiple nodes together - each one receives the state, makes a change, and passes it along to the next.

---

## What you'll learn

### 1. Build multiple nodes
Write several node functions, where each one is responsible for updating a different part of the state.

### 2. Chain nodes together
Connect your nodes in a fixed order so the graph runs them one after another - like an assembly line.

### 3. Watch state change step by step
Run the graph and observe how the state looks different after each node has processed it.

### 4. Build on previous node outputs
Learn how nodes can read and extend data that was written by previous nodes in the sequence.

---

## The main goal

Get comfortable working with **more than one node** - because real graphs are rarely just a single step.

---

> **Tip:** Think of each node as a single job. One node might add data, the next might transform it, and the next might format it. Keeping each node focused on one thing makes your graph easier to read and debug.

## Defining state for sequential processing

Let's start with a state that will be built up step by step:

```ts
import { StateSchema } from "@langchain/langgraph";
import * as z from "zod";

const AgentState = new StateSchema({
    name: z.string(),
    age: z.string(),
    final: z.string(),
});
```

We have three fields:
- `name` and `age`: input data we'll receive
- `final`: a string that will be constructed progressively by our nodes

---

## Writing sequential nodes

Each node in a sequential graph receives the current state and can read what previous nodes wrote. Here's how we build up the `final` message step by step:

```ts
import { GraphNode } from "@langchain/langgraph";

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

// First node: creates the initial greeting
const firstNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    final: `Hi ${state.name}!`,
});

// Second node: appends to what the first node created
const secondNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    final: `${state.final} You are ${state.age} years old!`,
});
```

Notice how:
1. **`firstNode`** reads `state.name` and creates the initial greeting
2. **`secondNode`** reads `state.final` (which was set by `firstNode`) and appends to it

This is the key pattern: later nodes can read and build upon what earlier nodes wrote.

---

## Chaining nodes with edges

To make nodes run in sequence, you connect them with edges:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("first_node", firstNode)
    .addNode("second_node", secondNode)
    .addEdge(START, "first_node")
    .addEdge("first_node", "second_node")
    .addEdge("second_node", END)
    .compile();
```

The flow is:
```
START → first_node → second_node → END
```

Each edge says "after this node finishes, go to the next one." The graph will run `first_node`, then `second_node`, then stop.

---

## Complete example

[sequential-graph.ts](../examples/sequential-graph.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- sequential-graph
```

This will execute the `sequential-graph.ts` script and display the output.

---

## Running the sequential graph

When you invoke the graph, it runs each node in order:

```ts
const output = await graph.invoke({
    name: "Patric",
    age: "41",
});

console.log(output.final);
// "Hi Patric! You are 41 years old!"
```

Here's what happens step by step:

1. **Initial state**: `{ name: "Patric", age: "41", final: "" }`
2. **After first_node**: `{ name: "Patric", age: "41", final: "Hi Patric!" }`
3. **After second_node**: `{ name: "Patric", age: "41", final: "Hi Patric! You are 41 years old!" }`

Each node receives the complete state (including updates from previous nodes) and can read any field it needs.

---

## Key patterns

### 1. Partial updates
Notice that both nodes return only the fields they're updating:

```ts
// Returns only what's changing
return { final: `Hi ${state.name}!` };
```

This is a **partial update** - you only need to return the fields you're modifying. LangGraph merges it with the existing state.

### 2. Building on previous work
Later nodes can read what earlier nodes wrote:

```ts
// secondNode reads state.final (set by firstNode)
final: `${state.final} You are ${state.age} years old!`
```

### 3. Explicit return types
Using `Update` as the return type makes it clear you're returning a partial update:

```ts
const firstNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    final: `Hi ${state.name}!`,
});
```

---

## Adding more nodes

You can chain as many nodes as you need:

```ts
const thirdNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    final: `${state.final} Have a great day!`,
});

const graph = new StateGraph(AgentState)
    .addNode("first_node", firstNode)
    .addNode("second_node", secondNode)
    .addNode("third_node", thirdNode)
    .addEdge(START, "first_node")
    .addEdge("first_node", "second_node")
    .addEdge("second_node", "third_node")
    .addEdge("third_node", END)
    .compile();
```

The pattern scales: just add more nodes and connect them with edges.

---

## Key takeaways

1. **Nodes run in sequence** - the order of edges determines execution order
2. **Each node sees the full state** - including updates from previous nodes
3. **Partial updates are fine** - return only what you're changing
4. **Later nodes can read earlier outputs** - this is how you build up complex results
5. **Explicit edges define the flow** - `START → node1 → node2 → END`

---

> **Next step:** Try adding a third node that does something else with the state. Or experiment with nodes that read multiple fields from previous nodes. The pattern is always the same: define nodes, connect them with edges, and let LangGraph handle the execution order.

---

**Next lesson:** [Lesson 4: Conditional Graph](./4-conditional-graph.md)