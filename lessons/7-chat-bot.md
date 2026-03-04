# Chatbot

The simple bot from the last lesson could respond to a single message - but it had no memory. Send a follow-up and it would have no idea what you said before. In this lesson you'll fix that by keeping the full conversation history in state.

---

## What you'll learn

### 1. Work with human and AI message types
You'll use `HumanMessage` and `AIMessage` together - the two message types that represent a back-and-forth conversation.

### 2. Keep a running conversation history
Instead of passing just one message at a time, the state will hold every message exchanged so far. The LLM receives the full history on each turn, which is what gives it memory.

### 3. Connect GPT-4o
You'll use LangChain's `ChatOpenAI` to power the responses, same as the last lesson.

### 4. Build a conversation loop
You'll create a loop that keeps asking the user for input and passing the growing message history back into the graph - turn after turn.

### 5. Log conversations
You'll learn how to persist conversation history to a file for debugging and record-keeping.

---

## The main goal

Give your agent **memory** - by storing the conversation history in state, the LLM can refer back to anything said earlier in the conversation, just like a real chat app.

---

> **Tip:** The LLM itself has no memory between calls. The only reason it can "remember" is that you keep sending it the full message history every time. State is doing all the work here.

## Setting up the state and model

We'll use the same setup as the simple bot:

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import 'dotenv/config';

const AgentState = new StateSchema({
    messages: MessagesValue,
});

const model = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    model: "gpt-4o",
});
```

The key difference is how we'll use this state - we'll maintain conversation history outside the graph and pass it in each turn.

---

## Creating the processing node

The node that processes messages is similar to the simple bot, but it returns only the new AI message:

```ts
import { GraphNode } from "@langchain/langgraph";

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const processData: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await model.invoke(state.messages);
    console.log(`AI: ${response.content}`);
    return { messages: [response] };
};
```

This node:
1. Receives the full conversation history in `state.messages`
2. Calls the LLM with all messages (giving it context)
3. Logs the AI's response
4. Returns only the new AI message (not the full history)

---

## Building the graph

The graph structure is the same as the simple bot:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("process", processData)
    .addEdge(START, "process")
    .addEdge("process", END)
    .compile();
```

Flow: `START → process → END`

---

## Maintaining conversation history

The key to memory is maintaining conversation history **outside** the graph:

```ts
// Holds the full conversation history across all turns
let conversationHistory: any[] = [];
```

This array persists across multiple graph invocations, allowing the bot to remember previous messages.

---

## Creating a conversation loop

We'll use a `while` loop to keep the conversation going:

```ts
import * as readline from "readline";
import { HumanMessage } from "@langchain/core/messages";

const rl = readline.createInterface({ input: process.stdin });

console.log('Chatbot ready. Type "exit" to quit.\n');

while (true) {
    const userInput = await askQuestion(rl, "You: ");

    if (userInput.toLowerCase() === "exit") {
        console.log("Goodbye!");
        rl.close();
        break;
    }

    // Add the user's message to the conversation history
    const humanMessage = new HumanMessage(userInput);
    conversationHistory.push(humanMessage);

    // Invoke the graph with the full conversation history
    const output = await graph.invoke({ messages: conversationHistory });

    // The last message in the output is the AI's reply
    const aiMessage = output.messages.at(-1);
    conversationHistory.push(aiMessage);
}
```

The loop:
1. Gets user input
2. Checks for "exit" command
3. Adds user message to history
4. Invokes graph with **full history**
5. Adds AI response to history
6. Repeats

---

## Helper function for async readline

To use `readline` in an async loop, we need a Promise-based wrapper:

```ts
const askQuestion = (rl: readline.Interface, prompt: string): Promise<string> => {
    return new Promise((resolve) => {
        process.stdout.write(prompt);
        rl.once("line", resolve);
    });
};
```

This converts the event-based `readline` API into a Promise we can `await` in the loop.

---

## Logging conversations

It's useful to log conversations to a file for debugging:

```ts
import * as fs from "fs";

const logMessage = (role: string, content: string) => {
    const line = `[${new Date().toISOString()}] ${role}: ${content}\n`;
    fs.appendFileSync("logging.txt", line);
};

// Use it in the loop:
logMessage("Human", userInput);
logMessage("AI", String(aiMessage?.content));
```

This creates a timestamped log file you can review later.

---

## Complete example

