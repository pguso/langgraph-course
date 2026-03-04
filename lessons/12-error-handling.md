# Error Handling

In real-world applications, things go wrong. APIs fail, networks timeout, data is invalid, and LLMs sometimes return errors. In this lesson, you'll learn how to handle errors gracefully in LangGraph - from simple try-catch blocks to retry patterns and error recovery strategies.

---

## What you'll learn

### 1. Understand what happens when nodes fail
Learn how LangGraph handles exceptions and what happens to your graph when a node throws an error.

### 2. Implement try-catch error handling
Wrap risky operations in try-catch blocks to handle errors gracefully within nodes.

### 3. Use error state management
Store error information in state so other nodes can respond appropriately.

### 4. Implement retry patterns
Add retry logic for transient failures like network timeouts or rate limits.

### 5. Build error recovery flows
Create conditional edges that route to error handling nodes when things go wrong.

### 6. Handle LLM errors gracefully
Deal with API failures, rate limits, and invalid responses from LLMs.

---

## The main goal

Learn how to **build robust LangGraph applications** that handle errors gracefully, retry failed operations, and recover from failures without crashing.

---

> **Tip:** Good error handling makes the difference between a prototype and a production-ready application. Users should never see unhandled exceptions - always catch errors and provide meaningful feedback.

## What happens when a node fails?

By default, if a node throws an error, the entire graph execution stops and the error propagates up. This means:

- The graph stops immediately
- No further nodes execute
- The error is thrown to the caller
- State is not updated (the failed node's update is discarded)

```ts
const riskyNode: GraphNode<typeof AgentState> = async (state: State) => {
    // If this throws, the graph stops here
    const result = await someRiskyOperation();
    return { result };
};

// If riskyNode throws, this never runs
const nextNode: GraphNode<typeof AgentState> = (state: State) => {
    // This node never executes if riskyNode fails
    return { processed: true };
};
```

This is why error handling is crucial - you need to catch errors and decide how to proceed.

---

## Basic error handling with try-catch

The simplest way to handle errors is with try-catch blocks inside your nodes:

```ts
import { GraphNode } from "@langchain/langgraph";
import { AIMessage } from "@langchain/core/messages";

const safeNode: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    try {
        // Risky operation that might fail
        const result = await someRiskyOperation();
        return { 
            messages: [new AIMessage(`Success: ${result}`)],
            error: null 
        };
    } catch (error) {
        // Handle the error gracefully
        console.error("Operation failed:", error);
        return {
            messages: [new AIMessage("Sorry, I encountered an error. Please try again.")],
            error: error instanceof Error ? error.message : "Unknown error"
        };
    }
};
```

Key points:
- Errors are caught and handled within the node
- The graph continues execution
- Error information can be stored in state
- User gets a friendly message instead of a crash

---

## Error state management

Store error information in state so other nodes can respond appropriately:

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";
import * as z from "zod";

const AgentState = new StateSchema({
    messages: MessagesValue,
    error: z.object({
        occurred: z.boolean(),
        message: z.string().optional(),
        node: z.string().optional(),
    }).optional(),
    retryCount: z.number().default(0),
});
```

Now nodes can check for errors and handle them:

```ts
const checkForErrors: GraphNode<typeof AgentState> = (state: State): Update => {
    if (state.error?.occurred) {
        // Handle error case
        return {
            messages: [new AIMessage(`Error in ${state.error.node}: ${state.error.message}`)],
        };
    }
    // Continue normal flow
    return {};
};
```

---

## Retry patterns

For transient failures (network timeouts, rate limits), implement retry logic:

### Pattern 1: Simple retry with exponential backoff

```ts
const retryOperation = async (
    operation: () => Promise<any>,
    maxRetries: number = 3,
    baseDelay: number = 1000
): Promise<any> => {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return await operation();
        } catch (error) {
            if (attempt === maxRetries - 1) {
                throw error; // Last attempt failed
            }
            // Exponential backoff: 1s, 2s, 4s...
            const delay = baseDelay * Math.pow(2, attempt);
            await new Promise(resolve => setTimeout(resolve, delay));
            console.log(`Retry attempt ${attempt + 1} after ${delay}ms`);
        }
    }
};

