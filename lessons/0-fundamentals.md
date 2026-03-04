# LangGraph Fundamentals

> **New to LangGraph or AI agents?** This lesson explains the core concepts, but if you prefer learning by doing, you can start with [Lesson 1: Hello World](./1-hello-world.md) and come back here when you want to understand the "why" behind the code.

---

## What is LangGraph, really?

Before diving into technical details, let's understand what LangGraph actually does and why it exists.

### The Problem LangGraph Solves

Imagine you want to build a chatbot that can:
- Remember the conversation history
- Call external APIs (like checking the weather)
- Make decisions based on what the user said
- Loop back and try again if something goes wrong

You *could* write this as a long chain of if/else statements and function calls, but it quickly becomes messy and hard to maintain. LangGraph gives you a better way.

### A Simple Analogy

Think of LangGraph like a **workflow diagram** or **flowchart**:

```
User asks question
    ↓
Check if we need to call an API
    ↓
[Decision: Yes or No?]
    ↓ Yes                    ↓ No
Call API              →  Generate answer
    ↓                        ↓
Generate answer      →  Return to user
    ↓
Return to user
```

In LangGraph:
- Each box is a **node** (a function that does something)
- The arrows are **edges** (connections between nodes)
- The data flowing through is **state** (shared memory)

### What Makes LangGraph Special?

1. **State Management** - All your nodes share the same "memory" (state) that persists as the graph runs
2. **Conditional Routing** - The graph can make decisions and take different paths
3. **Loops** - The graph can loop back and try again
4. **Human-in-the-Loop** - The graph can pause and wait for human input

### Real-World Example

A simple chatbot without LangGraph:
```ts
// This gets messy fast
async function chatbot(userMessage) {
    const history = await getHistory();
    const needsAPI = checkIfNeedsAPI(userMessage);
    
    if (needsAPI) {
        const data = await callAPI(userMessage);
        const response = await generateResponse(history, data);
        await saveHistory(userMessage, response);
        return response;
    } else {
        const response = await generateResponse(history);
        await saveHistory(userMessage, response);
        return response;
    }
}
```

The same thing with LangGraph:
```ts
// Clean, visual, maintainable
const graph = new StateGraph(State)
    .addNode("check_intent", checkIntent)
    .addNode("call_api", callAPI)
    .addNode("generate", generateResponse)
    .addConditionalEdges("check_intent", routeDecision)
    .addEdge("call_api", "generate")
    .addEdge("generate", END);
```

The LangGraph version is easier to understand, modify, and visualize.

---

## Core Concepts Overview

Now that you understand *why* LangGraph exists, let's learn *how* it works. These are the fundamental concepts:

1. **State** - The shared memory that flows through your graph
2. **StateSchema** - How you define the shape and rules for your state
3. **Nodes** - Functions that read and update state
4. **Edges** - Connections that define the flow between nodes
5. **MessagesValue** - A special helper for managing conversation history

Don't worry if these seem abstract right now - we'll explain each one with examples.

---

## What you'll learn in this lesson

### 1. Understand StateSchema and state management
Learn how `StateSchema` works, why it's different from plain objects, and how state flows through your graph.

### 2. Master MessagesValue internals
Understand how `MessagesValue` manages message history automatically - appending, merging, and maintaining conversation context.

### 3. Learn about state reducers and mergers
Discover how LangGraph combines updates from nodes, and how you can customize this behavior for different data types.

### 4. Understand graph compilation and execution
See what happens when you call `.compile()`, how the graph executes, and how nodes receive and update state.

### 5. Know when to use built-in helpers vs custom schemas
Learn when `MessagesValue` is the right choice versus defining your own Zod schemas.

---

> **Tip:** If you're feeling overwhelmed, consider reading [Lesson 1: Hello World](./1-hello-world.md) first to see these concepts in action, then come back here for the deeper explanation.

---

## Understanding State: The Shared Memory

In LangGraph, **state** is the shared data that all your nodes can read and write to. Think of it like a shared whiteboard that every function can see and modify.

### What is State?

