# Simple Bot

Up until now your graphs have used fake, hardcoded responses. In this lesson you'll connect a **real LLM** - GPT-4o - so the graph actually thinks and responds.

---

## What you'll learn

### 1. Structure your state for a conversation
You'll define a state that holds a list of messages, which is the foundation of any chat-based graph.

### 2. Connect GPT-4o to your graph
You'll use LangChain's `ChatOpenAI` to initialize a real model and plug it in as a node - replacing the fake responses from earlier lessons.

### 3. Send and receive different message types
LangGraph works with structured message objects like `HumanMessage` and `AIMessage`. You'll learn what these are and how to pass them in and out of your graph correctly.

### 4. Build and run the graph
Wire everything together, compile it, and send your first real message to an LLM through a LangGraph graph.

### 5. Handle user input interactively
You'll learn how to use Node.js `readline` to get user input and create a simple interactive bot.

---

## The main goal

Learn how to **replace a fake node with a real LLM** - the step that turns a toy graph into an actual AI application.

---

> **Tip:** You'll need an OpenAI API key to run this lesson. If you don't have one, you can get it from [platform.openai.com](https://platform.openai.com). Store it in a `.env` file and never commit it to Git.

## Setting up the environment

Before you start, make sure you have:

1. An OpenAI API key
2. A `.env` file in your project root with:
   ```
   OPENAI_API_KEY=your_api_key_here
   ```
3. The `dotenv` package installed (if not already):
   ```bash
   npm install dotenv
   ```

---

## Defining state for conversation

For a chat bot, we use `MessagesValue` - a built-in helper that manages conversation history:

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";

const AgentState = new StateSchema({
    messages: MessagesValue,
});
```

`MessagesValue` automatically handles:
- Storing a list of messages
- Managing message history
- Type safety for message objects

---

## Initializing the LLM

We'll use LangChain's `ChatOpenAI` to connect to GPT-4o:

```ts
import { ChatOpenAI } from "@langchain/openai";
import 'dotenv/config';

const model = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    model: "gpt-4o",
});
```

Key points:
- `apiKey` comes from environment variables (loaded by `dotenv/config`)
- `model` specifies which OpenAI model to use (`gpt-4o` in this case)
- The model instance can be reused across multiple invocations

---

## Creating the LLM node

Now we create a node that actually calls the LLM:

```ts
import { GraphNode } from "@langchain/langgraph";

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const processData: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await model.invoke(state.messages);
    console.log(`AI Response: ${response.content}`);
    return state;
};
```

This node:
1. Takes the messages from state
2. Calls `model.invoke()` with those messages
3. Logs the AI's response
4. Returns the state (which includes the new AI message automatically added by `MessagesValue`)

Note: The node is `async` because LLM calls are asynchronous operations.

---

## Building the graph

The graph structure is simple - just one node that processes messages:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("process", processData)
    .addEdge(START, "process")
    .addEdge("process", END)
    .compile();
```

Flow: `START → process → END`

The `process` node receives messages, calls the LLM, and the updated state (with the AI response) flows to `END`.

---

## Handling user input

To make it interactive, we use Node.js `readline` to get user input:

```ts
import * as readline from "readline";

const rl = readline.createInterface({ input: process.stdin });
process.stdout.write("Write a question: ");

rl.once("line", async (userInput) => {
    const output = await graph.invoke({
        messages: [new HumanMessage(userInput)],
    });
    console.log(output);
    rl.close();
});
```

This:
1. Creates a readline interface for reading from stdin
2. Prompts the user for input
3. Waits for one line of input
4. Creates a `HumanMessage` from the input
5. Invokes the graph with that message
6. Logs the output and closes the interface

---

## Understanding message types

LangGraph uses structured message objects:

```ts
import { HumanMessage } from "@langchain/core/messages";

// User's message
const userMessage = new HumanMessage("Hello, how are you?");

// AI's message (created automatically by the model)
// This is an AIMessage, added to state by MessagesValue
```