const retryNode: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    try {
        const result = await retryOperation(
            () => someRiskyOperation(),
            3,  // max retries
            1000 // base delay in ms
        );
        return { result, error: null };
    } catch (error) {
        return {
            error: {
                occurred: true,
                message: error instanceof Error ? error.message : "Operation failed after retries",
                node: "retryNode"
            }
        };
    }
};
```

### Pattern 2: Retry with state tracking

Track retry attempts in state:

```ts
const retryWithState: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const maxRetries = 3;
    const currentRetry = state.retryCount || 0;

    if (currentRetry >= maxRetries) {
        return {
            error: {
                occurred: true,
                message: "Max retries exceeded",
                node: "retryWithState"
            }
        };
    }

    try {
        const result = await someRiskyOperation();
        return { 
            result,
            retryCount: 0, // Reset on success
            error: null 
        };
    } catch (error) {
        // Increment retry count and try again
        return {
            retryCount: currentRetry + 1,
            error: {
                occurred: true,
                message: `Attempt ${currentRetry + 1} failed: ${error instanceof Error ? error.message : "Unknown error"}`,
                node: "retryWithState"
            }
        };
    }
};
```

---

## Error recovery flows

Create dedicated error handling nodes and route to them when errors occur:

```ts
import { StateSchema, MessagesValue, GraphNode, StateGraph, START, END } from "@langchain/langgraph";
import { AIMessage } from "@langchain/core/messages";
import * as z from "zod";

const AgentState = new StateSchema({
    messages: MessagesValue,
    error: z.object({
        occurred: z.boolean(),
        message: z.string().optional(),
    }).optional(),
});

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

// Main processing node
const processData: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    try {
        const result = await someRiskyOperation();
        return {
            messages: [new AIMessage(`Result: ${result}`)],
            error: null
        };
    } catch (error) {
        return {
            error: {
                occurred: true,
                message: error instanceof Error ? error.message : "Processing failed"
            }
        };
    }
};

// Error handling node
const handleError: GraphNode<typeof AgentState> = (state: State): Update => {
    const errorMsg = state.error?.message || "Unknown error";
    return {
        messages: [new AIMessage(`I encountered an error: ${errorMsg}. Let me try a different approach.`)],
        error: null // Clear error after handling
    };
};

// Router checks for errors
const routeOnError = (state: State): "handle_error" | typeof END => {
    return state.error?.occurred ? "handle_error" : END;
};

const graph = new StateGraph(AgentState)
    .addNode("process", processData)
    .addNode("handle_error", handleError)
    .addEdge(START, "process")
    .addConditionalEdges("process", routeOnError, {
        "handle_error": "handle_error",
        [END]: END,
    })
    .addEdge("handle_error", END)
    .compile();
```

Flow:
- If `process` succeeds: goes to END
- If `process` fails: routes to `handle_error`, then END

---

## Handling LLM errors

LLM APIs can fail for various reasons. Handle them gracefully:

### Pattern 1: API errors and rate limits

```ts
import { ChatOpenAI } from "@langchain/openai";
import { AIMessage } from "@langchain/core/messages";

const model = new ChatOpenAI({ model: "gpt-4o" });

const callLLMWithRetry: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const maxRetries = 3;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const response = await model.invoke(state.messages);
            return { 
                messages: [response],
                error: null 
            };
        } catch (error: any) {
            // Check for rate limit errors
            if (error?.status === 429) {
                if (attempt < maxRetries - 1) {
                    // Wait longer for rate limits
                    const delay = (attempt + 1) * 2000; // 2s, 4s, 6s
                    console.log(`Rate limited, waiting ${delay}ms before retry`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue;
                }
            }
            
            // Check for other API errors
            if (error?.status >= 500) {
                // Server error - retry
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                    continue;
                }
            }
            
            // Non-retryable error or max retries reached
            return {
                error: {
                    occurred: true,
                    message: `LLM call failed: ${error?.message || "Unknown error"}`,
                },
                messages: [new AIMessage("I'm having trouble connecting to the AI service. Please try again later.")]
            };
        }
    }
    
    // Should never reach here, but TypeScript needs it
    return {
        error: { occurred: true, message: "Max retries exceeded" }
    };
};
```

### Pattern 2: Invalid responses

Sometimes LLMs return invalid data. Validate and handle:

```ts
const validateAndProcess: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    try {
        const response = await model.invoke(state.messages);
        
        // Validate response
        if (!response || !response.content) {
            throw new Error("Invalid response from LLM");
        }
        
        // Check for error indicators in content
        const content = typeof response.content === 'string' 
            ? response.content 
            : String(response.content);
            
        if (content.toLowerCase().includes('error') && content.toLowerCase().includes('cannot')) {
            // LLM returned an error message
            return {
                error: {
                    occurred: true,
                    message: "LLM could not process the request",
                },
                messages: [new AIMessage("I'm having trouble understanding your request. Could you rephrase it?")]
            };
        }
        
        return { messages: [response], error: null };
    } catch (error) {
        return {
            error: {
                occurred: true,
                message: error instanceof Error ? error.message : "Validation failed",
            }
        };
    }
};
```

---

## Graceful degradation

When critical operations fail, provide fallback behavior:

```ts
const processWithFallback: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    try {
        // Try primary method
        const result = await primaryOperation();
        return { result, method: "primary" };
    } catch (error) {
        console.warn("Primary method failed, trying fallback:", error);
        
        try {
            // Fallback to simpler method
            const fallbackResult = await fallbackOperation();
            return { 
                result: fallbackResult, 
                method: "fallback",
                error: {
                    occurred: true,
                    message: "Used fallback method due to primary failure"
                }
            };
        } catch (fallbackError) {
            // Both methods failed
            return {
                error: {
                    occurred: true,
                    message: "All processing methods failed",
                },
                result: null
            };
        }
    }
};
```

---

## Complete example

Here's a complete example showing error handling, retries, and error recovery:

```ts
import {
    StateSchema,
    MessagesValue,
    GraphNode,
    StateGraph,
    START,
    END,
} from "@langchain/langgraph";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import * as z from "zod";
import 'dotenv/config';

