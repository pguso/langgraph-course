import {
    StateSchema,
    GraphNode,
    StateGraph,
    START,
    END,
    MessagesValue,
} from "@langchain/langgraph";
import { saveGraphVisualization } from "../utils/graph-visualization.js";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import * as readline from "readline";
import * as z from "zod";
import 'dotenv/config';

const AgentState = new StateSchema({
    messages: MessagesValue,
    needsApproval: z.boolean().optional(),
    humanFeedback: z.string().optional(),
});

const model = new ChatOpenAI({ model: "gpt-4o" });

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

// Node that generates a draft response
const generateDraft: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await model.invoke(state.messages);
    return {
        messages: [response],
        needsApproval: true,  // Flag that we need human approval
    };
};

// Node that requests human feedback
const requestApproval: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const lastMessage = state.messages[state.messages.length - 1];
    console.log("\n=== AI Draft ===");
    console.log(lastMessage.content);
    console.log("================\n");

    // In a real application, this would pause and wait for human input
    // For this example, we'll use readline to simulate the pause
    const rl = readline.createInterface({ input: process.stdin });
    
    return new Promise((resolve) => {
        process.stdout.write("Approve this response? (yes/no/edit): ");
        rl.once("line", (input) => {
            rl.close();
            const feedback = input.trim().toLowerCase();
            
            if (feedback === "yes" || feedback === "y") {
                resolve({
                    humanFeedback: "approved",
                    needsApproval: false,
                });
            } else if (feedback === "no" || feedback === "n") {
                resolve({
                    humanFeedback: "rejected",
                    needsApproval: false,
                });
            } else if (feedback.startsWith("edit:")) {
                resolve({
                    humanFeedback: feedback.substring(5).trim(),
                    needsApproval: false,
                });
            } else {
                resolve({
                    humanFeedback: "approved",  // Default to approved
                    needsApproval: false,
                });
            }
        });
    });
};

// Node that processes the feedback
const processFeedback: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    if (state.humanFeedback === "approved") {
        // Approved - return the draft as-is
        return {
            messages: [],
            needsApproval: false,
        };
    } else if (state.humanFeedback === "rejected") {
        // Rejected - ask the model to regenerate
        const newMessages = [
            ...state.messages,
            new HumanMessage("The previous response was rejected. Please provide a different response."),
        ];
        const response = await model.invoke(newMessages);
        return {
            messages: [response],
            needsApproval: true,  // Need approval again
        };
    } else {
        // Edit feedback - ask the model to revise based on the edit instructions
        const editInstructions = state.humanFeedback || "";
        
        const newMessages = [
            ...state.messages,
            new HumanMessage(`Please revise the previous response based on these instructions: ${editInstructions}. Keep the same general content but incorporate the requested changes.`),
        ];
        
        const response = await model.invoke(newMessages);
        return {
            messages: [response],
            needsApproval: true,  // Need approval for the revised version
        };
    }
};

// Router for after generate: check if we need approval
const checkAfterGenerate: (state: State) => "approval" | typeof END = (state: State) => {
    return state.needsApproval ? "approval" : END;
};

// Router for after approval: always process feedback if it exists
const checkAfterApproval: (state: State) => "process_feedback" | typeof END = (state: State) => {
    // After approval node, if there's feedback, process it; otherwise we're done
    return state.humanFeedback ? "process_feedback" : END;
};

// Router for after process_feedback: check if we need approval again (if regenerated)
const checkAfterProcess: (state: State) => "approval" | typeof END = (state: State) => {
    return state.needsApproval ? "approval" : END;
};

const graph = new StateGraph(AgentState)
    .addNode("generate", generateDraft)
    .addNode("approval", requestApproval)
    .addNode("process_feedback", processFeedback)
    .addEdge(START, "generate")
    .addConditionalEdges("generate", checkAfterGenerate, {
        "approval": "approval",
        [END]: END,
    })
    .addConditionalEdges("approval", checkAfterApproval, {
        "process_feedback": "process_feedback",
        [END]: END,
    })
    .addConditionalEdges("process_feedback", checkAfterProcess, {
        "approval": "approval",  // If regenerated, need approval again
        [END]: END,
    })
    .compile();

// Save the graph visualization
await saveGraphVisualization(graph, "human-feedback");

// Example usage
console.log("Human-in-the-loop feedback example\n");
console.log("The agent will generate a response and ask for your approval.\n");

const output = await graph.invoke({
    messages: [
        new HumanMessage("Write a short introduction about TypeScript for beginners."),
    ],
});

console.log("\n=== Final Response ===");
// Find the last AI message (which should be the final/edited version)
let finalMessage = null;
for (let i = output.messages.length - 1; i >= 0; i--) {
    if (output.messages[i] instanceof AIMessage) {
        finalMessage = output.messages[i];
        break;
    }
}
if (finalMessage) {
    console.log(finalMessage.content);
} else {
    console.log("No AI message found in output");
}
