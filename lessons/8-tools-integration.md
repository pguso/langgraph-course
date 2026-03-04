# Tools Integration

In previous lessons, your LLM could only use its built-in knowledge. In this lesson, you'll learn how to give your LLM **tools** - functions it can call to access external data, perform calculations, or interact with APIs.

---

## What you'll learn

### 1. Create tools for your LLM
You'll learn how to define tools using LangChain's `tool` function, including how to specify parameters with Zod schemas.

### 2. Bind tools to your model
You'll see how to give the model access to tools using `bindTools()`, so it can decide when to use them.

### 3. Use ToolNode for automatic execution
You'll learn about LangGraph's prebuilt `ToolNode` that automatically executes tools when the model requests them.

### 4. Route between model and tools
You'll create a conditional edge that checks if the model wants to use tools or is ready to respond directly.

### 5. Handle tool results
You'll understand how tool results flow back to the model as `ToolMessage` objects.

---

## The main goal

Learn how to **integrate tools into your LangGraph** - giving your LLM the ability to call functions and use their results in responses.

---

> **Tip:** Tools extend what your LLM can do. The model decides when to use them based on the tool descriptions and the user's question. You just provide the tools and let the model figure out when they're needed.

## What are tools?

Tools are functions that your LLM can call to:
- Access external data (weather, stock prices, databases)
- Perform calculations
- Call APIs
- Interact with systems outside the LLM

The LLM reads tool descriptions and decides when to use them based on the user's question.

---

## Creating a tool

Tools are created using LangChain's `tool` function:

```ts
import { tool } from "@langchain/core/tools";
import * as z from "zod";

const getWeather = tool(
    async ({ city }) => {
        // Tool implementation - what the tool actually does
        const weatherData: Record<string, string> = {
            "paris": "Sunny, 22°C",
            "london": "Cloudy, 15°C",
            "tokyo": "Rainy, 18°C",
        };
        return weatherData[city.toLowerCase()] || `Weather for ${city} is not available`;
    },
    {
        name: "get_weather",
        description: "Gets the current weather for a given city",
        schema: z.object({
            city: z.string().describe("The name of the city"),
        }),
    }
);
```

The `tool` function takes:
1. **Implementation** - The actual function that runs when the tool is called
2. **Metadata** - Name, description, and Zod schema for parameters

### Important: Tool descriptions

The `description` is crucial - the LLM reads it to decide when to use the tool. Make it clear and specific:

```ts
// GOOD - Clear and specific
description: "Gets the current weather for a given city"

// BAD - Too vague
description: "Weather stuff"
```

### Tool schemas

The `schema` defines what parameters the tool accepts:

```ts
schema: z.object({
    city: z.string().describe("The name of the city"),
})
```

Use `.describe()` on schema fields - the LLM reads these to understand what to pass.

---

## Creating multiple tools

You can define as many tools as you need:

```ts
const getWeather = tool(
    async ({ city }) => { /* ... */ },
    { name: "get_weather", description: "...", schema: ... }
);

const calculateAge = tool(
    ({ birthYear }) => {
        const currentYear = new Date().getFullYear();
        return String(currentYear - birthYear);
    },
    {
        name: "calculate_age",
        description: "Calculates a person's age based on their birth year",
        schema: z.object({
            birthYear: z.number().describe("The year the person was born"),
        }),
    }
);
```

---

## Binding tools to the model

To give your model access to tools, use `bindTools()`:

```ts
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({ model: "gpt-4o" });
const modelWithTools = model.bindTools([getWeather, calculateAge]);
```

