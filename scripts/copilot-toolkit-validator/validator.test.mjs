import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { parseFrontmatter, validateToolkit } from "./validator.mjs";

async function createFixture(files = {}, directories = []) {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), "copilot-toolkit-validator-"));

  for (const directory of directories) {
    await mkdir(path.join(rootDir, directory), { recursive: true });
  }

  for (const [relativePath, contents] of Object.entries(files)) {
    const filePath = path.join(rootDir, relativePath);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, contents);
  }

  return rootDir;
}

function validToolkitFiles() {
  return {
    ".github/skills/example-skill/SKILL.md":
      "---\nname: example-skill\ndescription: Example skill\n---\n# Example\n",
    ".github/prompts/example.prompt.md":
      "---\nagent: agent\ndescription: Example prompt\n---\n# Example\n",
    ".github/agents/example.agent.md":
      "---\nname: example-agent\ndescription: Example agent\ntools:\n  - read\n  - search\n---\n# Example\n",
    ".github/instructions/example.instructions.md": '---\napplyTo: "src/**/*.ts"\n---\n# Example\n',
    ".github/copilot-instructions.md": "# Global Copilot Instructions\n",
  };
}

async function withFixture(t, files, assertion, directories) {
  const rootDir = await createFixture(files, directories);
  t.after(() => rm(rootDir, { recursive: true, force: true }));
  await assertion(rootDir);
}

test("parses scalar frontmatter and indented string lists", () => {
  const parsed = parseFrontmatter(
    "---\nname: example\ntools:\n  - read\n  - search\n---\n# Body\n",
  );

  assert.equal(parsed.present, true);
  assert.deepEqual(parsed.metadata, { name: "example", tools: ["read", "search"] });
  assert.deepEqual(parsed.errors, []);
});

test("accepts valid examples for every supported toolkit file type", async (t) => {
  await withFixture(t, validToolkitFiles(), async (rootDir) => {
    const result = await validateToolkit(rootDir);

    assert.equal(result.files.length, 5);
    assert.deepEqual(result.findings, []);
  });
});

test("reports missing or invalid required skill metadata", async (t) => {
  const files = validToolkitFiles();
  files[".github/skills/example-skill/SKILL.md"] = "---\nname: example-skill\n---\n# Example\n";

  await withFixture(t, files, async (rootDir) => {
    const { findings } = await validateToolkit(rootDir);

    assert.ok(findings.some((item) => item.ruleId === "skill.required-description"));
  });
});

test("reports malformed and missing prompt frontmatter", async (t) => {
  const files = validToolkitFiles();
  files[".github/prompts/example.prompt.md"] = "agent: agent\ndescription: Example prompt\n";

  await withFixture(t, files, async (rootDir) => {
    const { findings } = await validateToolkit(rootDir);

    assert.ok(findings.some((item) => item.ruleId === "prompt.frontmatter-required"));
  });
});

test("reports invalid custom agent tool declarations", async (t) => {
  const files = validToolkitFiles();
  files[".github/agents/example.agent.md"] =
    "---\nname: example-agent\ndescription: Example agent\ntools: read\n---\n# Example\n";

  await withFixture(t, files, async (rootDir) => {
    const { findings } = await validateToolkit(rootDir);

    assert.ok(findings.some((item) => item.ruleId === "agent.required-tools"));
  });
});

test("reports missing scoped instruction metadata", async (t) => {
  const files = validToolkitFiles();
  files[".github/instructions/example.instructions.md"] = "---\n---\n# Example\n";

  await withFixture(t, files, async (rootDir) => {
    const { findings } = await validateToolkit(rootDir);

    assert.ok(findings.some((item) => item.ruleId === "instruction.required-applyTo"));
  });
});

test("does not require frontmatter for the global instruction file", async (t) => {
  await withFixture(t, validToolkitFiles(), async (rootDir) => {
    const { findings } = await validateToolkit(rootDir);

    assert.ok(!findings.some((item) => item.filePath === ".github/copilot-instructions.md"));
  });
});

test("reports an invalid global instruction filesystem entry", async (t) => {
  const files = validToolkitFiles();
  delete files[".github/copilot-instructions.md"];

  await withFixture(
    t,
    files,
    async (rootDir) => {
      const { findings } = await validateToolkit(rootDir);

      assert.ok(findings.some((item) => item.ruleId === "global-instruction.file-type"));
    },
    [".github/copilot-instructions.md"],
  );
});
