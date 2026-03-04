# LangGraph Course Overview

Welcome to the LangGraph course! This course will teach you how to build sophisticated AI agents using LangGraph, a framework for building stateful, multi-actor applications with LLMs.

## Table of Contents

- [What is LangGraph?](#what-is-langgraph)
- [Course Objectives](#course-objectives)
- [Prerequisites](#prerequisites)
- [Course Structure](#course-structure)
- [Learning Path](#learning-path)
- [How to Use This Course](#how-to-use-this-course)
- [Lesson Breakdown](#lesson-breakdown)
- [What You'll Build](#what-youll-build)
- [Tools and Technologies](#tools-and-technologies)
- [Getting Help](#getting-help)
- [Next Steps](#next-steps)

---

## What is LangGraph?

LangGraph is a library for building stateful, multi-actor applications with LLMs. It extends LangChain with:

- **Stateful graphs** - Maintain state across multiple steps
- **Cycles and loops** - Support iterative workflows
- **Human-in-the-loop** - Pause execution for human input
- **Conditional routing** - Make decisions based on state
- **Tool integration** - Give LLMs access to external functions

Think of LangGraph as a way to build AI applications that can reason, act, and remember - not just respond to single prompts.

---

## Course Objectives

By the end of this course, you will be able to:

1. **Understand LangGraph fundamentals** - State management, nodes, edges, and graph compilation
2. **Build basic graphs** - Create simple workflows with sequential execution
3. **Add decision-making** - Use conditional edges to route based on state
4. **Create loops** - Build iterative processes that repeat until conditions are met
5. **Build chatbots** - Create conversational agents with memory
6. **Integrate tools** - Give your LLM access to external functions and APIs
7. **Build ReAct agents** - Create agents that reason and act in loops
8. **Add human feedback** - Build agents that pause for human approval
9. **Implement RAG** - Build question-answering systems with document retrieval
10. **Handle errors gracefully** - Implement error handling, retries, and recovery patterns

---

## Prerequisites

Before starting this course, you should have:

- **Basic TypeScript knowledge** - Understanding of functions, objects, async/await, and basic TypeScript syntax
- **Node.js installed** - Version 18 or higher (check with `node --version`)
- **OpenAI API key** - Required for lessons 6-12 that use LLMs. Get one at [platform.openai.com](https://platform.openai.com)
- **Text editor or IDE** - VS Code, WebStorm, or similar development environment
- **Terminal/Command line** - Basic familiarity with running commands and navigating directories

**No prior AI/ML experience required** - We'll explain concepts as we go. If you can write TypeScript functions, you're ready for this course.

---

## Course Structure

The course consists of **12 lessons** (including Lesson 0: Fundamentals), organized into three main sections that progressively build complexity:

### Part 1: Fundamentals (Lessons 0-2)
**Goal:** Understand core concepts and build your first graphs  

- **[Lesson 0: Fundamentals](./0-fundamentals.md)** - StateSchema, MessagesValue, state management, graph compilation
- **[Lesson 1: Hello World](./1-hello-world.md)** - Your first working graph
- **[Lesson 2: Handling Multiple Inputs](./2-handling-multiple-inputs.md)** - Working with complex state structures

### Part 2: Graph Patterns (Lessons 3-5)
**Goal:** Learn different graph patterns and control flow  

- **[Lesson 3: Sequential Graph](./3-sequential-graph.md)** - Multi-step workflows
- **[Lesson 4: Conditional Graph](./4-conditional-graph.md)** - Decision-making and branching
- **[Lesson 5: Looping Graph](./5-looping-graph.md)** - Iterative processes and loops

### Part 3: Building Agents (Lessons 6-12)
**Goal:** Build real AI agents with increasing complexity  

- **[Lesson 6: Simple Bot](./6-simple-bot.md)** - Basic chatbot with LLM integration
- **[Lesson 7: Chat Bot](./7-chat-bot.md)** - Advanced conversation handling with memory
- **[Lesson 8: Tools Integration](./8-tools-integration.md)** - Giving your LLM access to functions
- **[Lesson 9: ReAct Agent](./9-react-agent.md)** - Reasoning and acting agents
- **[Lesson 10: Human Feedback](./10-human-feedback.md)** - Interactive agents with human approval
- **[Lesson 11: Basic RAG](./11-rag-basic.md)** - Document retrieval and question-answering
- **[Lesson 12: Error Handling](./12-error-handling.md)** - Error handling, retries, and recovery patterns

---

## Learning Path

Follow this path for the best learning experience:

### Step 1: Setup 
1. Install dependencies: `npm install --legacy-peer-deps`
2. Copy `env_example` to `.env`
3. Add your `OPENAI_API_KEY` to `.env`

### Step 2: Fundamentals

**Option A: Learn by doing (Recommended for beginners)**
Start with **[Lesson 1: Hello World](./1-hello-world.md)** to build your first graph and see LangGraph in action. This hands-on approach helps concepts click faster.

**Option B: Learn concepts first**
Start with **[Lesson 0: Fundamentals](./0-fundamentals.md)** to understand core concepts before building. This gives you the "why" behind everything.

Then complete the other lesson to reinforce your understanding.

### Step 3: Core Patterns 
Work through **Lessons 2-5** sequentially. Each lesson builds on the previous one:
- Lesson 2: Multiple inputs and state management
- Lesson 3: Sequential execution
- Lesson 4: Conditional routing
- Lesson 5: Loops and iteration

### Step 4: Building Agents 
Complete **Lessons 6-12** to build increasingly sophisticated agents:
- Lessons 6-7: Chatbots
- Lessons 8-9: Tool-using agents
- Lesson 10: Human-in-the-loop
- Lesson 11: RAG systems
- Lesson 12: Error handling

### Step 5: Experiment and Extend
After completing the course:
- Modify examples to add features
- Combine patterns from different lessons
- Build your own projects
- Explore advanced topics (checkpointing, streaming, multi-agent systems)

---

## How to Use This Course

### For Each Lesson:

1. **Read the lesson** - Understand the concepts and patterns
2. **Study the code examples** - See how concepts are implemented
3. **Run the example** - Execute the code to see it in action
   ```bash
   npm run example -- <example-name>
   ```
4. **Experiment** - Modify the code to try variations
5. **Review key takeaways** - Make sure you understand the concepts
6. **Move to next lesson** - Follow the "Next lesson" link at the bottom

### Best Practices:

- **Don't skip lessons** - Each builds on previous concepts
- **Run every example** - Seeing code execute helps understanding
- **Experiment actively** - Modify code to see what happens
- **Take notes** - Write down patterns you find useful
- **Ask questions** - If something is unclear, review the lesson

---

## Lesson Breakdown

### Part 1: Fundamentals

#### [Lesson 0: Fundamentals](./0-fundamentals.md)
**What you'll learn:** Core concepts that underpin everything else
- What LangGraph is and why it exists
- StateSchema and state management
- MessagesValue and message handling
- State reducers and mergers
- Graph compilation and execution

**Key concept:** Understanding how state flows through graphs

> **Note for beginners:** This lesson explains the "why" behind LangGraph. If you prefer learning by doing, you can start with [Lesson 1: Hello World](./1-hello-world.md) and come back here when you want deeper understanding.

#### [Lesson 1: Hello World](./1-hello-world.md)
**What you'll learn:** Build your first graph
- Define state with StateSchema
- Create a simple node
- Wire up a basic graph
- Compile and run it

**Key concept:** Graphs are made of nodes connected by edges

#### [Lesson 2: Handling Multiple Inputs](./2-handling-multiple-inputs.md)
**What you'll learn:** Work with complex state
- Define multi-field state schemas
- Use Zod for type safety
- Nodes that process multiple fields
- Partial state updates

**Key concept:** State can hold any data structure

### Part 2: Graph Patterns

#### [Lesson 3: Sequential Graph](./3-sequential-graph.md)
**What you'll learn:** Multi-step workflows
- Connect multiple nodes in sequence
- Pass data between nodes
- Build up results step by step

**Key concept:** Nodes execute in order defined by edges

#### [Lesson 4: Conditional Graph](./4-conditional-graph.md)
**What you'll learn:** Decision-making in graphs
- Create conditional edges
- Write router functions
- Route to different nodes based on state
- Multiple paths through a graph

**Key concept:** Graphs can branch based on logic

#### [Lesson 5: Looping Graph](./5-looping-graph.md)
**What you'll learn:** Iterative processes
- Create loops in graphs
- Exit conditions
- Accumulate data across iterations
- Prevent infinite loops

**Key concept:** Graphs can loop until conditions are met

### Part 3: Building Agents

#### [Lesson 6: Simple Bot](./6-simple-bot.md)
**What you'll learn:** Basic chatbot
- Integrate LLMs with LangGraph
- Use ChatOpenAI
- Handle message types
- Simple question-answering

**Key concept:** LLMs are just nodes in your graph

#### [Lesson 7: Chat Bot](./7-chat-bot.md)
**What you'll learn:** Advanced conversation handling
- Maintain conversation history
- Multi-turn conversations
- Message persistence
- Logging conversations

**Key concept:** Memory is managed through state

#### [Lesson 8: Tools Integration](./8-tools-integration.md)
**What you'll learn:** Give LLMs tools
- Create tools with LangChain
- Bind tools to models
- Use ToolNode for execution
- Route between model and tools

**Key concept:** Tools extend LLM capabilities

#### [Lesson 9: ReAct Agent](./9-react-agent.md)
**What you'll learn:** Reasoning and acting agents
- Build ReAct loops
- Model reasons, acts, reasons again
- Multiple tool calls
- Loop until complete

**Key concept:** Agents can reason about tool use

#### [Lesson 10: Human Feedback](./10-human-feedback.md)
**What you'll learn:** Human-in-the-loop agents
- Pause execution for input
- Handle approval/rejection/edits
- Route based on feedback
- Regenerate on rejection

**Key concept:** Graphs can wait for human input

#### [Lesson 11: Basic RAG](./11-rag-basic.md)
**What you'll learn:** Document retrieval and Q&A
- Load and chunk documents
- Create embeddings
- Vector database setup
- Hybrid search (vector + keyword)
- Inject context into prompts

**Key concept:** RAG combines retrieval with generation

#### [Lesson 12: Error Handling](./12-error-handling.md)
**What you'll learn:** Robust error handling
- What happens when nodes fail
- Try-catch error handling
- Retry patterns with exponential backoff
- Error recovery flows
- Handling LLM API errors
- Graceful degradation

**Key concept:** Production apps need robust error handling

## What You'll Build

Throughout the course, you'll build progressively more sophisticated applications:

| Project Type             | Lessons | Description |
|--------------------------|---------|-------------|
| **Basic Graphs**         | 0-2 | Simple workflows with state management |
| **Decision Systems**     | 3-4 | Graphs that branch based on conditions |
| **Iterative Processors** | 5 | Loops that accumulate results |
| **Chatbots**             | 6-7 | Conversational agents with memory |
| **Tool-Using Agents**    | 8-9 | LLMs that can call functions and reason |
| **Interactive Agents**   | 10 | Systems that pause for human input |
| **RAG Systems**          | 11 | Question-answering over documents |
| **Error Handling**       | 12 | Error handling and recovery patterns |

Each project builds on previous concepts, giving you a complete toolkit for building production AI applications.

---

## Tools and Technologies

This course uses the following technologies:

| Technology | Purpose | Used In |
|-----------|---------|---------|
| **LangGraph** | Framework for building stateful AI applications | All lessons |
| **LangChain** | LLM application framework | Lessons 6-12 |
| **TypeScript** | Type-safe JavaScript | All lessons |
| **OpenAI API** | LLM access (GPT-4) | Lessons 6-12 |
| **Node.js** | JavaScript runtime | All lessons |
| **embedded-vector-db** | Vector database for RAG | Lesson 11 |
| **pdf-parse** | PDF document loading | Lesson 11 |
| **Zod** | Schema validation | Lessons 2+ |

All dependencies are included in `package.json` and will be installed with `npm install`.

---

## Getting Help

If you get stuck, try these steps in order:

1. **Review the lesson** - Concepts are explained step-by-step with examples
2. **Check the example code** - Working examples are provided in the `examples/` directory
3. **Read error messages carefully** - They often point directly to the issue
4. **Run the example** - Compare your code with the working example
5. **Experiment** - Try simplifying the code to isolate problems
6. **Review previous lessons** - Earlier concepts may be relevant
7. **Check the README** - The main README has troubleshooting tips

**Common issues:**
- **Module not found**: Run `npm install --legacy-peer-deps` again
- **API key errors**: Verify your `.env` file has `OPENAI_API_KEY` set correctly
- **TypeScript errors**: Ensure you're using the correct types from LangGraph

---

## Next Steps

Ready to start? Here's your recommended path:

### Start Here

1. **Complete setup** - Follow the [Installation & Setup](#learning-path) steps above
2. **Begin with [Lesson 0: Fundamentals](./0-fundamentals.md)** - Learn the core concepts that make everything else possible
3. **Follow lessons sequentially** - Each builds on the previous

### Alternative Path

If you prefer to jump right in with code:

**[Lesson 1: Hello World](./1-hello-world.md)** - Build your first graph (though we strongly recommend starting with Lesson 0 for better understanding).

---

## Course Completion

After completing all 12 lessons, you'll have:

**Understanding of LangGraph fundamentals** - State management, nodes, edges, and graph compilation  
**Experience building various graph patterns** - Sequential, conditional, and looping graphs  
**Ability to create chatbots and agents** - With memory and conversation handling  
**Knowledge of tool integration** - Giving LLMs access to external functions  
**Skills to build RAG systems** - Document retrieval and question-answering  
**Production-ready patterns** - Error handling, retries, and recovery  
**Foundation for advanced topics** - Checkpointing, streaming, multi-agent systems

### What's Next After the Course?

- **Build your own projects** - Apply what you've learned to real problems
- **Explore advanced topics** - Checkpointing, streaming, multi-agent systems
- **Join the community** - Share your projects and learn from others
- **Contribute** - Help improve this course or LangGraph itself

**Congratulations on starting your LangGraph journey!**
