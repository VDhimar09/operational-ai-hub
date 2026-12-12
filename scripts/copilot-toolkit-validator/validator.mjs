import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const FRONTMATTER_DELIMITER = "---";

const REQUIRED_METADATA = {
  skill: { name: "string", description: "string" },
  prompt: { agent: "string", description: "string" },
  agent: { name: "string", description: "string", tools: "string-list" },
  instruction: { applyTo: "string" },
};

function toFilePath(rootDir, absolutePath) {
  return path.relative(rootDir, absolutePath).split(path.sep).join("/");
}

function finding({ ruleId, filePath, line, explanation, evidence, suggestedFix }) {
  return {
    severity: "error",
    ruleId,
    filePath,
    ...(line === undefined ? {} : { line }),
    explanation,
    evidence,
    suggestedFix,
  };
}

async function readDirectoryEntries(directory) {
  try {
    return await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function isFile(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

/**
 * Parse the small YAML frontmatter subset used by this repository: scalar
 * key/value pairs and indented string lists.
 */
export function parseFrontmatter(source) {
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);

  if (lines[0] !== FRONTMATTER_DELIMITER) {
    return { present: false, metadata: {}, errors: [] };
  }

  const metadata = {};
  const errors = [];
  let currentListKey;
  let closingIndex = -1;

  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];

    if (line === FRONTMATTER_DELIMITER) {
      closingIndex = index;
      break;
    }

    if (line.trim() === "") continue;

    const listItem = line.match(/^\s+-\s+(.+?)\s*$/);
    if (listItem) {
      if (!currentListKey || !Array.isArray(metadata[currentListKey])) {
        errors.push({ line: index + 1, message: "List item does not follow a list key." });
      } else {
        metadata[currentListKey].push(unquote(listItem[1]));
      }
      continue;
    }

    const scalar = line.match(/^([A-Za-z][A-Za-z0-9_-]*):(?:[ \t]*(.*))?$/);
    if (!scalar) {
      errors.push({ line: index + 1, message: "Unsupported frontmatter syntax." });
      currentListKey = undefined;
      continue;
    }

    const [, key, rawValue = ""] = scalar;
    if (Object.hasOwn(metadata, key)) {
      errors.push({ line: index + 1, message: `Duplicate frontmatter key: ${key}.` });
      currentListKey = undefined;
      continue;
    }

    if (rawValue === "") {
      metadata[key] = [];
      currentListKey = key;
      continue;
    }

    if (hasUnclosedQuote(rawValue)) {
      errors.push({ line: index + 1, message: `Unclosed quoted value for ${key}.` });
      currentListKey = undefined;
      continue;
    }

    metadata[key] = unquote(rawValue);
    currentListKey = undefined;
  }

  if (closingIndex === -1) {
    errors.push({ line: 1, message: "Frontmatter is missing a closing --- delimiter." });
  }

  return { present: true, metadata, errors };
}

function hasUnclosedQuote(value) {
  const trimmed = value.trim();
  return (
    (trimmed.startsWith('"') && !trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && !trimmed.endsWith("'"))
  );
}

