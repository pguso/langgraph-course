# ReAct Agent

So far your chatbot could only use knowledge baked into the LLM. In this lesson you'll give it **tools** - functions the LLM can call to look things up, run calculations, or interact with the outside world.

---

## What you'll learn

### 1. Create tools for your agent
You'll write custom functions and register them as tools that the LLM can choose to call when it needs them - like giving it the ability to search the web or do maths.

### 2. Build a ReAct graph
ReAct stands for **Reason + Act**. The LLM reasons about what to do, acts by calling a tool, reads the result, then reasons again. You'll wire up a graph that supports this back-and-forth loop.

### 3. Handle tool messages
When a tool runs, its result comes back as a `ToolMessage` - a new message type you haven't seen yet. You'll learn how it fits into the conversation alongside `HumanMessage` and `AIMessage`.

### 4. Use ToolNode for automatic tool execution
You'll use LangGraph's prebuilt `ToolNode` which automatically executes tools when the model requests them.

### 5. Route between reasoning and tool use
You'll create a conditional edge that checks if the model wants to use tools or is ready to respond.

---

## The main goal

Build a **ReAct agent** - an LLM that doesn't just respond, but reasons about what tools it needs, uses them, and incorporates the results into its answer.

---

> **Tip:** The LLM decides whether to call a tool or respond directly. You don't control that - you just provide the tools and let the model figure out when to use them. This is what makes it an *agent* rather than a simple chatbot.

## Understanding ReAct

ReAct (Reasoning + Acting) is a pattern where the agent:
1. **Reasons** - The LLM thinks about what to do
2. **Acts** - Calls a tool if needed
3. **Reasons again** - Incorporates tool results and decides next step
4. **Repeats** - Continues until it has the answer

This creates a loop: `model → tools → model → tools → ... → final answer`

---

## Defining state

We use the same message-based state as before:

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";

const AgentState = new StateSchema({
    messages: MessagesValue,
});
```

The messages will include `HumanMessage`, `AIMessage`, and `ToolMessage` types.

---

## Creating tools

Tools are functions the LLM can call. We create them using LangChain's `tool` function:

```ts
import { tool } from "@langchain/core/tools";
import * as z from "zod";

const add = tool(
    ({a, b}) => String(a + b),
    {
        name: "add",
        description: "This is an addition function that adds 2 numbers together",
        schema: z.object({
            a: z.number(),
            b: z.number(),
        }),
    }
);
```

The `tool` function takes:
1. **Implementation** - The actual function to run `({a, b}) => String(a + b)`
2. **Metadata** - Name, description, and Zod schema for parameters

The description is crucial - the LLM reads it to decide when to use the tool.

---

## Binding tools to the model

To give the model access to tools, we bind them:

```ts
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({ model: "gpt-4o" });
const modelWithTools = model.bindTools([add]);
```

`bindTools()` tells the model what tools are available. When you call `modelWithTools.invoke()`, the model can choose to return tool calls instead of a regular response.

---

## Creating the model node

The model node calls the LLM and lets it decide whether to use tools:

```ts
import { GraphNode } from "@langchain/langgraph";

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const callModel: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await modelWithTools.invoke(state.messages);
    return { messages: [response] };
};
```

The response will be either:
- An `AIMessage` with `content` (if the model wants to respond directly)
- An `AIMessage` with `tool_calls` (if the model wants to use a tool)

---

## Using ToolNode for tool execution

LangGraph provides a prebuilt `ToolNode` that automatically executes tools:

```ts
import { ToolNode } from "@langchain/langgraph/prebuilt";

const toolNode = new ToolNode([add]);
```

`ToolNode`:
- Takes a list of tools
- Automatically executes tools when the model requests them
- Returns `ToolMessage` objects with the results
- Handles all the tool execution logic for you

---

## Creating the router

We need a conditional edge that checks if the model wants to use tools:

```ts
import { BaseMessage } from "@langchain/core/messages";

const shouldUseTool = (state: State): "tools" | typeof END => {
    const lastMessage: BaseMessage = state.messages.at(-1);
    return lastMessage?.tool_calls?.length ? "tools" : END;
};
```

This router:
1. Gets the last message (the model's response)
2. Checks if it has `tool_calls`
3. Returns `"tools"` if tools are needed, `END` if the model is done

---

## Building the ReAct graph

Now we wire everything together:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("model", callModel)
    .addNode("tools", toolNode)
    .addEdge(START, "model")
    .addConditionalEdges("model", shouldUseTool, {
        "tools": "tools",
        [END]: END,
    })
    .addEdge("tools", "model")
    .compile();
```

The flow:
```
START → model → [shouldUseTool?]
                ↓ (has tool_calls)
              tools → model → [shouldUseTool?]
                        ↓ (no tool_calls)
                       END
```

Key points:
- `START → model` - Always start with the model
- `model → [conditional]` - After model, check if tools needed
- `tools → model` - After tools, go back to model (the loop!)
- The loop continues until the model responds without tool calls

