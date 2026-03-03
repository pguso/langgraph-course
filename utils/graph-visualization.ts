import { writeFileSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, "..");

/**
 * Saves a LangGraph visualization as a PNG file.
 * 
 * @param graph - The compiled StateGraph instance
 * @param filename - The name of the file (without extension) to save in the graphs/ directory
 * @returns The full path to the saved PNG file
 * @throws Error if the graph cannot be visualized or the file cannot be written
 */
export async function saveGraphVisualization(
    graph: { getGraphAsync: () => Promise<{ drawMermaidPng: () => Promise<Blob> }> },
    filename: string
): Promise<string> {
    try {
        // Get the drawable graph representation
        const drawableGraph = await graph.getGraphAsync();
        
        // Generate the PNG blob
        const pngBlob = await drawableGraph.drawMermaidPng();
        
        // Convert blob to buffer
        const pngBuffer = Buffer.from(await pngBlob.arrayBuffer());
        
        // Ensure graphs directory exists
        const graphsDir = join(projectRoot, "graphs");
        mkdirSync(graphsDir, { recursive: true });
        
        // Construct the full file path
        const filePath = join(graphsDir, `${filename}.png`);
        
        // Write the file
        writeFileSync(filePath, pngBuffer);
        
        console.log(`Graph saved to ${filePath}`);
        
        return filePath;
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to save graph visualization: ${errorMessage}`);
    }
}
