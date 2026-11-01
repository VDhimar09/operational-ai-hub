import type { SimulationRun } from "./workflow-simulation";

export interface WorkflowAnalytics {
  totalRuns: number;
  completedRuns: number;
  failedRuns: number;
  rejectedRuns: number;
  waitingRuns: number;
  approvalRequests: number;
  approvalsGranted: number;
  approvalsRejected: number;
  successRate: number;
  approvalRate: number;
}

export function calculateWorkflowAnalytics(runs: SimulationRun[]): WorkflowAnalytics {
  const totalRuns = runs.length;

  const completedRuns = runs.filter((run) => run.completionStatus === "Completed").length;

  const failedRuns = runs.filter((run) => run.completionStatus === "Failed").length;

  const rejectedRuns = runs.filter((run) => run.completionStatus === "Rejected").length;

  const waitingRuns = runs.filter((run) => run.completionStatus === "Waiting for approval").length;

  const approvalRequests = runs.reduce(
    (total, run) =>
      total + run.events.filter((event) => event.type === "approval_requested").length,
    0,
  );

  const approvalsGranted = runs.reduce(
    (total, run) => total + run.events.filter((event) => event.type === "approval_granted").length,
    0,
  );

  const approvalsRejected = runs.reduce(
    (total, run) => total + run.events.filter((event) => event.type === "approval_rejected").length,
    0,
  );

  const decidedApprovals = approvalsGranted + approvalsRejected;

  return {
    totalRuns,
    completedRuns,
    failedRuns,
    rejectedRuns,
    waitingRuns,
    approvalRequests,
    approvalsGranted,
    approvalsRejected,
    successRate: totalRuns === 0 ? 0 : (completedRuns / totalRuns) * 100,
    approvalRate: decidedApprovals === 0 ? 0 : (approvalsGranted / decidedApprovals) * 100,
  };
}
