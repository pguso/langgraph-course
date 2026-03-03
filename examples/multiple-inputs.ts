import {
    StateSchema,
    GraphNode,
    StateGraph,
    START,
    END,
} from "@langchain/langgraph";
import * as z from "zod";
import { saveGraphVisualization } from "../utils/graph-visualization.js";

const AgentState = new StateSchema({
    values: z.array(z.number()),
    name: z.string(),
    result: z.string(),
});

// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const processValues: GraphNode<typeof AgentState> = (state: State) => {
    // console.log(state)
    state.result = `Hi there ${state.name}! Your sum is = ${state.values.reduce((sum, n) => sum + n, 0)}`;
    // console.log(state)
    return state
};

const graph = new StateGraph(AgentState)
    .addNode("processor", processValues)
    .addEdge(START, "processor")
    .addEdge("processor", END)
    .compile();

const output = await graph.invoke({
    values: [1, 2, 3],
    name: "Patric",
});

console.log(output.result)


// Save the graph visualization
await saveGraphVisualization(graph, "multiple-inputs-graph");