---

## Complete example

[react-agent.ts](../examples/react-agent.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- react-agent
```

This will execute the `react-agent.ts` script. Make sure you have your `OPENAI_API_KEY` set in your `.env` file first.

---

## Running the agent

When you invoke the graph, you can provide a system message to guide behavior:

```ts
import { SystemMessage, HumanMessage } from "@langchain/core/messages";

const output = await graph.invoke({
    messages: [
        new SystemMessage("You are a helpful maths assistant. Always use tools to calculate. Return results as plain text, with short explanation, without any LaTeX or special formatting."),
        new HumanMessage("What is 104 + 6 and also what is 3 + 3333?"),
    ],
});

console.log(output.messages[output.messages.length - 1].content);
```

The system message guides the agent to use tools. The agent will:
1. See the question
2. Decide to use the `add` tool
3. Call the tool twice (for each calculation)
4. Get the results
5. Formulate a final answer

---

## How the ReAct loop works

Here's what happens step by step:

1. **User asks**: "What is 104 + 6 and also what is 3 + 3333?"
2. **Model reasons**: "I need to calculate these. I should use the add tool."
3. **Model returns**: `AIMessage` with `tool_calls: [{name: "add", args: {a: 104, b: 6}}, {name: "add", args: {a: 3, b: 3333}}]`
4. **Router sees tool_calls**: Routes to "tools" node
5. **ToolNode executes**: Runs both tool calls, returns `ToolMessage` objects with results
6. **Back to model**: Model receives tool results in messages
7. **Model reasons again**: "I got 110 and 3336. Now I can answer."
8. **Model returns**: `AIMessage` with final answer (no tool_calls)
9. **Router sees no tool_calls**: Routes to END
10. **Done**: Final answer is returned

---

## Understanding tool calls

### What tool_calls look like

When the model wants to use a tool, the `AIMessage` includes:

```ts
{
    content: "",  // Often empty when using tools
    tool_calls: [
        {
            name: "add",
            args: { a: 104, b: 6 },
            id: "call_abc123"
        }
    ]
}
```

### ToolNode execution

`ToolNode` automatically:
1. Extracts tool calls from the message
2. Finds the matching tool by name
3. Executes each tool call
4. Creates `ToolMessage` objects with results
5. Returns them in the state

### ToolMessage format

Tool results come back as:

```ts
{
    content: "110",  // The tool's return value
    tool_call_id: "call_abc123",  // Links back to the tool call
    name: "add"  // Which tool was called
}
```

---

## Key concepts

### 1. The model decides
You don't control when tools are used - the model decides based on:
- The tool descriptions
- The user's question
- The context of the conversation

### 2. ToolNode handles execution
You don't need to manually execute tools - `ToolNode` does it automatically:
- Extracts tool calls
- Runs the tools
- Creates ToolMessages
- Returns results

### 3. The loop continues until done
The graph loops: `model → tools → model → tools → ...` until the model responds without tool calls.

### 4. System messages guide behavior
Use system messages to tell the agent when to use tools:
- "Always use tools to calculate"
- "Use tools when you need current information"
- "Only use tools when necessary"

---

## Adding more tools

You can add multiple tools:

```ts
const multiply = tool(
    ({a, b}) => String(a * b),
    {
        name: "multiply",
        description: "Multiplies two numbers",
        schema: z.object({
            a: z.number(),
            b: z.number(),
        }),
    }
);

const modelWithTools = model.bindTools([add, multiply]);
const toolNode = new ToolNode([add, multiply]);
```

The model will choose which tool to use (or use multiple tools) based on the question.

---

## Common patterns

### Pattern 1: Simple calculation agent
```ts
const tools = [add, subtract, multiply, divide];
const modelWithTools = model.bindTools(tools);
const toolNode = new ToolNode(tools);
```

### Pattern 2: Web search agent
```ts
const search = tool(
    async ({query}) => {
        // Search the web
        return results;
    },
    { name: "search", description: "Searches the web", ... }
);
```

### Pattern 3: Database query agent
```ts
const queryDB = tool(
    async ({sql}) => {
        // Execute SQL query
        return results;
    },
    { name: "query_db", description: "Queries the database", ... }
);
```

---

## Key takeaways

1. **Tools extend LLM capabilities** - Give the model functions it can call
2. **ToolNode handles execution** - Use the prebuilt ToolNode for automatic tool execution
3. **Router checks tool_calls** - Conditional edge decides if tools are needed
4. **ReAct creates a loop** - Model reasons, acts with tools, reasons again
5. **System messages guide behavior** - Tell the agent when and how to use tools
6. **The model decides** - You provide tools, the model chooses when to use them

---

> **Next step:** Try adding more tools (subtraction, multiplication), or create tools that interact with external APIs. You can also experiment with different system messages to change how the agent behaves.