State is just data - it could be:
- A conversation history (messages)
- A counter (how many steps we've taken)
- User information
- Results from API calls
- Anything your application needs to remember

### Why Not Just Use Plain Objects?

You might wonder: why use `StateSchema` at all? Why not just pass plain objects between nodes?

```ts
// This won't work - LangGraph needs a schema
const graph = new StateGraph({
    messages: []
});

// This works - StateSchema defines the structure
const State = new StateSchema({
    messages: MessagesValue,
});
const graph = new StateGraph(State);
```

### The reasons StateSchema exists

**1. Type safety and validation**
`StateSchema` uses Zod schemas under the hood to:
- Validate state at runtime (catch errors early)
- Provide TypeScript types automatically
- Ensure nodes can't accidentally corrupt state structure

**2. State reducers**
Each field in your schema can have a custom reducer that defines how updates are merged. This is crucial for different data types.

**3. Built-in helpers**
`MessagesValue` is a special helper that handles message merging automatically. Without `StateSchema`, you'd have to manage this yourself.

**4. Graph introspection**
The schema allows LangGraph to understand your state structure, enabling better debugging, visualization, and tooling.

---

## Understanding MessagesValue

When building chatbots or conversational AI, you need to keep track of the conversation history. `MessagesValue` is a built-in helper that makes this easy.

### What is MessagesValue?

`MessagesValue` is a special helper that manages arrays of chat messages. It's not just a type - it's a smart reducer that knows how to merge message updates automatically.

### Why Do We Need It?

Imagine you have a conversation:
1. User says "Hello"
2. AI responds "Hi there!"
3. User says "What's the weather?"

Without `MessagesValue`, you'd have to manually manage this array, making sure messages are added in the right order and not lost. `MessagesValue` does this automatically.

### How MessagesValue works

When you use `MessagesValue`, LangGraph automatically:

1. **Appends new messages** - New messages are added to the end of the array
2. **Preserves order** - Messages maintain chronological order
3. **Handles message types** - Works with `HumanMessage`, `AIMessage`, `ToolMessage`, `SystemMessage`
4. **Merges updates correctly** - Multiple nodes can add messages without conflicts

### Example: MessagesValue in action

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";
import { HumanMessage, AIMessage } from "@langchain/core/messages";

const State = new StateSchema({
    messages: MessagesValue,
});

// Initial state
const initialState = {
    messages: [new HumanMessage("Hello")]
};

// Node 1 adds a message
const node1Update = {
    messages: [new AIMessage("Hi there!")]
};

// Node 2 adds another message
const node2Update = {
    messages: [new HumanMessage("How are you?")]
};

// MessagesValue automatically merges them:
// Final state: [
//   HumanMessage("Hello"),        // from initial
//   AIMessage("Hi there!"),       // from node1
//   HumanMessage("How are you?")  // from node2
// ]
```

### What MessagesValue does internally

Under the hood, `MessagesValue` uses a reducer function that:

```ts
// Simplified version of what MessagesValue does
function messagesReducer(current: Message[], update: Message[]): Message[] {
    // Always appends - never replaces
    return [...current, ...update];
}
```

This means:
- **Appending is safe** - New messages are always added
- **No data loss** - Previous messages are preserved
- **Order matters** - Messages stay in chronological order

### When to use MessagesValue

Use `MessagesValue` when:
- You're building chat/conversation applications
- You need to maintain message history
- Multiple nodes will add messages
- Message order is important

Don't use `MessagesValue` when:
- You need to replace messages (not append)
- You're working with non-message data
- You need custom merge logic

---

## State Reducers: How Updates Are Merged

When multiple nodes update the same piece of state, LangGraph needs to know how to combine those updates. This is handled by **reducers** - functions that combine the current state with new updates.

### The Problem Reducers Solve

Imagine two nodes both want to update state:
- Node 1 says: "Set count to 5"
- Node 2 says: "Set count to 10"

What should the final value be? For numbers, we usually want to **replace** (so it becomes 10). But for messages, we want to **append** (add both to the list).

Reducers define this behavior.

### Default reducer behavior

For most Zod types, LangGraph uses a **replace** strategy:

```ts
import { StateSchema } from "@langchain/langgraph";
import * as z from "zod";

const State = new StateSchema({
    name: z.string(),        // Replaces on update
    count: z.number(),       // Replaces on update
    items: z.array(z.string()), // Replaces on update (unless using MessagesValue)
});

// If current state is: { name: "Alice", count: 5, items: ["a"] }
// And a node returns: { count: 10 }
// Final state becomes: { name: "Alice", count: 10, items: ["a"] }
// Notice: name and items are preserved, count is replaced
```

### Custom reducers

LangGraph allows custom reducers for fields that need special merge logic. The exact API may vary by version, but the concept is that you can define how updates are merged:

```ts
import { StateSchema } from "@langchain/langgraph";
import * as z from "zod";

// Note: The exact reducer API may vary by LangGraph version
// Check the latest LangGraph documentation for the current API
// The concept is: define how current state + update = new state

// For most use cases, MessagesValue handles message merging,
// and other fields use replace (default) behavior
```

**Important:** In practice, most LangGraph applications use:
- `MessagesValue` for message arrays (automatic append)
- Default behavior for other fields (replace on update)

If you need custom merge logic, check the LangGraph documentation for the current reducer API in your version.

### Common reducer patterns (conceptual)

Understanding how different data types should merge helps you design your state:

**1. Append (MessagesValue behavior)**
- Messages should be appended, not replaced
- Preserves conversation history
- `MessagesValue` handles this automatically

**2. Replace (default for most fields)**
- Numbers, strings, booleans typically replace
- Arrays replace entirely (unless using MessagesValue)
- Objects replace entirely

**3. Merge objects (would need custom reducer)**
- If you need to merge object properties, you'd need a custom reducer
- Most cases: replace the entire object

**4. Accumulate (would need custom reducer)**
- If you need to sum numbers or concatenate strings, you'd need a custom reducer
- Most cases: replace with new value

**Key point:** For most applications, `MessagesValue` + default replace behavior is sufficient. Custom reducers are advanced and rarely needed.

### Partial updates

Nodes can return partial updates - they don't need to update every field:

```ts
const State = new StateSchema({
    name: z.string(),
    age: z.number(),
    city: z.string(),
});

// Node can update just one field
const myNode: GraphNode<typeof State> = (state) => {
    return {
        age: state.age + 1,  // Only update age
        // name and city remain unchanged
    };
};
```

---

## Graph Compilation and Execution

When you build a graph in LangGraph, you're defining a blueprint. Calling `.compile()` turns that blueprint into an executable program. Understanding this process will help you debug and optimize your graphs.

### The Two-Step Process

1. **Define the graph** - You describe what nodes exist and how they connect
2. **Compile the graph** - LangGraph validates everything and prepares it to run
3. **Execute the graph** - You pass in initial state and get back the result

### What `.compile()` does

When you call `.compile()`, LangGraph:

1. **Validates the graph structure**
   - Checks that all edges point to valid nodes
   - Ensures there's a path from START to END
   - Verifies conditional edges have valid routing maps

2. **Builds the execution plan**
   - Creates an internal representation of the graph
   - Optimizes node execution order where possible
   - Prepares state management infrastructure

3. **Sets up state management**
   - Initializes reducers for each state field
   - Prepares state merging logic
   - Sets up type checking

4. **Returns a compiled graph**
   - An executable graph object with `.invoke()` and `.stream()` methods
   - The graph is immutable - you can't modify it after compilation

### Execution model

When you call `graph.invoke(initialState)`, here's what happens:

```
1. START
2. Initialize state with initialState
3. Find next node(s) from START
4. Execute node(s) in parallel (if possible)
5. Each node receives current state
6. Each node returns an update
7. Merge updates into state using reducers
8. Determine next node(s) based on edges
9. Repeat steps 4-8 until reaching END
10. Return final state
```

### Node execution

Each node:
- **Receives the full current state** - Not just the fields it needs
- **Returns a partial update** - Only the fields it wants to change
- **Runs synchronously** - Unless you use async operations inside
- **Can be parallelized** - If multiple nodes can run simultaneously, LangGraph will

### Example: Tracing execution

```ts
const State = new StateSchema({
    step: z.number(),
    message: z.string(),
});

const node1: GraphNode<typeof State> = (state) => {
    console.log("Node 1 sees:", state);
    return { step: 1, message: "Step 1 done" };
};

const node2: GraphNode<typeof State> = (state) => {
    console.log("Node 2 sees:", state);
    return { step: 2 };
};

const graph = new StateGraph(State)
    .addNode("node1", node1)
    .addNode("node2", node2)
    .addEdge(START, "node1")
    .addEdge("node1", "node2")
    .addEdge("node2", END)
    .compile();

// Execution trace:
// 1. START to node1
//    Node 1 sees: { step: 0, message: "" }
//    Returns: { step: 1, message: "Step 1 done" }
//    State becomes: { step: 1, message: "Step 1 done" }
//
// 2. node1 to node2
//    Node 2 sees: { step: 1, message: "Step 1 done" }
//    Returns: { step: 2 }
//    State becomes: { step: 2, message: "Step 1 done" }
//
// 3. node2 to END
//    Final state: { step: 2, message: "Step 1 done" }
```

### State immutability (conceptual)

While you *can* mutate state directly in nodes:

```ts
const node: GraphNode<typeof State> = (state) => {
    state.count = state.count + 1;  // Mutation
    return state;
};
```

LangGraph actually works with copies internally. The reducer system means:
- Updates are merged, not mutated in place
- Each node sees a consistent snapshot of state
- Parallel execution is safe

**Best practice:** Return updates rather than mutating:

```ts
// Preferred
const node: GraphNode<typeof State> = (state) => {
    return { count: state.count + 1 };
};

// Works but less clear
const node: GraphNode<typeof State> = (state) => {
    state.count = state.count + 1;
    return state;
};
```

---

## StateSchema vs plain objects: when to use what

### Use StateSchema when:

**Building LangGraph applications**
- You need state management
- You want type safety
- You need automatic state merging

**Using MessagesValue**
- Building chat/conversation apps
- Need message history management

**Complex state structures**
- Multiple fields with different types
- Need validation
- Want custom reducers

### Use plain objects when:

**Simple data passing**
- One-off data structures
- Not part of graph state
- Temporary variables

**Node internal logic**
- Variables within a node function
- Not shared between nodes
- Don't need reducer logic

### Example: Mixing both

```ts
const State = new StateSchema({
    messages: MessagesValue,  // Use StateSchema for graph state
    userCount: z.number(),
});

const processUser: GraphNode<typeof State> = (state) => {
    // Plain object for temporary data
    const tempData = {
        processed: true,
        timestamp: Date.now(),
    };
    
    // Use tempData for calculations...
    const result = calculateSomething(tempData);
    
    // Update graph state
    return {
        messages: [new AIMessage(result)],
        userCount: state.userCount + 1,
    };
};
```

---

## Complete example

Here's a complete example demonstrating all these concepts:

```ts
import {
    StateSchema,
    MessagesValue,
    GraphNode,
    StateGraph,
    START,
    END,
} from "@langchain/langgraph";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import * as z from "zod";

// Define state with MessagesValue and custom fields
const AgentState = new StateSchema({
    messages: MessagesValue,  // Automatic message merging
    stepCount: z.number().default(0),  // Default reducer (replace)
    metadata: z.record(z.string()).default({}),  // Object that could use custom reducer
});

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

// Node 1: Adds a message and increments step
const node1: GraphNode<typeof AgentState> = (state: State): Update => {
    console.log("Node 1 - Current state:", state);
    
    return {
        messages: [new AIMessage("Processing...")],
        stepCount: state.stepCount + 1,
    };
};

// Node 2: Adds another message
const node2: GraphNode<typeof AgentState> = (state: State): Update => {
    console.log("Node 2 - Current state:", state);
    
    return {
        messages: [new AIMessage("Done!")],
    };
};

// Build and compile the graph
const graph = new StateGraph(AgentState)
    .addNode("node1", node1)
    .addNode("node2", node2)
    .addEdge(START, "node1")
    .addEdge("node1", "node2")
    .addEdge("node2", END)
    .compile();

// Execute
const result = await graph.invoke({
    messages: [new HumanMessage("Hello")],
    stepCount: 0,
    metadata: {},
});

console.log("Final state:", result);
// {
//   messages: [
//     HumanMessage("Hello"),      // from initial
//     AIMessage("Processing..."), // from node1
//     AIMessage("Done!")          // from node2
//   ],
//   stepCount: 1,                 // updated by node1
//   metadata: {}                  // unchanged
// }
```

---

## Key takeaways

1. **StateSchema provides structure and safety**
   - Type validation at runtime
   - Automatic TypeScript types
   - Custom reducers for merge logic

2. **MessagesValue handles message merging automatically**
   - Appends messages in order
   - Preserves conversation history
   - Works with all message types

3. **Reducers define how updates merge**
   - Default: replace strategy
   - Custom: append, sum, merge, etc.
   - Each field can have its own reducer

4. **Compilation validates and optimizes**
   - Checks graph structure
   - Sets up execution plan
   - Prepares state management

5. **Execution is sequential by default**
   - Nodes run in order defined by edges
   - Each node sees full current state
   - Updates are merged using reducers

6. **Partial updates are the norm**
   - Nodes only return fields they change
   - Other fields remain unchanged
   - Reducers handle the merging

7. **StateSchema for graph state, plain objects for internals**
   - Use StateSchema for shared state
   - Use plain objects for node-local data

---

## Common patterns

### Pattern 1: Message-based state
```ts
const State = new StateSchema({
    messages: MessagesValue,
});
```
**Use for:** Chatbots, conversational agents, Q&A systems

### Pattern 2: Mixed state
```ts
const State = new StateSchema({
    messages: MessagesValue,
    step: z.number(),
    flags: z.record(z.boolean()),
});
```
**Use for:** Multi-step agents with tracking

### Pattern 3: Accumulating values
```ts
// If you need to accumulate, you'd typically do it in a node:
const State = new StateSchema({
    total: z.number().default(0),
});

const addToTotal: GraphNode<typeof State> = (state) => {
    return { total: state.total + 5 };  // Read current, add, return new
};
```
**Use for:** When you need to accumulate values (handle in nodes, not reducers)

### Pattern 4: Optional fields
```ts
const State = new StateSchema({
    required: z.string(),
    optional: z.string().optional(),
});
```
**Use for:** Fields that may not be set initially

---

## Debugging tips

### 1. Log state in nodes
```ts
const node: GraphNode<typeof State> = (state) => {
    console.log("State at node:", JSON.stringify(state, null, 2));
    return { /* update */ };
};
```

### 2. Inspect compiled graph
```ts
const graphDef = await graph.getGraphAsync();
console.log("Graph structure:", graphDef);
```

### 3. Check state after each step
```ts
// Use stream() to see intermediate states
for await (const step of graph.stream(initialState)) {
    console.log("Step:", step);
}
```

### 4. Validate state shape
```ts
// StateSchema validates automatically, but you can add custom checks
const node: GraphNode<typeof State> = (state) => {
    if (!state.messages || state.messages.length === 0) {
        throw new Error("Messages required");
    }
    return { /* update */ };
};
```

---

## Key takeaways summary

1. **StateSchema** provides type safety, validation, and reducer support
2. **MessagesValue** automatically manages message arrays with append behavior
3. **Reducers** define how state updates are merged (default: replace)
4. **Compilation** validates structure and sets up execution
5. **Execution** runs nodes sequentially, merging updates between steps
6. **Partial updates** are the standard pattern
7. **Use StateSchema for graph state**, plain objects for node internals

---

---

**Next lesson:** [Lesson 1: Hello World](./1-hello-world.md)