[chat-bot.ts](../examples/chat-bot.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- chat-bot
```

This will execute the `chat-bot.ts` script. Make sure you have your `OPENAI_API_KEY` set in your `.env` file first. Type "exit" to quit the conversation.

---

## How it works

When you run the script:

1. **Graph compiles** - the graph is built and ready
2. **Visualization saved** - graph diagram saved to `graphs/chatbot.png`
3. **Chat loop starts** - you see "Chatbot ready. Type 'exit' to quit."
4. **You type a message** - e.g., "Hello, my name is Alice"
5. **Message added to history** - `conversationHistory` now has 1 message
6. **Graph invokes** - graph receives full history (1 message)
7. **LLM responds** - AI sees your message and responds
8. **Response added to history** - `conversationHistory` now has 2 messages
9. **You type follow-up** - e.g., "What's my name?"
10. **Graph invokes with full history** - graph receives all 2 messages
11. **LLM remembers** - AI can see the earlier message and knows your name
12. **Loop continues** - process repeats until you type "exit"

The key is step 10 - the graph receives **all previous messages**, not just the latest one.

---

## Understanding memory

### How memory works

The LLM has no built-in memory. Memory comes from passing the full conversation history:

```ts
// Turn 1
conversationHistory = [HumanMessage("Hello")]
output = await graph.invoke({ messages: conversationHistory });
// AI sees: [HumanMessage("Hello")]

// Turn 2
conversationHistory = [
    HumanMessage("Hello"),
    AIMessage("Hi there!"),
    HumanMessage("What's my name?")
]
output = await graph.invoke({ messages: conversationHistory });
// AI sees: ALL messages, including "Hello"
```

### Why maintain history outside the graph

The graph processes one turn at a time. To remember across turns, you need to:
1. Keep history outside the graph
2. Pass full history into the graph each turn
3. Add new messages to history after each turn

### MessagesValue handles merging

When you return `{ messages: [response] }` from the node, `MessagesValue` automatically merges it with the existing messages in state. But since we're maintaining history outside, we manually add messages to `conversationHistory`.

---

## Key patterns

### Pattern 1: Simple conversation loop
```ts
let history = [];
while (true) {
    const input = await getUserInput();
    history.push(new HumanMessage(input));
    const output = await graph.invoke({ messages: history });
    history.push(output.messages.at(-1));
}
```

### Pattern 2: With exit condition
```ts
while (true) {
    const input = await getUserInput();
    if (input === "exit") break;
    // ... rest of loop
}
```

### Pattern 3: With logging
```ts
const logMessage = (role, content) => {
    fs.appendFileSync("log.txt", `${role}: ${content}\n`);
};
```

---

## Extending the chatbot

### Add conversation limits
Prevent history from growing too large:

```ts
if (conversationHistory.length > 20) {
    // Keep only the last 10 messages
    conversationHistory = conversationHistory.slice(-10);
}
```

### Add system messages
Include system instructions at the start:

```ts
import { SystemMessage } from "@langchain/core/messages";

conversationHistory = [
    new SystemMessage("You are a helpful assistant.")
];
```

### Add error handling
Handle API failures gracefully:

```ts
try {
    const output = await graph.invoke({ messages: conversationHistory });
    conversationHistory.push(output.messages.at(-1));
} catch (error) {
    console.error("Error:", error.message);
    // Continue loop, don't add failed response to history
}
```

### Add conversation summary
For very long conversations, summarize old messages:

```ts
if (conversationHistory.length > 50) {
    // Summarize first 40 messages
    const summary = await summarizeMessages(conversationHistory.slice(0, 40));
    conversationHistory = [
        new SystemMessage(`Previous conversation summary: ${summary}`),
        ...conversationHistory.slice(40)
    ];
}
```

---

## Key takeaways

1. **Memory comes from conversation history** - pass full history to the graph each turn
2. **Maintain history outside the graph** - the graph processes one turn, history persists between turns
3. **MessagesValue handles message structure** - but you manage the history array yourself
4. **Each turn sees all previous messages** - this is what gives the LLM context
5. **Logging helps debugging** - save conversations to review later

---

> **Next step:** Try adding conversation limits, error handling, or system messages. You can also experiment with different ways to manage conversation history, like summarizing old messages or keeping only recent context.

---

**Next lesson:** [Lesson 8: Tools Integration](./8-tools-integration.md)