import assert from "node:assert/strict";
import test from "node:test";
import { calculateWorkflowAnalytics } from "./workflow-analytics.ts";
import { resolveApproval, startSimulation } from "./workflow-simulation.ts";

const nodes = [
  { id: "trigger", label: "Trigger" },
  { id: "ai", label: "AI Analysis" },
  { id: "risk", label: "Risk Assessment" },
  { id: "approval", label: "Human Approval" },
  { id: "tasks", label: "Task Creation" },
  { id: "notify", label: "Notifications" },
  { id: "resolve", label: "Resolution" },
];

function createRun(id: string, decision: "approve" | "reject") {
  const waitingRun = startSimulation(nodes, id, "2026-10-27T12:00:00.000Z");

  return resolveApproval(waitingRun, decision);
}

test("returns zero metrics when there are no workflow runs", () => {
  const metrics = calculateWorkflowAnalytics([]);

  assert.equal(metrics.totalRuns, 0);
  assert.equal(metrics.completedRuns, 0);
  assert.equal(metrics.failedRuns, 0);
  assert.equal(metrics.rejectedRuns, 0);
  assert.equal(metrics.waitingRuns, 0);
  assert.equal(metrics.successRate, 0);
  assert.equal(metrics.approvalRate, 0);
});

test("calculates total and completed workflow runs", () => {
  const runs = [createRun("SIM-001", "approve"), createRun("SIM-002", "approve")];

  const metrics = calculateWorkflowAnalytics(runs);

  assert.equal(metrics.totalRuns, 2);
  assert.equal(metrics.completedRuns, 2);
  assert.equal(metrics.successRate, 100);
});

test("counts rejected workflow runs and approval decisions", () => {
  const runs = [createRun("SIM-003", "approve"), createRun("SIM-004", "reject")];

  const metrics = calculateWorkflowAnalytics(runs);

  assert.equal(metrics.totalRuns, 2);
  assert.equal(metrics.completedRuns, 1);
  assert.equal(metrics.rejectedRuns, 1);
  assert.equal(metrics.approvalsGranted, 1);
  assert.equal(metrics.approvalsRejected, 1);
  assert.equal(metrics.approvalRate, 50);
  assert.equal(metrics.successRate, 50);
});

test("counts workflow failures", () => {
  const waitingRun = startSimulation(nodes, "SIM-005", "2026-10-27T12:00:00.000Z");

  const failedRun = resolveApproval(waitingRun, "approve", "tasks");

  const metrics = calculateWorkflowAnalytics([failedRun]);

  assert.equal(metrics.totalRuns, 1);
  assert.equal(metrics.failedRuns, 1);
  assert.equal(metrics.completedRuns, 0);
  assert.equal(metrics.successRate, 0);
});

test("counts workflows waiting for human approval", () => {
  const waitingRun = startSimulation(nodes, "SIM-006", "2026-10-27T12:00:00.000Z");

  const metrics = calculateWorkflowAnalytics([waitingRun]);

  assert.equal(metrics.totalRuns, 1);
  assert.equal(metrics.waitingRuns, 1);
  assert.equal(metrics.approvalRequests, 1);
  assert.equal(metrics.approvalsGranted, 0);
  assert.equal(metrics.approvalsRejected, 0);
  assert.equal(metrics.approvalRate, 0);
});

test("excludes undecided approvals from the approval rate", () => {
  const runs = [
    createRun("SIM-007", "approve"),
    startSimulation(nodes, "SIM-008", "2026-10-27T12:00:00.000Z"),
  ];

  const metrics = calculateWorkflowAnalytics(runs);

  assert.equal(metrics.approvalRequests, 2);
  assert.equal(metrics.approvalsGranted, 1);
  assert.equal(metrics.approvalsRejected, 0);
  assert.equal(metrics.waitingRuns, 1);
  assert.equal(metrics.approvalRate, 100);
});
