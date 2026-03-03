#!/usr/bin/env node
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { existsSync, readdirSync } from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, "..");
const examplesDir = join(projectRoot, "examples");

// Get the example name from command line arguments
// npm passes arguments after -- as process.argv[2], [3], etc.
const exampleName = process.argv[2];

if (!exampleName) {
  console.error("Error: Please provide an example name");
  console.error("Usage: npm run example -- <example-name>");
  console.error("Example: npm run example -- hello-world");
  
  // List available examples
  if (existsSync(examplesDir)) {
    try {
      const examples = readdirSync(examplesDir)
        .filter(file => file.endsWith(".ts"))
        .map(file => file.replace(".ts", ""));
      
      if (examples.length > 0) {
        console.error("\nAvailable examples:");
        examples.forEach(name => console.error(`  - ${name}`));
      }
    } catch (error) {
      // Ignore errors reading directory
    }
  }
  
  process.exit(1);
}

const examplePath = join(examplesDir, `${exampleName}.ts`);

if (!existsSync(examplePath)) {
  console.error(`Error: Example file not found: ${examplePath}`);
  
  // Suggest similar examples
  if (existsSync(examplesDir)) {
    try {
      const examples = readdirSync(examplesDir)
        .filter(file => file.endsWith(".ts"))
        .map(file => file.replace(".ts", ""));
      
      if (examples.length > 0) {
        console.error("\nAvailable examples:");
        examples.forEach(name => console.error(`  - ${name}`));
      }
    } catch (error) {
      // Ignore errors reading directory
    }
  }
  
  process.exit(1);
}

// Run the example using tsx
const tsxProcess = spawn("npx", ["tsx", examplePath], {
  stdio: "inherit",
  shell: true,
  cwd: projectRoot,
});

tsxProcess.on("error", (error) => {
  console.error(`Error running example: ${error.message}`);
  process.exit(1);
});

tsxProcess.on("exit", (code) => {
  process.exit(code || 0);
});