function unquote(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

async function addFilesFromDirectory(files, rootDir, directory, type, matchesName) {
  for (const entry of await readDirectoryEntries(directory)) {
    if (!entry.isFile() || !matchesName(entry.name)) continue;
    const absolutePath = path.join(directory, entry.name);
    files.push({ type, absolutePath, filePath: toFilePath(rootDir, absolutePath) });
  }
}

export async function discoverToolkitFiles(rootDir) {
  const files = [];
  const findings = [];
  const githubDir = path.join(rootDir, ".github");
  const skillsDir = path.join(githubDir, "skills");

  for (const entry of await readDirectoryEntries(skillsDir)) {
    if (!entry.isDirectory()) continue;
    const skillPath = path.join(skillsDir, entry.name, "SKILL.md");
    if (await isFile(skillPath)) {
      files.push({
        type: "skill",
        absolutePath: skillPath,
        filePath: toFilePath(rootDir, skillPath),
      });
    }
  }

  await addFilesFromDirectory(files, rootDir, path.join(githubDir, "prompts"), "prompt", (name) =>
    name.endsWith(".prompt.md"),
  );
  await addFilesFromDirectory(files, rootDir, path.join(githubDir, "agents"), "agent", (name) =>
    name.endsWith(".agent.md"),
  );
  await addFilesFromDirectory(
    files,
    rootDir,
    path.join(githubDir, "instructions"),
    "instruction",
    (name) => name.endsWith(".instructions.md"),
  );

  const globalInstructions = path.join(githubDir, "copilot-instructions.md");
  try {
    const globalStats = await stat(globalInstructions);
    if (globalStats.isFile()) {
      files.push({
        type: "global-instruction",
        absolutePath: globalInstructions,
        filePath: toFilePath(rootDir, globalInstructions),
      });
    } else {
      findings.push(
        finding({
          ruleId: "global-instruction.file-type",
          filePath: ".github/copilot-instructions.md",
          explanation: "The global Copilot instructions path is not a file.",
          evidence: "Expected a Markdown file but found a different filesystem entry.",
          suggestedFix: "Replace it with a regular .github/copilot-instructions.md file.",
        }),
      );
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  return { files, findings };
}

function validateRequiredMetadata(file, parsed) {
  const findings = [];
  const requirements = REQUIRED_METADATA[file.type];
  if (!requirements) return findings;

  if (!parsed.present) {
    return [
      finding({
        ruleId: `${file.type}.frontmatter-required`,
        filePath: file.filePath,
        line: 1,
        explanation: `${file.type} files require YAML frontmatter.`,
        evidence: "The file does not start with a --- delimiter.",
        suggestedFix: "Add opening and closing --- delimiters with the required metadata fields.",
      }),
    ];
  }

  for (const [key, expectedType] of Object.entries(requirements)) {
    const value = parsed.metadata[key];
    const valid =
      expectedType === "string"
        ? typeof value === "string" && value.trim().length > 0
        : Array.isArray(value) &&
          value.length > 0 &&
          value.every((item) => typeof item === "string" && item.trim());

    if (!valid) {
      findings.push(
        finding({
          ruleId: `${file.type}.required-${key}`,
          filePath: file.filePath,
          explanation: `${file.type} files require a non-empty ${expectedType === "string-list" ? "string list" : "string"} metadata field named ${key}.`,
          evidence: Object.hasOwn(parsed.metadata, key)
            ? `${key} is present but has an invalid value.`
            : `${key} is not present in frontmatter.`,
          suggestedFix:
            expectedType === "string-list"
              ? `Add ${key}: followed by one or more indented list items.`
              : `Add a non-empty ${key}: value to the frontmatter.`,
        }),
      );
    }
  }

  return findings;
}

export async function validateToolkit(rootDir) {
  const discovery = await discoverToolkitFiles(rootDir);
  const findings = [...discovery.findings];

  for (const file of discovery.files) {
    if (file.type === "global-instruction") continue;

    const source = await readFile(file.absolutePath, "utf8");
    const parsed = parseFrontmatter(source);

    for (const error of parsed.errors) {
      findings.push(
        finding({
          ruleId: `${file.type}.frontmatter-malformed`,
          filePath: file.filePath,
          line: error.line,
          explanation:
            "The YAML frontmatter cannot be read by the repository's supported metadata parser.",
          evidence: error.message,
          suggestedFix:
            "Use scalar key/value metadata and indented string lists between matching --- delimiters.",
        }),
      );
    }

    findings.push(...validateRequiredMetadata(file, parsed));
  }

  return { files: discovery.files.map(({ type, filePath }) => ({ type, filePath })), findings };
}

export function summarizeFindings(findings) {
  return findings.reduce(
    (summary, item) => {
      summary[`${item.severity}s`] += 1;
      return summary;
    },
    { errors: 0, warnings: 0, suggestions: 0 },
  );
}
