# Human-in-the-Loop Feedback

So far, your agents have run autonomously from start to finish. In this lesson, you'll learn how to integrate **human feedback** into your agents - pausing execution to get approval, edits, or decisions from a human before continuing.

---

## What you'll learn

### 1. Understand human-in-the-loop patterns
You'll learn why and when to pause agent execution to get human input - for approval, corrections, or decision-making.

### 2. Create nodes that request feedback
You'll write nodes that pause execution and wait for human input before proceeding.

### 3. Handle different types of feedback
You'll process approval, rejection, and edit feedback, routing the agent accordingly.

### 4. Build feedback loops
You'll create graphs that can loop back to regenerate or revise based on human feedback.

### 5. Use state to track feedback status
You'll extend your state schema to track whether feedback is needed and what the feedback was.

---

## The main goal

Learn how to **integrate human feedback** into your LangGraph agents - creating workflows where humans can review, approve, or modify agent outputs before they're finalized.

---

> **Tip:** Human-in-the-loop is essential for production AI systems. It lets you catch errors, ensure quality, and maintain control over important decisions before they're executed.

## What is human-in-the-loop?

Human-in-the-loop (HITL) is a pattern where an agent pauses execution to request input from a human. Common use cases:

- **Approval workflows** - Agent generates a draft, human approves or rejects it
- **Quality control** - Human reviews output before it's sent to users
- **Corrections** - Human can edit or provide corrections that the agent incorporates
- **Decision points** - Agent asks human to make a decision when uncertain

The key is that the agent **pauses** and **waits** for human input before continuing.

---

## Extending state for feedback

To support human feedback, we extend the state with feedback-related fields:

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";
import * as z from "zod";

const AgentState = new StateSchema({
    messages: MessagesValue,
    needsApproval: z.boolean().optional(),
    humanFeedback: z.string().optional(),
});
```

We add:
- `needsApproval` - A flag indicating if we're waiting for human approval
- `humanFeedback` - Stores the human's feedback (e.g., "approved", "rejected", or edit text)

---

## Creating the draft generation node

First, we create a node that generates a draft response:

```ts
import { GraphNode } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({ model: "gpt-4o" });

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const generateDraft: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const response = await model.invoke(state.messages);
    return {
        messages: [response],
        needsApproval: true,  // Flag that we need human approval
    };
};
```

This node:
1. Calls the LLM to generate a response
2. Adds the response to messages
3. Sets `needsApproval: true` to indicate we need human review

---

## Creating the approval request node

Next, we create a node that requests human feedback:

```ts
import * as readline from "readline";
import { HumanMessage } from "@langchain/core/messages";

const requestApproval: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    const lastMessage = state.messages[state.messages.length - 1];
    console.log("\n=== AI Draft ===");
    console.log(lastMessage.content);
    console.log("================\n");

    // Pause and wait for human input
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
                    humanFeedback: "approved",
                    needsApproval: false,
                });
            }
        });
    });
};
```

This node:
1. Displays the draft to the human
2. Prompts for feedback (yes/no/edit)
3. Waits for input (using Promise with readline)
4. Returns the feedback in state

---

## Processing feedback

We create a node that handles different types of feedback:

```ts
const processFeedback: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    if (state.humanFeedback === "approved") {
        // Approved - keep the draft as-is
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
        // Edit feedback - use the human's edited version
        const editedMessage = new AIMessage(state.humanFeedback || "");
        return {
            messages: [editedMessage],
            needsApproval: false,
        };
    }
};
```

This handles three cases:
1. **Approved** - No changes needed, continue
2. **Rejected** - Regenerate the response and request approval again
3. **Edit** - Use the human's edited version

---

## Creating the routers

We need routers that check the feedback status at different points:

```ts
// Router for after approval: always process feedback if it exists
const checkAfterApproval: (state: State) => "process_feedback" | typeof END = (state: State) => {
    // After approval node, if there's feedback, process it; otherwise we're done
    return state.humanFeedback ? "process_feedback" : END;
};

// Router for after process_feedback: check if we need approval again (if regenerated)
const checkAfterProcess: (state: State) => "approval" | typeof END = (state: State) => {
    return state.needsApproval ? "approval" : END;
};
```

These routers:
1. After approval: If there's feedback, route to process_feedback; otherwise END
2. After process_feedback: If needsApproval is true (regenerated), route back to approval; otherwise END

---

## Building the feedback graph

Now we wire everything together:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("generate", generateDraft)
    .addNode("approval", requestApproval)
    .addNode("process_feedback", processFeedback)
    .addEdge(START, "generate")
    .addEdge("generate", "approval")  // Always go to approval after generate
    .addConditionalEdges("approval", checkAfterApproval, {
        "process_feedback": "process_feedback",
        [END]: END,
    })
    .addConditionalEdges("process_feedback", checkAfterProcess, {
        "approval": "approval",  // If regenerated, need approval again
        [END]: END,
    })
    .compile();
```

The flow:
```
START → generate → [checkApproval?]
                    ↓ (needsApproval)
                  approval → [checkApproval?]
                              ↓ (has feedback)
                            process_feedback → [checkApproval?]
                                              ↓ (if rejected, back to approval)
                                              ↓ (if approved/edited, END)
                                             END
```

