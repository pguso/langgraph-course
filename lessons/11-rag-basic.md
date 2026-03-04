# Basic RAG with Document Retrieval

So far, your agents have relied on the LLM's built-in knowledge. In this lesson, you'll learn how to give your agent access to **external documents** using RAG (Retrieval-Augmented Generation) - loading PDFs, chunking them, storing them in a vector database, and retrieving relevant information to answer questions.

---

## What you'll learn

### 1. Load and chunk documents
You'll learn how to load PDF documents and split them into smaller chunks that can be efficiently searched and retrieved.

### 2. Create embeddings and store in a vector database
You'll convert document chunks into vector embeddings and store them in a vector database for semantic search.

### 3. Retrieve relevant chunks based on user queries
You'll query the vector database to find the most relevant document chunks for a user's question.

### 4. Inject retrieved context into LLM prompts
You'll combine retrieved documents with the user's question to give the LLM the context it needs to answer accurately.

### 5. Build a RAG pipeline in a graph
You'll wire up a complete RAG system using LangGraph nodes - retrieval, context injection, and response generation.

### 6. Create an interactive Q&A interface
You'll build a command-line interface where users can ask questions and follow-up questions, with the agent maintaining conversation context.

---

## The main goal

Learn how to build a **RAG (Retrieval-Augmented Generation) system** that can answer questions about documents by retrieving relevant information and using it to generate accurate responses.

---

> **Tip:** RAG is one of the most powerful patterns for building AI applications that need to answer questions about specific documents or knowledge bases. It combines the best of search (finding relevant information) with generation (creating natural responses).

## What is RAG?

RAG (Retrieval-Augmented Generation) is a pattern where:

1. **Documents are loaded and chunked** - Split large documents into smaller, searchable pieces
2. **Chunks are embedded** - Convert text into vector embeddings that capture semantic meaning
3. **Embeddings are stored** - Save embeddings in a vector database for fast similarity search
4. **Queries retrieve relevant chunks** - When a user asks a question, find the most relevant document chunks
5. **Context is injected into prompts** - Combine retrieved chunks with the user's question
6. **LLM generates answer** - The model uses the retrieved context to generate an accurate response

This allows the LLM to answer questions about documents it wasn't trained on!

---

## Setting up dependencies

You'll need additional packages for PDF loading, text splitting, and vector storage:

```bash
npm install @langchain/community @langchain/textsplitters embedded-vector-db pdf-parse@^1
```

These provide:
- PDF document loaders (`@langchain/community`)
- Text splitters for chunking (`@langchain/textsplitters`)
- PDF parsing library (`pdf-parse@^1` - must be version 1, not version 2)
- Embedded vector database with hybrid search (`embedded-vector-db`)

**Note:** `embedded-vector-db` is a beta package that provides:
- Vector similarity search
- BM25 full-text search
- Hybrid search (combines both)
- No external dependencies required

---

## Loading and chunking documents

First, we load the PDF and split it into chunks:

```ts
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

// Load the PDF
const loader = new PDFLoader("pdfs/pg40153.pdf");
const rawDocs = await loader.load();

// Split documents into chunks
const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
});

const docs = await textSplitter.splitDocuments(rawDocs);
```

Key points:
- `PDFLoader` loads PDF files and extracts text
- `RecursiveCharacterTextSplitter` splits text into chunks
- `chunkSize` controls how large each chunk is (in characters)
- `chunkOverlap` ensures chunks share some text to maintain context

---

## Creating embeddings and vector store

Next, we create embeddings and store them using `embedded-vector-db`:

```ts
import { OpenAIEmbeddings } from "@langchain/openai";
import { VectorDB } from "embedded-vector-db";

const embeddings = new OpenAIEmbeddings({
    model: "text-embedding-3-small",
});

// Initialize vector database
const vectorStore = new VectorDB({
    dim: 1536, // OpenAI text-embedding-3-small dimension
    maxElements: 10000,
    autoCompaction: false, // Prevent process hanging (important for scripts)
});

// Configure full-text indexing (MUST be done before inserting)
await vectorStore.setFullTextIndexedFields('documents', ['content']);

// Insert documents with embeddings and metadata
for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    const embedding = await embeddings.embedQuery(doc.pageContent);
    
    await vectorStore.insert(
        'documents',
        `doc_${i}`,
        embedding,
        {
            content: doc.pageContent, // Required for full-text search
            pageNumber: doc.metadata.page || 0,
        }
    );
}
```

