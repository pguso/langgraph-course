import {
    StateSchema,
    GraphNode,
    StateGraph,
    START,
    END,
    MessagesValue,
} from "@langchain/langgraph";
import * as readline from "readline";
import * as fs from "fs";
import { saveGraphVisualization } from "../utils/graph-visualization.js";
import { HumanMessage } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import 'dotenv/config';

const AgentState = new StateSchema({
    messages: MessagesValue,
});

const model = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    model: "gpt-4o",
});

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const processData: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await model.invoke(state.messages);
    console.log(`AI: ${response.content}`);
    return { messages: [response] };
};

const graph = new StateGraph(AgentState)
    .addNode("process", processData)
    .addEdge(START, "process")
    .addEdge("process", END)
    .compile();

// Save the graph visualization before starting the chat loop
await saveGraphVisualization(graph, "chatbot");

// Holds the full conversation history across all turns
let conversationHistory: any[] = [];

// Logs every message to logging.txt
const logMessage = (role: string, content: string) => {
    const line = `[${new Date().toISOString()}] ${role}: ${content}\n`;
    fs.appendFileSync("logging.txt", line);
};

// Helper to ask the user a question and return their answer
const askQuestion = (rl: readline.Interface, prompt: string): Promise<string> => {
    return new Promise((resolve) => {
        process.stdout.write(prompt);
        rl.once("line", resolve);
    });
};

const rl = readline.createInterface({ input: process.stdin });

console.log('Chatbot ready. Type "exit" to quit.\n');

// Keep chatting until the user types "exit"
while (true) {
    const userInput = await askQuestion(rl, "You: ");

    if (userInput.toLowerCase() === "exit") {
        console.log("Goodbye!");
        rl.close();
        break;
    }

    // Add the user's message to the conversation history
    const humanMessage = new HumanMessage(userInput);
    conversationHistory.push(humanMessage);
    logMessage("Human", userInput);

    // Invoke the graph with the full conversation history so the LLM has memory
    const output = await graph.invoke({ messages: conversationHistory });

    // The last message in the output is the AI's reply
    const aiMessage = output.messages.at(-1);
    conversationHistory.push(aiMessage);
    logMessage("AI", String(aiMessage?.content));
}