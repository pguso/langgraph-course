import {
    StateSchema,
    GraphNode,
    StateGraph,
    START,
    END,
    MessagesValue,
} from "@langchain/langgraph";
import { saveGraphVisualization } from "../utils/graph-visualization.js";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { tool } from "@langchain/core/tools";
import {AIMessage, HumanMessage, SystemMessage} from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import * as z from "zod";
import 'dotenv/config';

const AgentState = new StateSchema({
    messages: MessagesValue,
});

// Define a simple tool: get the current weather
const getWeather = tool(
    async ({ city }) => {
        // In a real app, this would call a weather API
        // For this example, we'll return mock data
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

// Create another tool: calculate age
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

// Initialize the model and bind tools to it
const model = new ChatOpenAI({ model: "gpt-4o" });
const modelWithTools = model.bindTools([getWeather, calculateAge]);

// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

// ToolNode automatically executes tools when the model requests them
const toolNode = new ToolNode([getWeather, calculateAge]);

// Node that calls the model - the model decides if it needs tools
const callModel: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await modelWithTools.invoke(state.messages);
    return { messages: [response] };
};

// Router function: checks if the model wants to use tools
const shouldUseTool = (state: State): "tools" | typeof END => {
    const lastMessage = state.messages.at(-1) as AIMessage | undefined;
    // If the last message has tool_calls, route to tools node
    // Otherwise, the model is done and we can exit
    return lastMessage?.tool_calls?.length ? "tools" : END;
};

// Build the graph
const graph = new StateGraph(AgentState)
    .addNode("model", callModel)
    .addNode("tools", toolNode)
    .addEdge(START, "model")
    .addConditionalEdges("model", shouldUseTool, {
        "tools": "tools",  // If model wants tools, go to tools node
        [END]: END,        // If model is done, exit
    })
    .addEdge("tools", "model")  // After tools run, go back to model
    .compile();

// Save the graph visualization
await saveGraphVisualization(graph, "tools-example");

// Example 1: Using a tool
const output1 = await graph.invoke({
    messages: [
        new SystemMessage("You are a helpful assistant. Use tools when needed."),
        new HumanMessage("What's the weather in Paris?"),
    ],
});

console.log("Example 1 - Weather query:");
console.log(output1.messages[output1.messages.length - 1].content);
console.log("\n");

// Example 2: Using multiple tools
const output2 = await graph.invoke({
    messages: [
        new SystemMessage("You are a helpful assistant. Use tools when needed."),
        new HumanMessage("What's the weather in Tokyo and how old is someone born in 1990?"),
    ],
});

console.log("Example 2 - Multiple tools:");
console.log(output2.messages[output2.messages.length - 1].content);
console.log("\n");

// Example 3: No tool needed
const output3 = await graph.invoke({
    messages: [
        new SystemMessage("You are a helpful assistant. Use tools when needed."),
        new HumanMessage("Hello! How are you?"),
    ],
});

console.log("Example 3 - No tools needed:");
console.log(output3.messages[output3.messages.length - 1].content);
