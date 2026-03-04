# Hello World Graph

Your first LangGraph program, no experience needed. By the end of this lesson you'll have a working graph that you can read, run, and build on.

---

## What you'll learn

### 1. Understand AgentState
Learn what "state" means in LangGraph - the shared memory that all parts of your graph read and write to as it runs.

### 2. Write your first node functions
Nodes are the building blocks of a graph. You'll write simple TypeScript functions that receive state, do something with it, and return an update.

### 3. Wire up a basic graph
Connect your nodes together using LangGraph's graph API - like drawing a flowchart in code.

### 4. Compile and run it
Turn your graph definition into something executable, pass in some input, and see it run end-to-end for the first time.

### 5. See how data flows
Trace exactly how information moves through a single node - the foundation you'll need before adding more complex flows.

---

> **Heads up:** You don't need to know anything about AI agents or graphs to start. If you can write a TypeScript function, you're ready for this lesson.

## What is `StateGraph`?

`StateGraph` is the main building block in LangGraph. You use it to define a graph - a series of steps your AI application will run through, where each step can read and update a shared pool of data.

Think of it like this: instead of writing a long chain of function calls one after another, you define **nodes** (individual steps) and **edges** (the connections between them), then hand it all to `StateGraph` to manage.

---

## The core idea

When you create a `StateGraph`, you give it a **schema** - a description of the data your graph will carry around. Every node receives that data, can modify it, and passes the updated version forward.

```ts
import { StateSchema, MessagesValue, StateGraph } from "@langchain/langgraph";

const State = new StateSchema({
    messages: MessagesValue,
});

const graph = new StateGraph(State);
```

Here, `messages` is the piece of shared data every node can read and write to. `MessagesValue` is a built-in helper that handles message history automatically.

---

## How it fits together

| Concept | What it is |
|---|---|
| `StateGraph` | The graph itself - holds your nodes and edges |
| `StateSchema` | Defines the shape of the shared data |
| **Node** | A function that receives state and returns an update |
| **Edge** | A connection that says "after node A, go to node B" |

---

## A minimal example

```ts
import { StateSchema, MessagesValue, GraphNode, StateGraph, START, END } from "@langchain/langgraph";

const State = new StateSchema({
    messages: MessagesValue,
});

// A node is just a function - it receives the current state and returns an update.
// GraphNode<typeof State> tells TypeScript what shape the state will be.
const fakeAiReply: GraphNode<typeof State> = (state) => {
    return {
        messages: [{ role: "ai", content: "hello world" }],
    };
};

const graph = new StateGraph(State)
    .addNode("fake_ai_reply", fakeAiReply)
    .addEdge(START, "fake_ai_reply")
    .addEdge("fake_ai_reply", END)
    .compile();

const output = await graph.invoke({
    messages: [{ role: "user", content: "hi!" }],
});
```

The graph starts at `START`, runs `fakeAiReply` once, then reaches `END` and stops.

---

## Complete example

[hello-world.ts](../examples/hello-world.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- hello-world
```

This will execute the `hello-world.ts` script and display the output.

---

> **The key thing to remember:** `StateGraph` doesn't run your code in a straight line - it routes data through a network of nodes you define. That's what makes it powerful for multi-step AI workflows.

---

**Next lesson:** [Lesson 2: Handling Multiple Inputs](./2-handling-multiple-inputs.md)