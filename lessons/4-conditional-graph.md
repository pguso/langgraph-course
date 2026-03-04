# Conditional Graph

So far your graphs have always followed a fixed path. In this lesson the graph will make a **decision** - choosing which node to run next based on the current state.

---

## What you'll learn

### 1. Route data to different nodes
Instead of always going to the same next node, you'll write logic that picks a different path depending on the state - like an if/else statement built into the graph.

### 2. Use a conditional edge router
You'll create a function that looks at the state and returns which node should run next. This is the standard pattern for decision-making in LangGraph.

### 3. Handle different operations
You'll build two separate nodes, one for addition, one for subtraction, and let the router decide which one runs.

### 4. Multiple paths to the same end
You'll see how different branches can converge back to the same endpoint.

---

## The main goal

Learn how to use **`addConditionalEdges()`** - the LangGraph method that lets you branch the flow of your graph based on logic instead of always following a fixed route.

---

> **Tip:** A conditional edge router is just a function that returns the name of the next node as a string. If the state has `x`, go here. Otherwise, go there. That's all it is.

## Defining state for conditional routing

Let's create a state that includes the data we need and a field that will determine which path to take:

```ts
import { StateSchema } from "@langchain/langgraph";
import * as z from "zod";

const AgentState = new StateSchema({
    number1: z.int(),
    number2: z.int(),
    operation: z.string(),
    finalNumber: z.int(),
});
```

We have:
- `number1` and `number2`: the operands for our calculation
- `operation`: a string (like `"+"` or `"-"`) that will determine which node runs
- `finalNumber`: where we'll store the result

---

## Creating operation nodes

We'll create two separate nodes, each handling a different operation:

```ts
import { GraphNode } from "@langchain/langgraph";

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const adder: GraphNode<typeof AgentState> = (state: State): Update => ({
    finalNumber: state.number1 + state.number2,
});

const subtractor: GraphNode<typeof AgentState> = (state: State): Update => ({
    finalNumber: state.number1 - state.number2,
});
```

Each node reads the two numbers and performs its specific operation, writing the result to `finalNumber`.

---

## Writing a conditional edge router

The router is a function that examines the state and returns which node should run next:

```ts
import { ConditionalEdgeRouter } from "@langchain/langgraph";

const conditionalEdge: ConditionalEdgeRouter<typeof AgentState> = (state) => {
    if (state.operation === "+") {
        return "addition";
    } else {
        return "subtraction";
    }
};
```

This function:
1. Checks the `operation` field in the state
2. Returns `"addition"` if it's `"+"`, otherwise returns `"subtraction"`
3. The returned string must match a key in the routing map (we'll see this next)

---

## Building the conditional graph

Now we connect everything using `addConditionalEdges()`:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("add_node", adder)
    .addNode("subtract_node", subtractor)
    .addConditionalEdges(START, conditionalEdge, {
        "addition": "add_node",
        "subtraction": "subtract_node",
    })
    .addEdge("add_node", END)
    .addEdge("subtract_node", END)
    .compile();
```

The flow looks like this:
```
START → [conditionalEdge] → add_node → END
                          → subtract_node → END
```

Key points:
- `addConditionalEdges(START, conditionalEdge, {...})` means "from START, use conditionalEdge to decide where to go"
- The third argument is a **routing map** - it maps the strings returned by the router to actual node names
- Both operation nodes eventually connect to `END`

---

## Running the conditional graph

When you invoke the graph, the `operation` field determines which path is taken:

```ts
const output = await graph.invoke({
    number1: 1,
    number2: 2,
    operation: "+"
});

console.log(output.finalNumber);
// 3
```

If you pass `operation: "-"`, it will run the subtractor instead:

```ts
const output = await graph.invoke({
    number1: 5,
    number2: 2,
    operation: "-"
});

console.log(output.finalNumber);
// 3
```

The same graph, different paths, different results.

---

## Complete example

[conditional-graph.ts](../examples/conditional-graph.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- conditional-graph
```

This will execute the `conditional-graph.ts` script and display the output.

---

## How conditional edges work

### 1. The router function
The router receives the current state and returns a string:

```ts
const conditionalEdge: ConditionalEdgeRouter<typeof AgentState> = (state) => {
    // Your logic here
    return "some_node_name";
};
```

### 2. The routing map
The routing map connects router return values to actual nodes:

```ts
{
    "addition": "add_node",      // If router returns "addition", go to "add_node"
    "subtraction": "subtract_node" // If router returns "subtraction", go to "subtract_node"
}
```

The router must return a key that exists in this map, otherwise the graph will error.

### 3. Multiple paths from one point
You can have multiple conditional edges in your graph:

```ts
.addConditionalEdges(START, conditionalEdge, {...})
.addConditionalEdges("some_node", anotherRouter, {...})
```

Each conditional edge is independent and can route to different nodes.

---

## Common patterns

### Pattern 1: Simple if/else
```ts
const router = (state) => {
    if (state.someField === "value1") {
        return "node1";
    } else {
        return "node2";
    }
};
```

### Pattern 2: Switch-like routing
```ts
const router = (state) => {
    switch (state.operation) {
        case "+": return "add";
        case "-": return "subtract";
        case "*": return "multiply";
        default: return "error";
    }
};
```

### Pattern 3: Boolean-based routing
```ts
const router = (state) => {
    return state.isValid ? "process" : "reject";
};
```

---

## Key takeaways

1. **Conditional edges enable branching** - the graph can take different paths based on state
2. **Router returns a string** - that string must match a key in the routing map
3. **Routing map connects strings to nodes** - it's the bridge between router logic and actual nodes
4. **Multiple paths can converge** - different branches can all lead to the same endpoint
5. **Router sees full state** - it has access to all state fields when making decisions

---

> **Next step:** Try adding more operations (multiplication, division) or more complex routing logic. You can also have conditional edges in the middle of your graph, not just from START. The pattern is always: router function to routing map to nodes.

---

**Next lesson:** [Lesson 5: Looping Graph](./5-looping-graph.md)