import {
    Annotation,
    GraphNode,
    StateGraph,
    START,
    END,
} from "@langchain/langgraph";
import { AIMessage, HumanMessage, BaseMessage } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import 'dotenv/config';
import { saveGraphVisualization } from "../utils/graph-visualization.js";

const AgentState = Annotation.Root({
    messages: Annotation<BaseMessage[]>(),
    error: Annotation<{
        occurred: boolean;
        message?: string;
        node?: string;
    } | undefined>(),
    retryCount: Annotation<number>(),
});

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const model = new ChatOpenAI({ model: "gpt-4o" });

// Logger abstraction with levels
type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVEL: LogLevel = process.env.DEBUG === "true" ? "debug" : "info";

const logger = {
    debug: (...args: any[]) => {
        if (LOG_LEVEL === "debug") {
            console.log("[DEBUG]", ...args);
        }
    },
    info: (...args: any[]) => {
        if (["debug", "info"].includes(LOG_LEVEL)) {
            console.log("[INFO]", ...args);
        }
    },
    warn: (...args: any[]) => {
        if (["debug", "info", "warn"].includes(LOG_LEVEL)) {
            console.warn("[WARN]", ...args);
        }
    },
    error: (...args: any[]) => {
        console.error("[ERROR]", ...args);
    },
};

// Helper function to get message content safely
const getMessageContent = (messages: BaseMessage[]): string => {
    const lastMessage = messages.at(-1);
    if (!lastMessage) return "";
    return typeof lastMessage.content === 'string' 
        ? lastMessage.content 
        : String(lastMessage.content || "");
};

// Helper function to generate LLM messages
async function generateMessage(prompt: string): Promise<AIMessage> {
    try {
        const response = await model.invoke([new HumanMessage(prompt)]);
        return response as AIMessage;
    } catch (error) {
        logger.error("LLM invocation failed:", error);
        throw error;
    }
}

// Track attempts to demonstrate retries
let attemptCount = 0;

// Simulate a risky operation that fails initially, then succeeds
const riskyOperation = async (attemptNumber: number): Promise<string> => {
    attemptCount++;
    logger.debug(`  Attempt ${attemptNumber}: Calling risky operation...`);
    
    // Fail first 2 attempts, succeed on 3rd (demonstrates retry working)
    if (attemptNumber <= 2) {
        logger.debug(`  Attempt ${attemptNumber}: Failed with network error`);
        throw new Error(`Network error on attempt ${attemptNumber}`);
    }
    
    logger.debug(`  Attempt ${attemptNumber}: Success!`);
    return `Operation succeeded on attempt ${attemptNumber}`;
};

// Create a version that always fails
const alwaysFailingOperation = async (attemptNumber: number): Promise<string> => {
    attemptCount++;
    logger.debug(`  Attempt ${attemptNumber}: Calling risky operation...`);
    logger.debug(`  Attempt ${attemptNumber}: Failed with network error`);
    throw new Error(`Network error on attempt ${attemptNumber}`);
};

