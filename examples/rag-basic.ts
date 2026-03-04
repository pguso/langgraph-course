import {
    Annotation,
    GraphNode,
    StateGraph,
    START,
    END,
} from "@langchain/langgraph";
import { saveGraphVisualization } from "../utils/graph-visualization.js";
import { HumanMessage, SystemMessage, BaseMessage } from "@langchain/core/messages";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { VectorDB } from "embedded-vector-db";
import * as readline from "readline";
import 'dotenv/config';

// Define state with messages and context
const AgentState = Annotation.Root({
    messages: Annotation<BaseMessage[]>(),
    context: Annotation<string[] | undefined>(),
});

type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

// Initialize models
const model = new ChatOpenAI({ 
    model: "gpt-4o",
    apiKey: process.env.OPENAI_API_KEY,
});

const embeddings = new OpenAIEmbeddings({
    model: "text-embedding-3-small",
    apiKey: process.env.OPENAI_API_KEY,
});

// Load and process PDF documents
console.log("Loading PDF document...");
const loader = new PDFLoader("pdfs/pg40153.pdf");
const rawDocs = await loader.load();

console.log(`Loaded ${rawDocs.length} pages from PDF`);

// Split documents into chunks
const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
});

const docs = await textSplitter.splitDocuments(rawDocs);
console.log(`Split into ${docs.length} chunks`);

// Create vector store
console.log("Creating embeddings and vector store...");
const vectorStore = new VectorDB({
    dim: 1536, // OpenAI text-embedding-3-small dimension
    maxElements: 10000,
    autoCompaction: false, // Prevent process hanging
});

// Configure full-text indexing (MUST be done before inserting)
await vectorStore.setFullTextIndexedFields('documents', ['content']);

// Insert documents with embeddings and metadata
console.log("Inserting documents...");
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
    
    if ((i + 1) % 10 === 0) {
        console.log(`Inserted ${i + 1}/${docs.length} documents...`);
    }
}
console.log("Vector store ready!\n");

// Node that retrieves relevant context based on the user's question
const retrieveContext: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    // Get the last user message
    const lastMessage = state.messages[state.messages.length - 1];
    if (!lastMessage) {
        throw new Error("No messages in state");
    }
    const query = typeof lastMessage.content === 'string' ? lastMessage.content : String(lastMessage.content);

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
    const context = results.map(result => {
        const content = result.metadata?.content;
        return typeof content === 'string' ? content : String(content || '');
    });

    console.log(`Retrieved ${context.length} relevant chunks`);

    return { context };
};

// Node that generates a response using the retrieved context
const generateResponse: GraphNode<typeof AgentState> = async (state: State): Promise<Update> => {
    // Build context string from retrieved chunks
    const contextText = state.context?.join("\n\n") || "";

    // Create system message with context
    const systemMessage = new SystemMessage(
        `You are a helpful assistant that answers questions based on the provided context. 
        Use only the information from the context to answer. If the context doesn't contain 
        the answer, say so. Be concise and accurate.\n\nContext:\n${contextText}`
    );

    // Get all messages (system message + conversation history)
    const messages = [systemMessage, ...state.messages];

    // Generate response
    const response = await model.invoke(messages);
    
    return { messages: [response] };
};

// Build the RAG graph
const graph = new StateGraph(AgentState)
    .addNode("retrieve", retrieveContext)
    .addNode("generate", generateResponse)
    .addEdge(START, "retrieve")
    .addEdge("retrieve", "generate")
    .addEdge("generate", END)
    .compile();

// Save the graph visualization
await saveGraphVisualization(graph, "rag-basic");

// Helper function for async readline
const askQuestion = (rl: readline.Interface, prompt: string): Promise<string> => {
    return new Promise((resolve) => {
        process.stdout.write(prompt);
        rl.once("line", resolve);
    });
};

// Interactive Q&A interface
const rl = readline.createInterface({ input: process.stdin });

// Maintain conversation history across turns
let conversationHistory: BaseMessage[] = [];

console.log('RAG Q&A ready. Ask questions about the document. Type "exit" to quit.\n');

try {
    while (true) {
        const userInput = await askQuestion(rl, "You: ");

        if (userInput.toLowerCase() === "exit") {
            console.log("Goodbye!");
            rl.close();
            break;
        }

        // Add user message to history
        const humanMessage = new HumanMessage(userInput);
        conversationHistory.push(humanMessage);

        // Invoke graph with conversation history
        // The graph will retrieve context and generate a response
        const output = await graph.invoke({ 
            messages: conversationHistory 
        });

        // Get AI response (last message should be the AI's answer)
        const aiMessage = output.messages[output.messages.length - 1];
        if (!aiMessage) {
            console.log("\nAI: No response generated\n");
            continue;
        }
        const aiContent = typeof aiMessage.content === 'string' ? aiMessage.content : String(aiMessage.content);
        console.log(`\nAI: ${aiContent}\n`);

        // Add AI response to history for follow-up questions
        conversationHistory.push(aiMessage);
    }
} finally {
    // Clean up resources (prevents process hanging)
    vectorStore.destroy();
}
