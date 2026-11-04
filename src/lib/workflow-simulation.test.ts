import assert from "node:assert/strict";
import test from "node:test";
import { resolveApproval, startSimulation, validateWorkflow } from "./workflow-simulation.ts";

const nodes = [
  { id: "trigger", label: "Trigger" },
  { id: "ai", label: "AI Analysis" },
  { id: "risk", label: "Risk Assessment" },
  { id: "approval", label: "Human Approval" },
  { id: "tasks", label: "Task Creation" },
  { id: "notify", label: "Notifications" },
  { id: "resolve", label: "Resolution" },
];

// Original workflow tests

test("a successful simulation completes all seven workflow steps", () => {
  const waitingRun = startSimulation(nodes, "SIM-001", "2026-10-27T12:00:00.000Z");
  const run = resolveApproval(waitingRun, "approve");

  assert.equal(waitingRun.completionStatus, "Waiting for approval");
  assert.equal(run.completionStatus, "Completed");
  assert.equal(run.steps.length, 7);
  assert.ok(run.steps.every((step) => step.status === "Completed"));
});

test("a rejected approval stops the simulation despite an invalid failure step", () => {
  const run = resolveApproval(
    startSimulation(nodes, "SIM-002", "2026-10-27T12:01:00.000Z"),
    "reject",
    "missing-step",
  );

  assert.equal(run.completionStatus, "Rejected");
  assert.equal(run.steps[3].status, "Rejected");
  assert.ok(run.steps.slice(4).every((step) => step.status === "Pending"));
});

test("a deterministic step failure is recorded and stops later steps", () => {
  const run = resolveApproval(
    startSimulation(nodes, "SIM-003", "2026-10-27T12:02:00.000Z"),
    "approve",
    "tasks",
  );

  assert.equal(run.completionStatus, "Failed");
  assert.equal(run.steps[4].status, "Failed");
  assert.ok(run.steps.slice(5).every((step) => step.status === "Pending"));
});

test("an unknown failure step fails the run without executing downstream steps", () => {
  const run = resolveApproval(
    startSimulation(nodes, "SIM-004", "2026-10-27T12:03:00.000Z"),
    "approve",
    "missing-step",
  );

  assert.equal(run.completionStatus, "Failed");
  assert.equal(
    run.failureReason,
    'Failure step "missing-step" must identify a workflow step after approval.',
  );
  assert.equal(run.steps[3].status, "Completed");
  assert.ok(run.steps.slice(4).every((step) => step.status === "Pending"));
});

test("failure steps before approval, at approval, or empty are invalid", () => {
  for (const [index, failAtNodeId] of ["trigger", "approval", ""].entries()) {
    const run = resolveApproval(
      startSimulation(nodes, `SIM-00${index + 5}`, "2026-10-27T12:04:00.000Z"),
      "approve",
      failAtNodeId,
    );

    assert.equal(run.completionStatus, "Failed", `failure step: "${failAtNodeId}"`);
    assert.equal(run.steps[3].status, "Completed");
    assert.ok(run.steps.slice(4).every((step) => step.status === "Pending"));
  }
});

test("a workflow without approval fails to start and leaves later steps pending", () => {
  const run = startSimulation(
    nodes.filter((node) => node.id !== "approval"),
    "SIM-008",
    "2026-10-27T12:05:00.000Z",
  );

  assert.equal(run.completionStatus, "Failed");
  assert.equal(run.steps[0].status, "Failed");
  assert.ok(run.steps.slice(1).every((step) => step.status === "Pending"));
});

// Execution event tests

test("starting a simulation records workflow and approval events", () => {
  const run = startSimulation(nodes, "SIM-009", "2026-10-27T12:06:00.000Z");

  assert.equal(run.events[0].type, "workflow_started");
  assert.equal(run.events[0].message, "Workflow simulation started.");

  assert.ok(run.events.some((event) => event.type === "step_completed"));
  assert.ok(run.events.some((event) => event.type === "approval_requested"));

  assert.equal(run.events.at(-1)?.nodeId, "approval");
});