// Factory function to create process node with parameterized operation
const makeProcessNode = (
    operation: (attempt: number) => Promise<string>,
    nodeName: string = "processWithRetry"
): GraphNode<typeof AgentState> => {
    return async (state: State): Promise<Update> => {
        const maxRetries = 3;
        const currentRetry = state.retryCount || 0;

        logger.info(`[${nodeName}] Current retry count: ${currentRetry}/${maxRetries}`);

        if (currentRetry >= maxRetries) {
            logger.warn(`[${nodeName}] Max retries (${maxRetries}) exceeded, giving up`);
            return {
                error: {
                    occurred: true,
                    message: `Max retries (${maxRetries}) exceeded`,
                    node: nodeName
                },
                // Keep retry count for logging/analytics
                retryCount: currentRetry
            };
        }

        try {
            const result = await operation(currentRetry + 1);
            logger.info(`[${nodeName}] Success! Result: ${result}`);
            
            const response = await generateMessage(
                `The operation succeeded: ${result}. Respond briefly with a success message.`
            );
            
            return {
                messages: [response],
                error: null,
                // Keep final retry count for analytics
                retryCount: currentRetry
            };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Unknown error";
            logger.warn(`[${nodeName}] Error caught: ${errorMessage}`);
            logger.info(`[${nodeName}] Will retry (attempt ${currentRetry + 1}/${maxRetries})...`);
            
            // Wait before retry (exponential backoff)
            const delay = 500 * (currentRetry + 1); // 500ms, 1000ms, 1500ms
            logger.debug(`[${nodeName}] Waiting ${delay}ms before retry...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            
            return {
                retryCount: currentRetry + 1,
                error: {
                    occurred: true,
                    message: `Attempt ${currentRetry + 1} failed: ${errorMessage}`,
                    node: nodeName
                }
            };
        }
    };
};

// Create nodes using the factory
const processWithRetry = makeProcessNode(riskyOperation, "processWithRetry");
const processWithRetryFailing = makeProcessNode(alwaysFailingOperation, "processWithRetryFailing");

// Error handling node
const handleError: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const errorMsg = state.error?.message || "Unknown error";
    logger.info(`[handleError] Handling error: ${errorMsg}`);
    
    try {
        const response = await generateMessage(
            `An error occurred after all retries: ${errorMsg}. Provide a helpful, friendly message to the user explaining what happened.`
        );
        
        logger.info(`[handleError] Generated error message for user`);
        return {
            messages: [response],
            error: null
        };
    } catch (error) {
        // Even error handling can fail - provide fallback
        logger.error(`[handleError] LLM call failed, using fallback message`);
        return {
            messages: [new AIMessage(`I encountered an error: ${errorMsg}. Please try again later.`)],
            error: null
        };
    }
};

// Router: retry if error occurred and retries remaining, otherwise handle error
// This ensures we always eventually reach END
const routeOnError = (state: State): "process" | "handle_error" | typeof END => {
    if (state.error?.occurred) {
        const retryCount = state.retryCount || 0;
        const maxRetries = 3;
        
        // Safety check: ensure we never loop infinitely
        if (retryCount < maxRetries) {
            logger.debug(`[router] Error occurred, retrying (${retryCount}/${maxRetries})...`);
            return "process"; // Retry
        }
        // retryCount >= maxRetries, so route to error handler
        logger.info(`[router] Max retries reached, routing to error handler`);
        return "handle_error"; // Give up and handle error
    }
    // No error, success
    logger.debug(`[router] Success, routing to END`);
    return END; // Success
};

const graph = new StateGraph(AgentState)
    .addNode("process", processWithRetry)
    .addNode("handle_error", handleError)
    .addEdge(START, "process")
    .addConditionalEdges("process", routeOnError, {
        "process": "process", // Loop back to retry
        "handle_error": "handle_error",
        [END]: END,
    })
    .addEdge("handle_error", END)
    .compile();

// Save the graph visualization
await saveGraphVisualization(graph, "error-handling");

// Test the graph
console.log("=".repeat(60));
console.log("Testing error handling with retries");
console.log("=".repeat(60));
console.log("\nThis example demonstrates:");
console.log("- Operation fails on first 2 attempts");
console.log("- Retry logic with exponential backoff");
console.log("- Success on 3rd attempt");
console.log("- Error handling if all retries fail\n");

attemptCount = 0; // Reset for this test

const output = await graph.invoke({
    messages: [new HumanMessage("Test error handling")],
    retryCount: 0,
});

console.log("\n" + "=".repeat(60));
console.log("Final Results:");
console.log("=".repeat(60));

const content = getMessageContent(output.messages);
console.log("\nFinal response:", content);
console.log("\nTotal attempts made:", attemptCount);
console.log("Final retry count:", output.retryCount);
console.log("Error occurred:", output.error?.occurred || false);

// Test scenario 2: Show what happens when all retries fail
console.log("\n" + "=".repeat(60));
console.log("Test Scenario 2: All retries fail");
console.log("=".repeat(60));
console.log("\nThis example demonstrates:");
console.log("- Operation fails on all attempts");
console.log("- Retry logic attempts 3 times");
console.log("- Error handler is called after max retries");
console.log("- User gets a helpful error message\n");

attemptCount = 0;

const graphFailing = new StateGraph(AgentState)
    .addNode("process", processWithRetryFailing)
    .addNode("handle_error", handleError)
    .addEdge(START, "process")
    .addConditionalEdges("process", routeOnError, {
        "process": "process",
        "handle_error": "handle_error",
        [END]: END,
    })
    .addEdge("handle_error", END)
    .compile();

const output2 = await graphFailing.invoke({
    messages: [new HumanMessage("Test error handling - all retries fail")],
    retryCount: 0,
});

console.log("\n" + "=".repeat(60));
console.log("Final Results (All Retries Failed):");
console.log("=".repeat(60));

const content2 = getMessageContent(output2.messages);
console.log("\nFinal response:", content2);
console.log("\nTotal attempts made:", attemptCount);
console.log("Final retry count:", output2.retryCount);
console.log("Error occurred:", output2.error?.occurred || false);
console.log("\n" + "=".repeat(60));