Common message types:
- `HumanMessage` - messages from the user
- `AIMessage` - messages from the AI/assistant
- `SystemMessage` - system instructions (optional)

`MessagesValue` automatically handles adding the AI's response as an `AIMessage` to the state.

---

## Complete example

[simple-bot.ts](../examples/simple-bot.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- simple-bot
```

This will execute the `simple-bot.ts` script. Make sure you have your `OPENAI_API_KEY` set in your `.env` file first.

---

## How it works

When you run the script:

1. **Graph compiles** - the graph is built and ready to use
2. **Visualization saved** - a graph diagram is saved to `graphs/simple-bot.png`
3. **Prompt appears** - you see "Write a question: "
4. **You type a question** - e.g., "What is the capital of France?"
5. **Graph invokes** - your input is wrapped in a `HumanMessage` and sent to the graph
6. **LLM processes** - the `processData` node calls GPT-4o with your message
7. **Response logged** - the AI's response is printed to console
8. **State returned** - the final state includes both your message and the AI's response

The output will look something like:
```
AI Response: The capital of France is Paris.
{
  messages: [
    HumanMessage { content: "What is the capital of France?" },
    AIMessage { content: "The capital of France is Paris." }
  ]
}
```

---

## Key concepts

### 1. MessagesValue handles message history
You don't need to manually add the AI's response to state - `MessagesValue` does it automatically:

```ts
// You provide:
messages: [new HumanMessage("Hello")]

// MessagesValue automatically adds the AI response:
messages: [
  HumanMessage { content: "Hello" },
  AIMessage { content: "Hello! How can I help you?" }
]
```

### 2. Model.invoke() takes messages
The `invoke()` method expects an array of message objects:

```ts
const response = await model.invoke([
    new HumanMessage("What is 2+2?")
]);
```

### 3. Async nodes for LLM calls
Since LLM calls are asynchronous, your node function must be `async`:

```ts
const node: GraphNode<typeof State> = async (state) => {
    const response = await model.invoke(state.messages);
    // ...
};
```

### 4. State updates automatically
When you return state from a node that uses `MessagesValue`, the AI's response is automatically included in the returned state.

---

## Extending the bot

### Add system instructions
You can add a system message to guide the AI's behavior:

```ts
import { SystemMessage } from "@langchain/core/messages";

const output = await graph.invoke({
    messages: [
        new SystemMessage("You are a helpful assistant."),
        new HumanMessage(userInput)
    ],
});
```

### Make it conversational
To have a multi-turn conversation, pass the full message history:

```ts
// First turn
const output1 = await graph.invoke({
    messages: [new HumanMessage("Hello")]
});

// Second turn - include previous messages
const output2 = await graph.invoke({
    messages: [
        ...output1.messages,  // Previous conversation
        new HumanMessage("Tell me more")
    ],
});
```

### Add more nodes
You can add preprocessing or postprocessing nodes:

```ts
const preprocess: GraphNode<typeof AgentState> = (state) => {
    // Clean or format input before sending to LLM
    return state;
};

const graph = new StateGraph(AgentState)
    .addNode("preprocess", preprocess)
    .addNode("process", processData)
    .addEdge(START, "preprocess")
    .addEdge("preprocess", "process")
    .addEdge("process", END)
    .compile();
```

---

## Key takeaways

1. **MessagesValue simplifies conversation handling** - it manages message history automatically
2. **ChatOpenAI connects to real LLMs** - replace fake nodes with actual AI models
3. **Message objects structure conversations** - use `HumanMessage`, `AIMessage`, etc.
4. **Async nodes for async operations** - LLM calls require async/await
5. **State includes AI responses** - `MessagesValue` automatically adds AI messages to state

---

> **Next step:** Try adding more nodes to the graph, or modify the prompt to change the AI's behavior. You can also experiment with different models or add error handling for API failures.

---

**Next lesson:** [Lesson 7: Chat Bot](./7-chat-bot.md)