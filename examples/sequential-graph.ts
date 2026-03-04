import {
    Annotation,
    GraphNode,
    StateGraph,
    START,
    END,
} from "@langchain/langgraph";
import { saveGraphVisualization } from "../utils/graph-visualization.js";

const AgentState = Annotation.Root({
    name: Annotation<string>(),
    age: Annotation<string>(),
    final: Annotation<string>(),
});

// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const firstNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    final: `Hi ${state.name}!`,
});

const secondNode: GraphNode<typeof AgentState> = (state: State): Update => ({
    final: `${state.final} You are ${state.age} years old!`,
});

const graph = new StateGraph(AgentState)
    .addNode("first_node", firstNode)
    .addNode("second_node", secondNode)
    .addEdge(START, "first_node")
    .addEdge("first_node", "second_node")
    .addEdge("second_node", END)
    .compile();

const output = await graph.invoke({
    name: "Patric",
    age: "41",
});

console.log(output.final)


// Save the graph visualization
await saveGraphVisualization(graph, "sequential-graph");