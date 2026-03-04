# Looping Graph

So far every graph you've built has moved in one direction - start, run some nodes, finish. In this lesson the graph will **loop**, sending data back to an earlier node and running it again until a condition is met.

---

## What you'll learn

### 1. Route data backwards through the graph
Instead of always moving forward to `END`, your conditional edge will sometimes point back to a previous node - creating a cycle that keeps running until the state reaches a certain value.

### 2. Use a single conditional edge to control the loop
One conditional edge will make the decision on every pass: should the graph loop again, or is it done? This is the standard pattern for looping in LangGraph.

### 3. Track loop iterations
You'll learn how to use a counter or other state fields to track how many times the loop has run and when to exit.

### 4. Build up data over multiple iterations
See how state can accumulate data across multiple loop iterations, like building up a list one item at a time.

---

## The main goal

Write your first **looping graph** - where a node can run more than once, and the graph only exits when the state says it's ready to stop.

---

> **Tip:** Without a proper exit condition your graph will loop forever. Always make sure your conditional edge has a clear path to `END`, and that the state will eventually reach it.

## Defining state for looping

Let's create a state that includes a counter to track iterations and a field that will accumulate data:

```ts
import { StateSchema } from "@langchain/langgraph";
import * as z from "zod";

const AgentState = new StateSchema({
    name: z.string(),
    numbers: z.array(z.number()),
    counter: z.number()
});
```

We have:
- `name`: input data
- `numbers`: an array that will grow with each loop iteration
- `counter`: a number that tracks how many times we've looped

---

## Creating the initial node

First, we need a node that initializes the state:

```ts
import { GraphNode } from "@langchain/langgraph";

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const greetingNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    name: `Hi there ${state.name}!`,
    counter: 0,
    numbers: []
});
```

This node:
1. Formats a greeting from the input name
2. Initializes the counter to 0
3. Initializes the numbers array to empty

---

## Creating the looping node

Now we create a node that will run multiple times:

```ts
const randomNumbers: GraphNode<typeof AgentState> = (state: State): Update => ({
    numbers: [...state.numbers, Math.floor(Math.random() * 100)],
    counter: state.counter + 1,
});
```

This node:
1. Adds a new random number to the existing `numbers` array
2. Increments the `counter` by 1

Each time this node runs, it builds on the previous state - the array grows and the counter increases.

---

## Writing the loop control router

The conditional edge router decides whether to loop again or exit:

```ts
import { ConditionalEdgeRouter } from "@langchain/langgraph";

const conditionalEdge: ConditionalEdgeRouter<typeof AgentState> = (state) => {
    if (state.counter < 5) {
        return "random";
    } else {
        return "exit";
    }
};
```

This router:
1. Checks if `counter < 5`
2. Returns `"random"` to loop back to the random numbers node
3. Returns `"exit"` to end the graph when the counter reaches 5

---

## Building the looping graph

Now we connect everything, with the conditional edge creating the loop:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("greeting", greetingNode)
    .addNode("random_numbers", randomNumbers)
    .addEdge(START, "greeting")
    .addEdge("greeting", "random_numbers")
    .addConditionalEdges(
        "random_numbers",
        conditionalEdge,
        {
            "random": "random_numbers",
            "exit": END,
        }
    )
    .compile();
```

The flow looks like this:
```
START → greeting → random_numbers → [conditionalEdge]
                                    ↓ (if counter < 5)
                              random_numbers (loop back)
                                    ↓ (if counter >= 5)
                                   END
```

Key points:
- `addEdge("greeting", "random_numbers")` - first time through
- `addConditionalEdges("random_numbers", ...)` - after random_numbers, decide what's next
- The routing map has `"random": "random_numbers"` - this creates the loop by pointing back to the same node
- When `counter >= 5`, it routes to `END`

---

## Complete example

[looping-graph.ts](../examples/looping-graph.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- looping-graph
```

This will execute the `looping-graph.ts` script and display the output.

---

## Running the looping graph

When you invoke the graph, it will loop until the condition is met:

```ts
const output = await graph.invoke({
    name: "Patric",
});

console.log(output);
// {
//   name: "Hi there Patric!",
//   numbers: [42, 17, 89, 3, 56],  // 5 random numbers
//   counter: 5
// }
```

Here's what happens step by step:

1. **START → greeting**: Initializes state with counter=0, numbers=[]
2. **greeting → random_numbers**: Adds first random number, counter=1
3. **random_numbers → [conditional]**: counter (1) < 5, so loop back
4. **random_numbers** (2nd time): Adds second number, counter=2
5. **random_numbers → [conditional]**: counter (2) < 5, so loop back
6. ... continues until counter=5
7. **random_numbers → [conditional]**: counter (5) >= 5, so exit to END

The `random_numbers` node runs 5 times total, each time adding to the array and incrementing the counter.

---

## How looping works

### 1. The loop condition
The router function checks state to decide whether to continue:

```ts
if (state.counter < 5) {
    return "random";  // Loop again
} else {
    return "exit";    // Stop
}
```

### 2. Routing back to the same node
The routing map can point back to the node that just ran:

```ts
{
    "random": "random_numbers",  // Loop back to the same node
    "exit": END                   // Exit the graph
}
```

This is what creates the cycle - the conditional edge routes back to `random_numbers`, which runs again.

### 3. State accumulates across iterations
Each iteration sees the state from the previous iteration:

```ts
// First iteration: numbers = [], counter = 0
// After: numbers = [42], counter = 1

// Second iteration: numbers = [42], counter = 1
// After: numbers = [42, 17], counter = 2
```

The state persists and builds up across loop iterations.

---

## Common loop patterns

### Pattern 1: Counter-based loop
```ts
const router = (state) => {
    return state.counter < maxIterations ? "loop" : "exit";
};
```

### Pattern 2: Collection size-based loop
```ts
const router = (state) => {
    return state.items.length < targetSize ? "add_item" : "exit";
};
```

### Pattern 3: Condition-based loop
```ts
const router = (state) => {
    return state.isComplete ? "exit" : "process";
};
```

---

## Important considerations

### 1. Always have an exit condition
Your router must eventually return a value that routes to `END`, otherwise the graph will loop forever:

```ts
// BAD - no exit path
const router = (state) => {
    return "loop_forever";  // This will never stop!
};

// GOOD - has exit condition
const router = (state) => {
    return state.done ? "exit" : "loop";
};
```

### 2. Make sure the condition will eventually be true
The state must change in a way that will eventually satisfy the exit condition:

```ts
// GOOD - counter increments, will eventually reach limit
const node = (state) => ({
    counter: state.counter + 1
});

// BAD - counter never changes, loop never ends
const node = (state) => ({
    // counter stays the same!
});
```

### 3. Test with different inputs
Make sure your loop works with edge cases - what if the initial state already satisfies the exit condition?

---

## Key takeaways

1. **Loops use conditional edges** - route back to a previous node to create a cycle
2. **Track iterations with state** - use counters or other fields to know when to exit
3. **State accumulates across iterations** - each loop sees the updated state from the previous iteration
4. **Always have an exit path** - your router must eventually route to `END`
5. **The exit condition must be reachable** - state must change in a way that will eventually satisfy it

---

> **Next step:** Try modifying the loop condition to exit after a different number of iterations, or change what data gets accumulated. You can also have multiple nodes in the loop, not just one. The pattern is always: node to conditional edge to route back or exit.

---

**Next lesson:** [Lesson 6: Simple Bot](./6-simple-bot.md)