This:
1. Creates an embedding model (converts text to vectors)
2. Initializes the vector database with the correct dimension
3. Configures full-text indexing for hybrid search (combines vector + keyword search)
4. Generates embeddings for each document chunk
5. Stores them with metadata in the vector database

**Key points:**
- `dim` must match your embedding model's dimension (1536 for text-embedding-3-small)
- `setFullTextIndexedFields` must be called **before** inserting documents
- The `content` field in metadata is required for BM25 full-text search
- `autoCompaction: false` prevents the process from hanging in scripts

---

## Defining state for RAG

We extend the state to include retrieved context:

```ts
import { StateSchema, MessagesValue } from "@langchain/langgraph";
import * as z from "zod";

const AgentState = new StateSchema({
    messages: MessagesValue,
    context: z.array(z.string()).optional(),
});
```

We add:
- `context` - Stores retrieved document chunks that will be used to answer the question

---

## Creating the retrieval node

This node retrieves relevant chunks based on the user's question using hybrid search:

```ts
import { GraphNode } from "@langchain/langgraph";
import { HumanMessage } from "@langchain/core/messages";

const retrieveContext: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    // Get the last user message
    const lastMessage = state.messages[state.messages.length - 1];
    const query = lastMessage.content;

    // Get query embedding
    const queryEmbedding = await embeddings.embedQuery(query);

    // Use hybrid RRF search (recommended - combines vector + BM25)
    const results = await vectorStore.hybridSearchRRF(
        'documents',
        queryEmbedding,
        query,
        3  // top-k
    );
    
    // Extract text from retrieved documents
    const context = results.map(result => result.metadata.content);

    return { context };
};
```

This node:
1. Extracts the user's question from the last message
2. Creates an embedding for the query
3. Uses **hybrid RRF search** which combines:
   - Vector similarity search (semantic matching)
   - BM25 full-text search (keyword matching)
4. Returns the top 3 most relevant chunks using Reciprocal Rank Fusion
5. Stores them in state as context

**Why hybrid RRF?**
- Combines the best of both worlds: semantic understanding + exact keyword matching
- No tuning required (unlike weighted hybrid search)
- Often outperforms vector-only or keyword-only search
- Recommended default for most RAG applications

---

## Creating the response generation node

This node uses the retrieved context to generate an answer:

```ts
import { SystemMessage } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({ model: "gpt-4o" });

const generateResponse: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    // Build context string from retrieved chunks
    const contextText = state.context?.join("\n\n") || "";

    // Create system message with context
    const systemMessage = new SystemMessage(
        `You are a helpful assistant that answers questions based on the provided context. 
        Use only the information from the context to answer. If the context doesn't contain 
        the answer, say so.\n\nContext:\n${contextText}`
    );

    // Get all messages (including system message)
    const messages = [systemMessage, ...state.messages];

    // Generate response
    const response = await model.invoke(messages);
    
    return { messages: [response] };
};
```

This node:
1. Combines retrieved chunks into a context string
2. Creates a system message that instructs the model to use the context
3. Calls the LLM with the system message and user question
4. Returns the generated response

---

## Building the RAG graph

Now we wire everything together:

```ts
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(AgentState)
    .addNode("retrieve", retrieveContext)
    .addNode("generate", generateResponse)
    .addEdge(START, "retrieve")
    .addEdge("retrieve", "generate")
    .addEdge("generate", END)
    .compile();
```

The flow:
```
START to retrieve to generate to END
```

Key points:
- `retrieve` finds relevant document chunks
- `generate` uses those chunks to answer the question
- Simple sequential flow for basic RAG

---

## Creating an interactive Q&A interface

To make it interactive, we create a command-line interface:

```ts
import * as readline from "readline";

const rl = readline.createInterface({ input: process.stdin });

// Maintain conversation history
let conversationHistory: any[] = [];

const askQuestion = (prompt: string): Promise<string> => {
    return new Promise((resolve) => {
        process.stdout.write(prompt);
        rl.once("line", resolve);
    });
};

console.log('RAG Q&A ready. Ask questions about the document. Type "exit" to quit.\n');

while (true) {
    const userInput = await askQuestion("You: ");

    if (userInput.toLowerCase() === "exit") {
        console.log("Goodbye!");
        rl.close();
        break;
    }

    // Add user message to history
    const humanMessage = new HumanMessage(userInput);
    conversationHistory.push(humanMessage);

    // Invoke graph with conversation history
    const output = await graph.invoke({ 
        messages: conversationHistory 
    });

    // Get AI response
    const aiMessage = output.messages[output.messages.length - 1];
    console.log(`\nAI: ${aiMessage.content}\n`);

    // Add AI response to history for follow-up questions
    conversationHistory.push(aiMessage);
}
```

