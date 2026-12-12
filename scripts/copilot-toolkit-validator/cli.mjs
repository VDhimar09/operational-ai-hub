import path from "node:path";
import { fileURLToPath } from "node:url";
import { summarizeFindings, validateToolkit } from "./validator.mjs";

const validArguments = new Set(["--json"]);
const unknownArguments = process.argv.slice(2).filter((argument) => !validArguments.has(argument));

if (unknownArguments.length > 0) {
  console.error(`Unknown argument: ${unknownArguments.join(", ")}`);
  process.exitCode = 2;
} else {
  const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(scriptDirectory, "../..");
  const result = await validateToolkit(rootDir);
  const summary = summarizeFindings(result.findings);
  const report = { rootDir, ...result, summary };

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else if (result.findings.length === 0) {
    console.log("Copilot toolkit validation passed with no findings.");
  } else {
    for (const item of result.findings) {
      const location = item.line ? `${item.filePath}:${item.line}` : item.filePath;
      console.log(`${item.severity.toUpperCase()} ${item.ruleId} ${location}`);
      console.log(`  ${item.explanation}`);
      console.log(`  Evidence: ${item.evidence}`);
      console.log(`  Fix: ${item.suggestedFix}`);
    }
  }

  if (summary.errors > 0) process.exitCode = 1;
}
