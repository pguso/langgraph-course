# Handling Multiple Inputs

Up until now our graph only dealt with one thing: a list of chat messages. In this lesson we go a step further - our state will hold **multiple fields**, and our node will do some real work on them.

---

## What you'll learn

### 1. Give your state more fields
Instead of just `messages`, your state will hold several pieces of data at once - like a name, a list of numbers, and a result. Think of it as upgrading from a sticky note to a form.

### 2. Use Zod for type-safe state schemas
You'll learn how to define state fields using Zod schemas, which gives you both runtime validation and TypeScript type safety.

### 3. Write a node that does something useful
You'll write a node that reads values from state, performs a calculation on them (like summing a list of numbers), and writes the result back into state.

### 4. Pass structured data in, get structured data out
You'll learn how to invoke the graph with multiple input fields and read specific values from the output.

---

> **The big idea:** State isn't just for messages. Any data your app needs to pass between steps - numbers, lists, strings, flags - can live in state.

## Defining a multi-field state

In the previous lesson, we used `MessagesValue` - a built-in helper for chat messages. Now we'll define our own state schema using Zod, which lets us specify exactly what fields we need and their types.

```ts
import { StateSchema } from "@langchain/langgraph";
import * as z from "zod";

const AgentState = new StateSchema({
    values: z.array(z.number()),
    name: z.string(),
    result: z.string(),
});
```

Here we're saying our state has three fields:
- `values`: an array of numbers
- `name`: a string
- `result`: a string (where we'll store our computed output)

---

## Type-safe state access

When you use Zod with `StateSchema`, you get TypeScript types automatically. You can extract the state type for better type safety in your nodes:

```ts
// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;
```

This gives you autocomplete and type checking when working with state in your nodes.

---

## A node that processes multiple inputs

Now let's write a node that actually does something with these multiple fields:

```ts
import { GraphNode } from "@langchain/langgraph";

const processValues: GraphNode<typeof AgentState> = (state: State) => {
    state.result = `Hi there ${state.name}! Your sum is = ${state.values.reduce((sum, n) => sum + n, 0)}`;
    return state;
};
```

This node:
1. Reads `state.name` and `state.values`
2. Calculates the sum of all numbers in `values`
3. Writes a formatted message to `state.result`
4. Returns the updated state

Notice that we're **mutating** the state object directly and returning it. This is valid in LangGraph - you can either return a partial update or modify and return the full state.

## Complete example

[multiple-inputs.ts](../examples/multiple-inputs.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- multiple-inputs
```

This will execute the `multiple-inputs.ts` script and display the output.

---

## Invoking with multiple inputs

When you invoke the graph, you pass in all the fields your state needs:

```ts
const output = await graph.invoke({
    values: [1, 2, 3],
    name: "Patric",
});

console.log(output);
// {
//   values: [1, 2, 3],
//   name: "Patric",
//   result: "Hi there Patric! Your sum is = 6"
// }
```

The graph receives the initial state, runs through `process_values`, and returns the complete state with the computed `result` field.

---

## Key takeaways

1. **State can hold any data structure** - not just messages. Use Zod schemas to define the shape.

2. **Nodes can read and write multiple fields** - they have full access to the state object.

3. **You can mutate state directly** - either return a partial update or modify and return the full state object.

4. **Type safety comes from Zod** - `StateSchema` with Zod gives you both runtime validation and TypeScript types.

---

> **Next step:** Try modifying the node to do different calculations, or add more fields to the state. The pattern is the same - define your schema, write nodes that read and write to it, and invoke with the initial values.

---

**Next lesson:** [Lesson 3: Sequential Graph](./3-sequential-graph.md)