const AgentState = new StateSchema({
    messages: MessagesValue,
    error: z.object({
        occurred: z.boolean(),
        message: z.string().optional(),
        node: z.string().optional(),
    }).optional(),
    retryCount: z.number().default(0),
});

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const model = new ChatOpenAI({ model: "gpt-4o" });

// Simulate a risky operation that might fail
const riskyOperation = async (): Promise<string> => {
    // Simulate 30% failure rate
    if (Math.random() < 0.3) {
        throw new Error("Simulated network error");
    }
    return "Operation succeeded";
};

// Node with retry logic
const processWithRetry: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const maxRetries = 3;
    const currentRetry = state.retryCount || 0;

    if (currentRetry >= maxRetries) {
        return {
            error: {
                occurred: true,
                message: "Max retries exceeded",
                node: "processWithRetry"
            },
            retryCount: 0
        };
    }

    try {
        const result = await riskyOperation();
        return {
            messages: [new AIMessage(`Success: ${result}`)],
            error: null,
            retryCount: 0
        };
    } catch (error) {
        console.log(`Attempt ${currentRetry + 1} failed, retrying...`);
        
        // Wait before retry (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, 1000 * (currentRetry + 1)));
        
        return {
            retryCount: currentRetry + 1,
            error: {
                occurred: true,
                message: `Attempt ${currentRetry + 1} failed: ${error instanceof Error ? error.message : "Unknown error"}`,
                node: "processWithRetry"
            }
        };
    }
};

// Error handling node
const handleError: GraphNode<typeof AgentState> = (state: State): Update => {
    const errorMsg = state.error?.message || "Unknown error";
    return {
        messages: [new AIMessage(`I encountered an error: ${errorMsg}. Let me try a simpler approach.`)],
        error: null
    };
};

// Router: retry if error occurred and retries remaining, otherwise handle error
const routeOnError = (state: State): "process" | "handle_error" | typeof END => {
    if (state.error?.occurred) {
        const retryCount = state.retryCount || 0;
        if (retryCount < 3) {
            return "process"; // Retry
        }
        return "handle_error"; // Give up and handle error
    }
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

// Test the graph
const output = await graph.invoke({
    messages: [new HumanMessage("Test error handling")],
    retryCount: 0,
});

console.log(output.messages[output.messages.length - 1].content);
```

---

## Run the example

To run this example, use:

```bash
npm run example -- error-handling
```

This will execute the `error-handling.ts` script. Make sure you have your `OPENAI_API_KEY` set in your `.env` file first.

---

## Common error patterns

### Pattern 1: Timeout handling

```ts
const withTimeout = async <T>(
    operation: Promise<T>,
    timeoutMs: number
): Promise<T> => {
    return Promise.race([
        operation,
        new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error("Operation timed out")), timeoutMs)
        )
    ]);
};

const timeoutNode: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    try {
        const result = await withTimeout(
            someSlowOperation(),
            5000 // 5 second timeout
        );
        return { result };
    } catch (error) {
        return {
            error: {
                occurred: true,
                message: error instanceof Error ? error.message : "Timeout",
            }
        };
    }
};
```

### Pattern 2: Circuit breaker

Prevent cascading failures by stopping requests after too many failures:

```ts
class CircuitBreaker {
    private failures = 0;
    private lastFailureTime = 0;
    private state: "closed" | "open" | "half-open" = "closed";
    
    constructor(
        private threshold = 5,
        private timeout = 60000 // 1 minute
    ) {}
    