This:
1. Maintains conversation history across turns
2. Allows follow-up questions (the agent remembers previous context)
3. Retrieves fresh context for each question
4. Provides a simple CLI interface

---

## Complete example

[rag-basic.ts](../examples/rag-basic.ts)

**Important notes:**
- The example uses `embedded-vector-db` for hybrid search (vector + BM25)
- Full-text indexing is configured before inserting documents
- Resources are cleaned up with `destroy()` in a `finally` block to prevent hanging
- The embedding dimension (1536) matches OpenAI's `text-embedding-3-small` model

---

## Run the example

To run this example, use:

```bash
npm run example -- rag-basic
```

This will:
1. Load and chunk the PDF from `pdfs/pg40153.pdf`
2. Create embeddings for each chunk
3. Initialize vector database and configure full-text indexing
4. Insert all documents with embeddings and metadata
5. Start an interactive Q&A session

Make sure you have your `OPENAI_API_KEY` set in your `.env` file first.

**First run may take a moment** as it processes the PDF and creates embeddings for all chunks.

---

## Testing the RAG Pipeline

Once your RAG system is running, you can test it with various questions. Here are some example questions you can try with the included PDF (`pg40153.pdf`):

### Example Questions and Expected Answers

**Q: Who wrote the foreword?**  
**A:** Edward Everett Hale (listed as Edward E. Hale, D.D.)

**Q: What poet is quoted at the beginning?**  
**A:** Thomas Dekker, an Elizabethan poet.

**Q: What four qualities are essential to a gentleman?**  
**A:** Truth, pity, freedom, and hardiness — declared so "a hundred and fifty years before Dekker wrote."

**Q: Who is the author?**  
**A:** The essay is published anonymously — no author is identified in the document.

Try asking these questions in the interactive CLI to see how well the RAG system retrieves and uses the relevant context from the document.

---

## Getting PDFs to Test With

