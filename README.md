# LangGraph Course

A hands-on introduction to building AI agents with LangGraph. Learn the fundamentals and build progressively more complex applications.

## Table of Contents

- [What is LangGraph?](#what-is-langgraph)
- [Quick Start](#quick-start)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
- [Course Structure](#course-structure)
- [Running Examples](#running-examples)
- [Learning Path](#learning-path)
- [Project Structure](#project-structure)
- [Troubleshooting](#troubleshooting)

## What is LangGraph?

LangGraph is a library for building stateful, multi-actor applications with LLMs. It extends LangChain with:

- **Stateful graphs** - Maintain state across multiple steps
- **Cycles and loops** - Support iterative workflows
- **Human-in-the-loop** - Pause execution for human input
- **Conditional routing** - Make decisions based on state
- **Tool integration** - Give LLMs access to external functions

Think of LangGraph as a way to build AI applications that can reason, act, and remember - not just respond to single prompts.

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install --legacy-peer-deps
   ```

2. **Set up environment:**
   ```bash
   cp env_example .env
   # Add your OPENAI_API_KEY to .env
   ```

3. **Read the overview:**
   Start with the [Course Overview](./lessons/course-overview.md) to understand the learning path.

4. **Begin learning:**
   Start with [Lesson 0: Fundamentals](./lessons/0-fundamentals.md) and proceed sequentially.

## Prerequisites

Before starting this course, you should have:

- **Basic TypeScript knowledge** - Understanding of functions, objects, async/await, and basic TypeScript syntax
- **Node.js installed** - Version 18 or higher (check with `node --version`)
- **OpenAI API key** - Required for lessons 6-12 that use LLMs. Get one at [platform.openai.com](https://platform.openai.com)
- **Text editor or IDE** - VS Code, WebStorm, or similar development environment
- **Terminal/Command line** - Basic familiarity with running commands and navigating directories

**No prior AI/ML experience required** - We'll explain concepts as we go. If you can write TypeScript functions, you're ready for this course.

## Installation & Setup

### 1. Install Dependencies

```bash
npm install --legacy-peer-deps
```

**Note:** The `--legacy-peer-deps` flag is required due to peer dependency conflicts between LangChain packages. This is safe and commonly needed for LangChain projects.

### 2. Configure Environment

1. Copy the example environment file:
   ```bash
   cp env_example .env
   ```

2. Add your OpenAI API key to `.env`:
   ```bash
   OPENAI_API_KEY=your-api-key-here
   ```

### 3. Verify Installation

Run a simple example to verify everything works:
```bash
npm run example -- hello-world
```

## Course Structure

The course consists of 12 lessons, organized into three main sections that progressively build complexity:

### Part 1: Fundamentals (Lessons 0-2)
**Goal:** Understand core concepts and build your first graphs  

- **[Lesson 0: Fundamentals](./lessons/0-fundamentals.md)** - Core concepts: What LangGraph is, StateSchema, MessagesValue, state management, graph compilation
- **[Lesson 1: Hello World](./lessons/1-hello-world.md)** - Your first working graph (great starting point for beginners!)
- **[Lesson 2: Handling Multiple Inputs](./lessons/2-handling-multiple-inputs.md)** - Working with complex state structures

> **💡 Tip for beginners:** You can start with Lesson 1 to learn by doing, then come back to Lesson 0 for deeper understanding of the concepts.

### Part 2: Graph Patterns (Lessons 3-5)
**Goal:** Learn different graph patterns and control flow  

- **[Lesson 3: Sequential Graph](./lessons/3-sequential-graph.md)** - Multi-step workflows
- **[Lesson 4: Conditional Graph](./lessons/4-conditional-graph.md)** - Decision-making and branching
- **[Lesson 5: Looping Graph](./lessons/5-looping-graph.md)** - Iterative processes and loops

### Part 3: Building Agents (Lessons 6-12)
**Goal:** Build real AI agents with increasing complexity  

- **[Lesson 6: Simple Bot](./lessons/6-simple-bot.md)** - Basic chatbot with LLM integration
- **[Lesson 7: Chat Bot](./lessons/7-chat-bot.md)** - Advanced conversation handling with memory
- **[Lesson 8: Tools Integration](./lessons/8-tools-integration.md)** - Giving your LLM access to functions
- **[Lesson 9: ReAct Agent](./lessons/9-react-agent.md)** - Reasoning and acting agents
- **[Lesson 10: Human Feedback](./lessons/10-human-feedback.md)** - Interactive agents with human approval
- **[Lesson 11: Basic RAG](./lessons/11-rag-basic.md)** - Document retrieval and question-answering
- **[Lesson 12: Error Handling](./lessons/12-error-handling.md)** - Error handling, retries, and recovery patterns

Each lesson includes:
- Clear explanations of concepts
- Working code examples
- Step-by-step walkthroughs
- Key takeaways
- Links to the next lesson

## Running Examples

Each lesson includes a working example. Run them using:

```bash
npm run example -- <example-name>
```

### Available Examples

| Example Name | Description |
|-------------|-------------|
| `hello-world` | Your first working graph |
| `multiple-inputs` | Working with complex state structures |
| `sequential-graph` | Multi-step workflows |
| `conditional-graph` | Decision-making and branching |
| `looping-graph` | Iterative processes and loops |
| `simple-bot` | Basic chatbot with LLM integration |
| `chat-bot` | Advanced conversation handling with memory |
| `tools` | Giving your LLM access to functions |
| `react-agent` | Reasoning and acting agents |
| `human-feedback-agent` | Interactive agents with human approval |
| `rag-basic` | Document retrieval and question-answering |
| `error-handling` | Error handling, retries, and recovery patterns |

### Example Usage

```bash
# Run the hello world example
npm run example -- hello-world

# Run the RAG example
npm run example -- rag-basic
```

## Learning Path

1. **Choose your starting point:**
   - **Learn by doing (recommended):** Start with [Lesson 1: Hello World](./lessons/1-hello-world.md) to see LangGraph in action immediately
   - **Learn concepts first:** Start with [Lesson 0: Fundamentals](./lessons/0-fundamentals.md) to understand the "why" before building
2. **Follow lessons sequentially** - Each lesson builds on the previous one
3. **Run the examples** - See the concepts in action with working code
4. **Experiment** - Modify examples to deepen your understanding
5. **Read the [Course Overview](./lessons/course-overview.md)** - Get a comprehensive understanding of the learning path

## Project Structure

```
langgraph-course/
├── examples/          # Working code examples for each lesson
├── lessons/           # Lesson markdown files with explanations
├── graphs/            # Visual graph representations
├── scripts/           # Utility scripts (e.g., run-example.ts)
├── utils/             # Helper utilities
├── pdfs/              # Sample PDFs for RAG examples
├── package.json       # Project dependencies and scripts
├── tsconfig.json      # TypeScript configuration
└── README.md          # This file
```

## Troubleshooting

### Installation Issues

**Problem:** `npm install` fails with peer dependency warnings  
**Solution:** Use `npm install --legacy-peer-deps` as shown in the installation instructions.

**Problem:** TypeScript errors when running examples  
**Solution:** Ensure you have TypeScript installed globally or run `npm install` to get dev dependencies.

### Runtime Issues

**Problem:** `OPENAI_API_KEY` not found error  
**Solution:** 
1. Ensure you've created a `.env` file from `env_example`
2. Verify your API key is correctly set in `.env`
3. Check that the key doesn't have extra spaces or quotes

**Problem:** Example script not found  
**Solution:** Ensure you're using the correct example name. Check the [Available Examples](#available-examples) table above.

**Problem:** Module not found errors  
**Solution:** Run `npm install --legacy-peer-deps` again to ensure all dependencies are installed.

### Getting Help

- Review the specific lesson markdown file for detailed explanations
- Check the [Course Overview](./lessons/course-overview.md) for context
- Ensure you're following lessons in order, as concepts build on each other

