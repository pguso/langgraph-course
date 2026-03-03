import {
    StateSchema,
    MessagesValue,
    GraphNode,
    StateGraph,
    START,
    END,
} from "@langchain/langgraph";
import { saveGraphVisualization } from "../utils/graph-visualization.js";

// The state holds all data that flows through the graph.
// Here it just tracks the conversation messages.
const AgentState = new StateSchema({
    messages: MessagesValue,
});

// This node pretends to be an AI — instead of calling a real model,
// it just returns a hardcoded reply.
const fakeAiReply: GraphNode<typeof AgentState> = (state) => {
    return {
        messages: [{ role: "ai", content: `Hello ${state.messages[0].content}` }],
    };
};

// Build the graph by connecting nodes in order:
// START → fakeAiReply → END
const graph = new StateGraph(AgentState)
    .addNode("fake_ai_reply", fakeAiReply)
    .addEdge(START, "fake_ai_reply")
    .addEdge("fake_ai_reply", END)
    .compile();

// Kick off the graph with a user message.
// The graph will run fakeAiReply and return the updated conversation.
const userMessage = { role: "user", content: "World" };

const output = await graph.invoke({
    messages: [userMessage],
});

console.log(output.messages[1].content)

// inspect the graph
// console.log(output);
// console.log(await graph.getGraphAsync())

// Save the graph visualization
await saveGraphVisualization(graph, "hello-world-graph");