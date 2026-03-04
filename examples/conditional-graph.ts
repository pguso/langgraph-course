import {
    Annotation,
    GraphNode,
    StateGraph,
    START,
    END, ConditionalEdgeRouter,
} from "@langchain/langgraph";
import { saveGraphVisualization } from "../utils/graph-visualization.js";

const AgentState = Annotation.Root({
    number1: Annotation<number>(),
    number2: Annotation<number>(),
    operation: Annotation<string>(),
    finalNumber: Annotation<number>(),
});

// Type-safe state and update types
type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const adder: GraphNode<typeof AgentState> = (state: State): Update => ({
    finalNumber: state.number1 + state.number2,
});

const subtractor: GraphNode<typeof AgentState> = (state: State): Update => ({
    finalNumber: state.number1 - state.number2,
});

const conditionalEdge: ConditionalEdgeRouter<typeof AgentState> = (state) => {
    if (state.operation === "+") {
        return "addition";
    } else {
        return "subtraction";
    }
};

const graph = new StateGraph(AgentState)
    .addNode("add_node", adder)
    .addNode("subtract_node", subtractor)
    .addConditionalEdges(START, conditionalEdge, {
        "addition": "add_node",
        "subtraction": "subtract_node",
    })
    .addEdge("add_node", END)
    .addEdge("subtract_node", END)
    .compile();

const output = await graph.invoke({
    number1: 1,
    number2: 2,
    operation:  "+"
});

console.log(output.finalNumber)

// Save the graph visualization
await saveGraphVisualization(graph, "conditional-graph");