    async execute<T>(operation: () => Promise<T>): Promise<T> {
        if (this.state === "open") {
            if (Date.now() - this.lastFailureTime > this.timeout) {
                this.state = "half-open";
            } else {
                throw new Error("Circuit breaker is open");
            }
        }
        
        try {
            const result = await operation();
            this.failures = 0;
            this.state = "closed";
            return result;
        } catch (error) {
            this.failures++;
            this.lastFailureTime = Date.now();
            if (this.failures >= this.threshold) {
                this.state = "open";
            }
            throw error;
        }
    }
}

const breaker = new CircuitBreaker();

const circuitBreakerNode: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    try {
        const result = await breaker.execute(() => someRiskyOperation());
        return { result };
    } catch (error) {
        return {
            error: {
                occurred: true,
                message: error instanceof Error ? error.message : "Circuit breaker open",
            }
        };
    }
};
```

### Pattern 3: Validation errors

Validate inputs before processing:

```ts
const validateInput: GraphNode<typeof AgentState> = (state: State): Update => {
    const lastMessage = state.messages[state.messages.length - 1];
    const content = typeof lastMessage?.content === 'string' 
        ? lastMessage.content 
        : String(lastMessage?.content || '');
    
    if (!content || content.trim().length === 0) {
        return {
            error: {
                occurred: true,
                message: "Empty input provided",
            },
            messages: [new AIMessage("Please provide a valid input.")]
        };
    }
    
    if (content.length > 1000) {
        return {
            error: {
                occurred: true,
                message: "Input too long",
            },
            messages: [new AIMessage("Your input is too long. Please keep it under 1000 characters.")]
        };
    }
    
    return {}; // Valid, continue
};
```

---

## Best practices

### 1. Always catch errors in async operations
```ts
// Good
const node: GraphNode<typeof AgentState> = async (state: State) => {
    try {
        return await riskyOperation();
    } catch (error) {
        return { error: { occurred: true, message: "..." } };
    }
};

// Bad - unhandled error crashes the graph
const node: GraphNode<typeof AgentState> = async (state: State) => {
    return await riskyOperation(); // Can throw!
};
```

### 2. Provide meaningful error messages
```ts
// Good
catch (error) {
    return {
        error: {
            occurred: true,
            message: `Failed to process request: ${error instanceof Error ? error.message : "Unknown error"}`,
        }
    };
}

// Bad
catch (error) {
    return { error: { occurred: true } }; // No message!
}
```

### 3. Log errors for debugging
```ts
catch (error) {
    console.error("Node failed:", error);
    // Also return user-friendly message
    return { error: { occurred: true, message: "..." } };
}
```

### 4. Reset error state after handling
```ts
const handleError: GraphNode<typeof AgentState> = (state: State) => {
    // Handle error...
    return {
        error: null, // Clear error state
        // ... other updates
    };
};
```

### 5. Use retries for transient failures only
Don't retry on validation errors or permanent failures:
```ts
catch (error) {
    if (error instanceof ValidationError) {
        // Don't retry - user needs to fix input
        return { error: { occurred: true, message: "Invalid input" } };
    }
    // Retry for network/timeout errors
    return { retryCount: (state.retryCount || 0) + 1 };
}
```

---

## Key takeaways

1. **Nodes that throw stop the graph** - Always catch errors in nodes
2. **Store errors in state** - Let other nodes respond to errors
3. **Retry transient failures** - Network errors, rate limits, timeouts
4. **Don't retry permanent failures** - Validation errors, authentication failures
5. **Use exponential backoff** - Wait longer between retries
6. **Provide fallbacks** - Graceful degradation when possible
7. **Log errors** - Help with debugging while keeping user messages friendly
8. **Clear error state** - Reset after handling to prevent stale errors
9. **Validate inputs** - Catch errors early before processing
10. **Use circuit breakers** - Prevent cascading failures

---

## Common issues and solutions

### Issue 1: Graph stops on error
**Solution:** Wrap risky operations in try-catch blocks

### Issue 2: Infinite retry loops
**Solution:** Track retry count in state and limit max retries

### Issue 3: Rate limit errors
**Solution:** Implement exponential backoff and respect rate limits

### Issue 4: Stale error state
**Solution:** Clear error state after handling in error recovery nodes

### Issue 5: Unhelpful error messages
**Solution:** Provide user-friendly messages while logging technical details

---

**Congratulations!** You've completed the LangGraph course. You now have the knowledge to build sophisticated, production-ready AI agents with LangGraph. Consider reviewing earlier lessons or exploring advanced topics like checkpointing, streaming, and multi-agent systems.