Key points:
- `generate` creates a draft and sets `needsApproval: true`, then always goes to `approval` via a direct edge
- `approval` requests human input
- `process_feedback` handles the feedback
- If rejected, it loops back to `approval` (via `generate`)

---

## Complete example

[human-feedback-agent.ts](../examples/human-feedback-agent.ts)

---

## Run the example

To run this example, use:

```bash
npm run example -- human-feedback
```

This will execute the `human-feedback-agent.ts` script. Make sure you have your `OPENAI_API_KEY` set in your `.env` file first. The script will pause and wait for your input.

---

## How it works step by step

Let's trace through an example:

1. **User asks**: "Write a short introduction about TypeScript"
2. **Generate node**: Creates a draft response, sets `needsApproval: true`
3. **Direct edge**: Always routes to "approval" (since generate always needs approval)
4. **Approval node**: Displays draft, prompts: "Approve this response? (yes/no/edit):"
5. **Human responds**: "no"
6. **State updated**: `humanFeedback: "rejected"`, `needsApproval: false`
7. **Router checks**: Sees feedback that needs processing, routes to "process_feedback"
8. **Process feedback**: Sees "rejected", asks model to regenerate
9. **Generate again**: New draft created, `needsApproval: true` again
10. **Back to approval**: Human sees new draft, can approve/reject/edit
11. **Human approves**: "yes"
12. **Process feedback**: Sees "approved", no changes needed
13. **Router checks**: No approval needed, no feedback to process, END
14. **Done**: Final response returned

---

## Key patterns

### Pattern 1: Simple approval
```ts
const requestApproval = async (state: State) => {
    // Show draft
    // Get yes/no
    return { humanFeedback: "approved" | "rejected" };
};
```

### Pattern 2: Approval with edits
```ts
const requestApproval = async (state: State) => {
    // Show draft
    // Get yes/no/edit
    // If edit, return edited text
    return { humanFeedback: "approved" | "rejected" | editedText };
};
```

### Pattern 3: Multiple approval stages
```ts
const AgentState = new StateSchema({
    messages: MessagesValue,
    needsApproval: z.boolean().optional(),
    approvalStage: z.enum(["content", "tone", "final"]).optional(),
});
```

You can track which stage needs approval and route accordingly.

---

## Handling async input

The key to human-in-the-loop is making nodes **wait** for input. We use Promises with readline:

```ts
const requestApproval: GraphNode<typeof AgentState> = async (state: State) => {
    return new Promise((resolve) => {
        // Show prompt
        rl.once("line", (input) => {
            // Process input
            resolve({ humanFeedback: input });
        });
    });
};
```

The node returns a Promise that resolves when the human provides input. This pauses graph execution until input is received.

---

## Real-world considerations

### 1. Timeouts
In production, you might want timeouts:

```ts
const requestApproval = async (state: State) => {
    return Promise.race([
        waitForInput(),
        timeoutAfter(30000),  // 30 second timeout
    ]);
};
```

### 2. Web interfaces
Instead of readline, you'd use:
- HTTP endpoints to receive feedback
- WebSockets for real-time updates
- Database to store pending approvals

### 3. Checkpoints
For long-running agents, use checkpoints to save state:

```ts
const graph = new StateGraph(AgentState)
    // ... nodes ...
    .compile({ checkpointer: new MemorySaver() });
```

This allows resuming after the agent pauses for human input.

---

## Common use cases

### Use case 1: Content moderation
Agent generates content, human reviews before publishing:

```ts
const moderateContent: GraphNode<typeof AgentState> = async (state: State) => {
    // Check if content needs moderation
    if (needsModeration(state.content)) {
        return { needsApproval: true };
    }
    return { needsApproval: false };
};
```

### Use case 2: Financial approvals
Agent suggests a transaction, human must approve:

```ts
const requestTransactionApproval: GraphNode<typeof AgentState> = async (state: State) => {
    console.log(`Approve transaction: ${state.amount} to ${state.recipient}?`);
    // Wait for approval
    return { humanFeedback: await getApproval() };
};
```

### Use case 3: Draft revisions
Agent writes a draft, human can request revisions:

```ts
const processFeedback: GraphNode<typeof AgentState> = async (state: State) => {
    if (state.humanFeedback.startsWith("revise:")) {
        const revisionRequest = state.humanFeedback.substring(7);
        // Ask model to revise based on feedback
        return { needsApproval: true };
    }
};
```

---

## Key takeaways

1. **Human-in-the-loop pauses execution** - Nodes wait for human input before continuing
2. **State tracks feedback status** - Use flags like `needsApproval` and `humanFeedback`
3. **Routers check feedback state** - Conditional edges route based on feedback status
4. **Feedback can trigger loops** - Rejected feedback can loop back to regeneration
5. **Promises handle async input** - Use Promises to wait for human input
6. **Multiple feedback types** - Support approval, rejection, and edits
7. **Production needs timeouts** - Add timeouts and proper error handling

---

**Next lesson:** [Lesson 11: Basic RAG](./11-rag-basic.md)

> **Next step:** Try adding more feedback options, or create a multi-stage approval process. You can also experiment with different ways to present drafts to humans (formatted output, summaries, etc.).