test("approving a workflow records completion events", () => {
  const waitingRun = startSimulation(nodes, "SIM-010", "2026-10-27T12:07:00.000Z");
  const run = resolveApproval(waitingRun, "approve");

  assert.ok(run.events.some((event) => event.type === "approval_granted"));
  assert.ok(run.events.some((event) => event.type === "workflow_completed"));
  assert.equal(run.events.at(-1)?.type, "workflow_completed");
});

test("rejecting approval records an approval rejection event", () => {
  const waitingRun = startSimulation(nodes, "SIM-011", "2026-10-27T12:08:00.000Z");
  const run = resolveApproval(waitingRun, "reject");

  assert.ok(run.events.some((event) => event.type === "approval_rejected"));
  assert.equal(run.events.at(-1)?.type, "approval_rejected");
});

test("a failed workflow records failure events", () => {
  const waitingRun = startSimulation(nodes, "SIM-012", "2026-10-27T12:09:00.000Z");
  const run = resolveApproval(waitingRun, "approve", "tasks");

  assert.ok(run.events.some((event) => event.type === "step_failed"));
  assert.equal(run.events.at(-1)?.type, "workflow_failed");
});

test("execution events have deterministic IDs and chronological timestamps", () => {
  const firstRun = resolveApproval(
    startSimulation(nodes, "SIM-013", "2026-10-27T12:10:00.000Z"),
    "approve",
  );

  const secondRun = resolveApproval(
    startSimulation(nodes, "SIM-013", "2026-10-27T12:10:00.000Z"),
    "approve",
  );

  assert.deepEqual(firstRun.events, secondRun.events);

  for (let index = 1; index < firstRun.events.length; index += 1) {
    assert.ok(
      new Date(firstRun.events[index].timestamp).getTime() >=
        new Date(firstRun.events[index - 1].timestamp).getTime(),
    );
  }
});

// Phase 4.2 - Workflow validation tests

test("an empty workflow returns an EMPTY_WORKFLOW issue", () => {
  const issues = validateWorkflow([]);

  assert.ok(issues.some((issue) => issue.code === "EMPTY_WORKFLOW"));
});

test("a workflow without approval returns a MISSING_APPROVAL issue", () => {
  const invalidNodes = nodes.filter((node) => node.id !== "approval");
  const issues = validateWorkflow(invalidNodes);

  assert.ok(issues.some((issue) => issue.code === "MISSING_APPROVAL"));
});

test("a workflow with multiple approval steps returns a DUPLICATE_APPROVAL issue", () => {
  const invalidNodes = [...nodes, { id: "approval", label: "Second Approval" }];

  const issues = validateWorkflow(invalidNodes);

  assert.ok(issues.some((issue) => issue.code === "DUPLICATE_APPROVAL"));
});

test("duplicate workflow node IDs return a DUPLICATE_NODE_ID issue", () => {
  const invalidNodes = [...nodes, { id: "trigger", label: "Another Trigger" }];

  const issues = validateWorkflow(invalidNodes);

  assert.ok(issues.some((issue) => issue.code === "DUPLICATE_NODE_ID"));
});

test("a workflow step without an ID returns a MISSING_NODE_ID issue", () => {
  const invalidNodes = [{ id: "", label: "Unnamed ID Step" }, ...nodes];

  const issues = validateWorkflow(invalidNodes);

  assert.ok(issues.some((issue) => issue.code === "MISSING_NODE_ID"));
});

test("a workflow step without a name returns a MISSING_NODE_LABEL issue", () => {
  const invalidNodes = [{ id: "empty-label", label: "" }, ...nodes];

  const issues = validateWorkflow(invalidNodes);

  assert.ok(issues.some((issue) => issue.code === "MISSING_NODE_LABEL"));
});

test("a valid workflow passes validation without issues", () => {
  const issues = validateWorkflow(nodes);

  assert.deepEqual(issues, []);
});