Want to try the RAG pipeline with different documents? You can download free PDFs from [Project Gutenberg](https://www.gutenberg.org), which offers over 75,000 free eBooks in the public domain.

**To use a different PDF:**

1. Visit [Project Gutenberg](https://www.gutenberg.org) and search for a book
2. Download the PDF version
3. Place it in the `pdfs/` folder
4. Update the file path in `rag-basic.ts`:
   ```ts
   const loader = new PDFLoader("pdfs/your-book.pdf");
   ```
5. Run the example again

**Popular choices for testing:**
- Classic literature (Shakespeare, Dickens, Austen)
- Historical documents
- Scientific papers
- Philosophy texts

Project Gutenberg is a volunteer-based project that has been digitizing books since 1971, making them freely available in the public domain.

---

## How it works step by step

Let's trace through an example:

1. **PDF loaded**: `pg40153.pdf` is loaded and split into chunks
2. **Vector DB initialized**: Database created with correct dimension (1536 for text-embedding-3-small)
3. **Full-text indexing configured**: BM25 search enabled for the 'content' field
4. **Embeddings created**: Each chunk is converted to a vector embedding
5. **Documents inserted**: Embeddings and metadata stored in the vector database
6. **User asks**: "What is the main topic of this document?"
7. **Query embedded**: User's question is converted to a vector embedding
8. **Hybrid RRF search**: Combines vector similarity + BM25 keyword search
9. **Context retrieved**: Top 3 relevant chunks found using Reciprocal Rank Fusion
10. **Generate node**: LLM receives question + retrieved context in system message
11. **Response generated**: LLM answers using the context
12. **User asks follow-up**: "Can you tell me more about that?"
13. **Retrieve again**: New hybrid search based on follow-up question
14. **Context + history**: LLM sees both new context and previous conversation
15. **Response generated**: LLM provides a contextual follow-up answer
16. **Cleanup**: `destroy()` called to free resources (prevents process hanging)

---

## Key concepts

### 1. Chunking matters
The size and overlap of chunks affects retrieval quality:
- Too small: May miss context
- Too large: May include irrelevant information
- Overlap: Helps maintain context across chunk boundaries

### 2. Embeddings capture meaning
Vector embeddings allow semantic search - finding documents by meaning, not just keywords.

### 3. Hybrid search is powerful
Combining vector similarity (semantic) with BM25 (keyword) search gives better results than either alone.

### 4. RRF requires no tuning
Reciprocal Rank Fusion automatically combines rankings without needing to tune weights.

### 5. Context injection
The retrieved context is injected into the system message, giving the LLM the information it needs.

### 6. Conversation history
Maintaining history allows follow-up questions that reference previous answers.

### 7. Fresh retrieval per question
Each question triggers a new retrieval, ensuring the most relevant context is used.

### 8. Resource cleanup
Always call `destroy()` to prevent the process from hanging when the script exits.

---

## Advanced patterns

### Pattern 1: Vector-only search
Use pure semantic similarity:

```ts
const queryEmbedding = await embeddings.embedQuery(query);
const results = await vectorStore.search('documents', queryEmbedding, 5);
```

**Best for:** Conceptual queries, paraphrasing, cross-lingual search

### Pattern 2: BM25 keyword-only search
Use pure keyword matching:

```ts
const results = await vectorStore.fullTextSearch('documents', query, 5);
```

**Best for:** Exact keyword matches, named entities, IDs, codes

### Pattern 3: Weighted hybrid search
Customize the balance between vector and keyword search:

```ts
const results = await vectorStore.hybridSearch(
    'documents',
    queryEmbedding,
    query,
    {
        vectorWeight: 0.7,  // 70% semantic
        textWeight: 0.3,    // 30% keywords
        k: 10,
        rerank: true,       // Enable diversity (MMR)
    }
);
```

**Best for:** When you know your domain and can tune weights

### Pattern 4: Hybrid RRF (Recommended)
No tuning required - uses Reciprocal Rank Fusion:

```ts
const results = await vectorStore.hybridSearchRRF(
    'documents',
    queryEmbedding,
    query,
    5,   // top-k
    60   // RRF constant (optional, default: 60)
);
```

**Best for:** Production systems, general-purpose search (recommended default)

### Pattern 5: Metadata filtering
Filter results by metadata fields:

```ts
const results = await vectorStore.hybridSearchRRF(
    'documents',
    queryEmbedding,
    query,
    5,
    60,
    { pageNumber: { $gte: 10, $lte: 20 } }  // Filter by page range
);
```

### Pattern 6: Query expansion
Generate multiple query variations:

```ts
// Original query
const queries = [
    query,
    await expandQuery(query),  // Generate related queries
];

// Search with all queries and combine results
const allResults = await Promise.all(
    queries.map(q => {
        const vec = await embeddings.embedQuery(q);
        return vectorStore.hybridSearchRRF('documents', vec, q, 3);
    })
);
// Merge and deduplicate results...
```

---

## Common issues and solutions

### Issue 1: No relevant results
**Solution**: Increase the number of retrieved chunks, or improve chunking strategy.

### Issue 2: Context too long
**Solution**: Reduce chunk size, retrieve fewer chunks, or compress context.

### Issue 3: Irrelevant results
**Solution**: Improve chunking, adjust similarity threshold, or use re-ranking.

### Issue 4: Follow-up questions fail
**Solution**: Ensure conversation history is maintained and passed to the graph.

---

## Key takeaways

1. **RAG combines retrieval and generation** - Find relevant info, then generate answers
2. **Chunking is crucial** - Good chunks = good retrieval
3. **Embeddings enable semantic search** - Find by meaning, not just keywords
4. **Hybrid search is powerful** - Combines vector similarity + BM25 keyword matching
5. **RRF requires no tuning** - Reciprocal Rank Fusion works well out of the box
6. **Context injection guides the LLM** - System messages with context are key
7. **Conversation history enables follow-ups** - Maintain state across turns
8. **Fresh retrieval per question** - Each question gets its own search
9. **Configure full-text indexing first** - Must be done before inserting documents
10. **Clean up resources** - Call `destroy()` to prevent process hanging

---

> **Next step:** 
> - Test the RAG pipeline with the example questions provided above
> - Try downloading different PDFs from [Project Gutenberg](https://www.gutenberg.org) to experiment with various document types
> - Adjust chunk size and overlap to see how it affects retrieval quality
> - Experiment with different numbers of retrieved chunks (try 3, 5, or 10)
> - Explore more advanced RAG patterns like re-ranking or query expansion

---

**Next lesson:** [Lesson 12: Error Handling](./12-error-handling.md)
