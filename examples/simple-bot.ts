import {
    StateSchema,
    GraphNode,
    StateGraph,
    START,
    END,
    MessagesValue,
} from "@langchain/langgraph";
import * as readline from "readline";
import { saveGraphVisualization } from "../utils/graph-visualization.js";

import {HumanMessage} from "@langchain/core/messages";
import {ChatOpenAI} from "@langchain/openai";
import 'dotenv/config';

const AgentState = new StateSchema({
    messages: MessagesValue,
});

const model = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    model: "gpt-4o",
});

// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const processData: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await model.invoke(state.messages)
    console.log(`AI Response: ${response.content}`)
    return state
}

const graph = new StateGraph(AgentState)
    .addNode("process", processData)
    .addEdge(START, "process")
    .addEdge("process", END)
    .compile();

// Save the graph visualization
await saveGraphVisualization(graph, "simple-bot");

const rl = readline.createInterface({ input: process.stdin });
process.stdout.write("Write a question: ");

rl.once("line", async (userInput) => {
    const output = await graph.invoke({
        messages: [new HumanMessage(userInput)],
    });
    console.log(output);
    rl.close();
});
