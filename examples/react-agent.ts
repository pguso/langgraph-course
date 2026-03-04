import {
    StateSchema,
    GraphNode,
    StateGraph,
    START,
    END,
    MessagesValue,
} from "@langchain/langgraph";
import {saveGraphVisualization} from "../utils/graph-visualization.js";
import {ToolNode} from "@langchain/langgraph/prebuilt";
import {tool} from "@langchain/core/tools";
import {AIMessage, HumanMessage, SystemMessage} from "@langchain/core/messages";
import {ChatOpenAI} from "@langchain/openai";
import * as z from "zod";
import 'dotenv/config';

const AgentState = new StateSchema({
    messages: MessagesValue,
});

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

const model = new ChatOpenAI({model: "gpt-4o"});
const modelWithTools = model.bindTools([add]);

// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

// ToolNode takes your list of tools and handles execution automatically
const toolNode = new ToolNode([add]);

// This node calls the model and lets it decide if it needs a tool
const callModel: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await modelWithTools.invoke(state.messages);
    return { messages: [response] };
};

// This router checks if the model wants to call a tool or is done
const shouldUseTool = (state: State): "tools" | typeof END => {
    const lastMessage = state.messages.at(-1) as AIMessage | undefined;
    return lastMessage?.tool_calls?.length ? "tools" : END;
};

const graph = new StateGraph(AgentState)
    .addNode("model", callModel)
    .addNode("tools", toolNode)           // ToolNode handles tool execution
    .addEdge(START, "model")
    .addConditionalEdges("model", shouldUseTool, {
        "tools": "tools",                 // the model wants a tool → run it
        [END]: END,                       // model is done → exit
    })
    .addEdge("tools", "model")            // after tools run → back to model
    .compile();

const output = await graph.invoke({
    messages: [
        new SystemMessage("You are a helpful maths assistant. Always use tools to calculate. Return results as plain text, with short explanation, without any LaTeX or special formatting."),
        new HumanMessage("What is 104 + 6 and also what is 3 + 3333?"),
    ],
});

console.log(output.messages[output.messages.length - 1].content)

// Save the graph visualization
await saveGraphVisualization(graph, "react-agent");