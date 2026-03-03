import {
    StateSchema,
    GraphNode,
    StateGraph,
    START,
    END, ConditionalEdgeRouter,
} from "@langchain/langgraph";
import * as z from "zod";
import {saveGraphVisualization} from "../utils/graph-visualization.js";

const AgentState = new StateSchema({
    name: z.string(),
    numbers: z.array(z.number()),
    counter: z.number()
});

// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const greetingNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    name: `Hi there ${state.name}!`,
    counter: 0,
    numbers: []
});

const randomNumbers: GraphNode<typeof AgentState> = (state: State): Update => ({
    numbers: [...state.numbers, Math.floor(Math.random() * 100)],
    counter: state.counter + 1,
});

const conditionalEdge: ConditionalEdgeRouter<typeof AgentState> = (state) => {
    if (state.counter < 5) {
        return "random";
    } else {
        return "exit";
    }
};

const graph = new StateGraph(AgentState)
    .addNode("greeting", greetingNode)
    .addNode("random_numbers", randomNumbers)
    .addEdge(START, "greeting")
    .addEdge("greeting", "random_numbers")
    .addConditionalEdges(
        "random_numbers",
        conditionalEdge,
        {
            "random": "random_numbers",
            "exit": END,
        }
    )
    .compile();

const output = await graph.invoke({
    name: "Patric",
});

console.log(output)


// Save the graph visualization
await saveGraphVisualization(graph, "looping-graph");