Now when you call `modelWithTools.invoke()`, the model can:
- Return a regular response (if it doesn't need tools)
- Return tool calls (if it wants to use a tool)

---

## Setting up the graph state

Use the same message-based state:

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";

const AgentState = new StateSchema({
    messages: MessagesValue,
});
```

The messages will include `HumanMessage`, `AIMessage`, and `ToolMessage` types.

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

The response will be:
- An `AIMessage` with `content` (if responding directly)
- An `AIMessage` with `tool_calls` (if it wants to use tools)

---

## Using ToolNode

LangGraph provides a prebuilt `ToolNode` that handles tool execution automatically:

```ts
import { ToolNode } from "@langchain/langgraph/prebuilt";

const toolNode = new ToolNode([getWeather, calculateAge]);
```

When the model requests a tool (by including `tool_calls` in its response), `ToolNode`:
1. Extracts the tool calls from the message
2. Finds the matching tool by name
3. Executes each tool call with the provided arguments
4. Creates `ToolMessage` objects containing the results
5. Returns them in the state for the model to see

You don't need to write any tool execution logic - `ToolNode` handles everything!

---

## Creating the router

You need a conditional edge that checks if the model wants to use tools:

```ts
import { BaseMessage } from "@langchain/core/messages";

const shouldUseTool = (state: State): "tools" | typeof END => {
    const lastMessage: BaseMessage = state.messages.at(-1);
    // Check if the last message has tool_calls
    return lastMessage?.tool_calls?.length ? "tools" : END;
};
```

This router:
- Checks the last message (the model's response)
- If it has `tool_calls`, route to "tools"
- If not, the model is done - route to END

---

## Building the graph

Wire everything together:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("model", callModel)
    .addNode("tools", toolNode)
    .addEdge(START, "model")
    .addConditionalEdges("model", shouldUseTool, {
        "tools": "tools",  // Model wants tools, go to tools node
        [END]: END,        // Model is done, exit
    })
    .addEdge("tools", "model")  // After tools run, back to model
    .compile();
```

The flow:
```
START to model to [shouldUseTool?]
                (has tool_calls)
              tools to model to [shouldUseTool?]
                        (no tool_calls)
                       END
```

Key points:
- `START to model` - Always start with the model
- `model to [conditional]` - Check if tools are needed
- `tools to model` - After tools, go back to model (creates a loop if needed)
- The loop continues until the model responds without tool calls

---

## Complete example

[tools.ts](../examples/tools.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- tools
```

This will execute the `tools.ts` script. Make sure you have your `OPENAI_API_KEY` set in your `.env` file first.

---

## How tools work step by step

Let's trace through an example:

1. **User asks**: "What's the weather in Paris?"
2. **Model receives**: The question in `state.messages`
3. **Model reasons**: "I need weather data. I have a `get_weather` tool."
4. **Model returns**: `AIMessage` with `tool_calls: [{name: "get_weather", args: {city: "Paris"}}]`
5. **Router checks**: Sees `tool_calls` exist, routes to "tools"
6. **ToolNode executes**: Runs `getWeather({city: "Paris"})`, returns "Sunny, 22°C"
7. **ToolNode creates**: `ToolMessage` with the result
8. **Back to model**: Model receives the tool result in `state.messages`
9. **Model reasons again**: "I got the weather. Now I can answer."
10. **Model returns**: `AIMessage` with final answer (no `tool_calls`)
11. **Router checks**: No `tool_calls`, routes to END
12. **Done**: Final answer returned

---

## Understanding tool calls and messages

When the model wants to use a tool, its `AIMessage` includes a `tool_calls` array:

```ts
{
    content: "",  // Often empty when using tools
    tool_calls: [
        {
            name: "get_weather",      // Which tool to call
            args: { city: "Paris" },  // Arguments for the tool
            id: "call_abc123"         // Unique ID for this call
        }
    ]
}
```

`ToolNode` processes these calls and creates `ToolMessage` objects with the results:

```ts
{
    content: "Sunny, 22°C",        // The tool's return value
    tool_call_id: "call_abc123",  // Links back to the original tool call
    name: "get_weather"           // Which tool was called
}
```

These `ToolMessage` objects are added to the message history, so when the model runs again, it can see the tool results and incorporate them into its response.

---

## When tools are used

The model decides when to use tools based on:

1. **Tool descriptions** - Clear descriptions help the model understand when to use them
2. **User's question** - The model analyzes if the question requires tool use
3. **Available tools** - The model can see all bound tools and their descriptions

You don't control when tools are used - you just provide them and let the model decide.

---

## Key concepts

### 1. Tools extend capabilities
Tools let your LLM do things it can't do alone:
- Access real-time data
- Perform calculations
- Interact with external systems

### 2. ToolNode handles execution
You don't need to manually execute tools - `ToolNode` does it automatically.

### 3. The model decides
The model chooses when to use tools based on the question and tool descriptions.

### 4. Tools can be called multiple times
The graph can loop: `model to tools to model to tools to ...` until the model has what it needs.

### 5. Tool results become messages
Tool results are added to the message history as `ToolMessage` objects, so the model can see them.

---

## Tool best practices

### 1. Write clear descriptions
```ts
// GOOD
description: "Gets the current weather for a given city"

// BAD
description: "Weather"
```

### 2. Describe schema fields
```ts
schema: z.object({
    city: z.string().describe("The name of the city"),  // Good
    // vs
    city: z.string(),  // Less helpful
})
```

### 3. Return strings
Tools should return strings (or values that can be converted to strings):

```ts
// GOOD
return "Sunny, 22°C";
return String(result);

// BAD (if not a string)
return { temperature: 22 };
```

### 4. Handle errors gracefully
```ts
const getWeather = tool(
    async ({ city }) => {
        try {
            // Call API
            return weatherData;
        } catch (error) {
            return `Error getting weather: ${error.message}`;
        }
    },
    { ... }
);
```

---

## Common tool patterns

### Pattern 1: API calls
```ts
const searchWeb = tool(
    async ({ query }) => {
        const response = await fetch(`https://api.example.com/search?q=${query}`);
        const data = await response.json();
        return data.results;
    },
    { name: "search_web", description: "Searches the web", ... }
);
```

### Pattern 2: Calculations
```ts
const calculate = tool(
    ({ expression }) => {
        // Evaluate mathematical expression
        return String(result);
    },
    { name: "calculate", description: "Performs calculations", ... }
);
```

### Pattern 3: Database queries
```ts
const queryDB = tool(
    async ({ sql }) => {
        const results = await db.query(sql);
        return JSON.stringify(results);
    },
    { name: "query_db", description: "Queries the database", ... }
);
```

---

## Key takeaways

1. **Tools extend LLM capabilities** - Give your model functions it can call
2. **bindTools() gives access** - Connect tools to your model
3. **ToolNode executes automatically** - Use the prebuilt ToolNode for execution
4. **Router checks tool_calls** - Conditional edge decides if tools are needed
5. **Model decides when to use tools** - You provide tools, model chooses when
6. **Tool results become messages** - Results flow back as ToolMessage objects
7. **Clear descriptions matter** - Good descriptions help the model use tools correctly

---

> **Next step:** Try creating your own tools - maybe a calculator, a search function, or an API wrapper. Experiment with different tool descriptions to see how they affect when the model uses them.

---

**Next lesson:** [Lesson 9: ReAct Agent](./9-react-agent.md)