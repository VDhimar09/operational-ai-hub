import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageContainer, PageHeader } from "@/components/app/shell";
import { Panel } from "@/components/app/ui";
import { workflowNodes } from "@/lib/mock/data";
import {
  resolveApproval,
  startSimulation,
  validateWorkflow,
  type SimulationRun,
  type SimulationStepStatus,
  type SimulationCompletionStatus,
  type WorkflowValidationIssue,
} from "@/lib/workflow-simulation";
import { loadWorkflowRuns, saveWorkflowRuns } from "@/lib/workflow-storage";
import {
  Activity,
  Bot,
  CheckCircle2,
  GitBranch,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
  Bell,
  Clock,
  XCircle,
  Search,
  History,
  Plus,
  Trash2,
} from "lucide-react";

export const Route = createFileRoute("/_layout/workflows")({
  component: WorkflowsPage,
});

const iconMap: Record<string, typeof Bot> = {
  trigger: Zap,
  ai: Sparkles,
  human: Users,
  action: Bot,
  terminal: CheckCircle2,
};

type WorkflowNodeKind = "trigger" | "ai" | "human" | "action" | "terminal";

interface EditableWorkflowNode {
  id: string;
  label: string;
  kind: WorkflowNodeKind;
  desc: string;
}

const workflowPalette: {
  name: string;
  kind: WorkflowNodeKind;
  description: string;
  icon: typeof Bot;
}[] = [
  {
    name: "Trigger",
    kind: "trigger",
    description: "Start the workflow from an event or signal.",
    icon: Zap,
  },
  {
    name: "AI Analysis",
    kind: "ai",
    description: "Analyse and enrich the incoming event.",
    icon: Sparkles,
  },
  {
    name: "Risk Assessment",
    kind: "ai",
    description: "Assess operational risk and potential impact.",
    icon: ShieldCheck,
  },
  {
    name: "Human Approval",
    kind: "human",
    description: "Pause for a human decision before continuing.",
    icon: Users,
  },
  {
    name: "Task Creation",
    kind: "action",
    description: "Create and assign an operational task.",
    icon: Bot,
  },
  {
    name: "Notification",
    kind: "action",
    description: "Notify relevant teams and stakeholders.",
    icon: Bell,
  },
  {
    name: "Resolution",
    kind: "terminal",
    description: "Verify the outcome and close the workflow.",
    icon: CheckCircle2,
  },
];

function statusClasses(status: SimulationStepStatus) {
  switch (status) {
    case "Completed":
      return "bg-emerald-100 text-emerald-800";
    case "Running":
      return "bg-blue-100 text-blue-800";
    case "Waiting for Approval":
      return "bg-amber-100 text-amber-800";
    case "Rejected":
    case "Failed":
      return "bg-red-100 text-red-800";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function completionStatusClasses(status: SimulationCompletionStatus) {
  switch (status) {
    case "Completed":
      return "bg-emerald-100 text-emerald-800";
    case "Waiting for approval":
      return "bg-amber-100 text-amber-800";
    case "Rejected":
    case "Failed":
      return "bg-red-100 text-red-800";
    default:
      return "bg-blue-100 text-blue-800";
  }
}

function WorkflowsPage() {
  const [currentRun, setCurrentRun] = useState<SimulationRun | null>(null);
  const [history, setHistory] = useState<SimulationRun[]>([]);
  const [message, setMessage] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [validationIssues, setValidationIssues] = useState<WorkflowValidationIssue[]>([]);

  // Phase 4.3: Editable workflow steps.
  const [nodes, setNodes] = useState<EditableWorkflowNode[]>(() =>
    workflowNodes.map((node) => ({
      ...node,
      kind: node.kind as WorkflowNodeKind,
    })),
  );

  // Phase 4.1: Search and status filters.
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | SimulationCompletionStatus>("All");

  // Restore previously saved workflow history when the page loads.
  useEffect(() => {
    const savedRuns = loadWorkflowRuns();

    setHistory(savedRuns);
    setCurrentRun(savedRuns[0] ?? null);
    setHistoryLoaded(true);
  }, []);

  // Save workflow history whenever it changes.
  useEffect(() => {
    if (historyLoaded) {
      saveWorkflowRuns(history);
    }
  }, [history, historyLoaded]);

  // Add a new workflow step from the palette.
  function addWorkflowNode(template: (typeof workflowPalette)[number]) {
    if (template.kind === "human" && nodes.some((node) => node.id === "approval")) {
      setMessage("Your workflow already contains a Human Approval step.");
      return;
    }

    let id = template.kind === "human" ? "approval" : `${template.kind}-${Date.now()}`;

    while (nodes.some((node) => node.id === id)) {
      id = `${template.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }

    const newNode: EditableWorkflowNode = {
      id,
      label: template.name,
      kind: template.kind,
      desc: template.description,
    };

    setNodes((previous) => [...previous, newNode]);
    setCurrentRun(null);
    setValidationIssues([]);
    setMessage(`${template.name} added to the workflow.`);
  }

  // Remove a workflow step.
  function removeWorkflowNode(nodeId: string) {
    const nodeToRemove = nodes.find((node) => node.id === nodeId);

    if (!nodeToRemove) return;

    setNodes((previous) => previous.filter((node) => node.id !== nodeId));

    setCurrentRun(null);
    setValidationIssues([]);
    setMessage(`${nodeToRemove.label} removed. Validate the workflow before running it.`);
  }

  // Validate and simulate the edited workflow.
  function simulate() {
    const issues = validateWorkflow(nodes);

    setValidationIssues(issues);

    if (issues.length > 0) {
      setMessage("Workflow validation failed. Please fix the issues below.");
      return;
    }

    const run = startSimulation(nodes, `SIM-${Date.now()}`, new Date().toISOString());

    setCurrentRun(run);
    setHistory((previous) => [run, ...previous].slice(0, 10));

    setMessage("Workflow validation passed. Simulation started successfully.");
  }

  // Resolve human approval.
  function decideApproval(decision: "approve" | "reject") {
    if (!currentRun) return;

    const updatedRun = resolveApproval(currentRun, decision);

    setCurrentRun(updatedRun);

    setHistory((previous) => previous.map((run) => (run.id === updatedRun.id ? updatedRun : run)));

    setMessage(
      decision === "approve"
        ? `Simulation finished with status: ${updatedRun.completionStatus}.`
        : "Approval rejected. Remaining steps were not executed.",
    );
  }

  // Phase 4.1: Filter execution history by ID and status.
  const filteredHistory = history.filter((run) => {
    const matchesSearch = run.id.toLowerCase().includes(searchTerm.trim().toLowerCase());

    const matchesStatus = statusFilter === "All" || run.completionStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const waitingForApproval = currentRun?.completionStatus === "Waiting for approval";

  const completedSteps =
    currentRun?.steps.filter((step) => step.status === "Completed").length ?? 0;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Workflows"
        title="Workflow Builder"
        description="Explore operational playbooks with a deterministic local simulation and human approval."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                setMessage(
                  "Workflow templates are sample data. Template selection is not implemented yet.",
                )
              }
              className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-accent/40"
            >
              Templates
            </button>

            <button
              type="button"
              onClick={() =>
                setMessage(
                  "Draft creation is not implemented yet. You can simulate the existing workflow below.",
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <GitBranch className="h-3.5 w-3.5" />
              New workflow
            </button>
          </>
        }
      />

      {message && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-lg border border-border bg-card p-3 text-sm"
        >
          {message}
        </div>
      )}

      {validationIssues.length > 0 && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <XCircle className="h-4 w-4" />
            Workflow validation failed
          </div>

          <ul className="mt-3 space-y-2">
            {validationIssues.map((issue, index) => (
              <li key={`${issue.code}-${index}`} className="text-xs text-red-700">
                • {issue.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Workflow palette */}
        <Panel>
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Palette
          </div>

          <div className="space-y-2">
            {workflowPalette.map((item) => {
              const ApprovalIcon = item.icon;
              const approvalAlreadyExists =
                item.kind === "human" && nodes.some((node) => node.id === "approval");

              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => addWorkflowNode(item)}
                  disabled={approvalAlreadyExists}
                  title={
                    approvalAlreadyExists
                      ? "Only one Human Approval step is allowed."
                      : `Add ${item.name}`
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-border bg-card px-3 py-2 text-left text-xs transition-colors hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex items-center gap-2">
                    <ApprovalIcon className="h-3.5 w-3.5 text-primary" />
                    {item.name}
                  </span>

                  <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-[11px] text-muted-foreground">
            Select a step to add it to the end of your workflow.
          </p>
        </Panel>
        {/* Workflow builder */}
        <Panel className="relative overflow-hidden lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Cyber Incident Response — v4.3</div>
              <div className="text-xs text-muted-foreground">
                Editable workflow · Local deterministic simulation
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2 py-1 font-medium text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Draft demo
              </span>

              <button
                type="button"
                onClick={simulate}
                className="rounded-lg border border-border px-3 py-1.5 hover:bg-accent/30"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5" />
                  Simulate
                </span>
              </button>
            </div>
          </div>

          {/* Editable workflow nodes */}
          <div className="relative overflow-x-auto rounded-2xl border border-dashed border-border bg-card p-6">
            {nodes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center">
                <GitBranch className="mx-auto h-7 w-7 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">Your workflow is empty</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add steps from the palette to start building your workflow.
                </p>
              </div>
            ) : (
              <div className="flex min-w-[900px] items-start gap-3">
                {nodes.map((node, index) => {
                  const Icon = iconMap[node.kind] ?? Bot;
                  const step = currentRun?.steps.find((item) => item.nodeId === node.id);

                  return (
                    <div key={node.id} className="flex items-start gap-3">
                      <div className="w-44 rounded-xl border border-border bg-card p-3 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <Icon className="h-3.5 w-3.5" />
                            </div>

                            <span className="text-xs font-semibold">{node.label}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeWorkflowNode(node.id)}
                            aria-label={`Remove ${node.label}`}
                            title={`Remove ${node.label}`}
                            className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                          {node.desc}
                        </p>

                        {step && (
                          <div
                            className={`mt-3 inline-flex rounded-full px-2 py-1 text-[10px] font-medium ${statusClasses(step.status)}`}
                          >
                            {step.status}
                          </div>
                        )}
                      </div>

                      {index < nodes.length - 1 && (
                        <div className="mt-8 flex items-center text-muted-foreground">
                          <GitBranch className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Panel>
      </div>

      {/* Execution controls and details */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Human Approval</h2>
          </div>

          {waitingForApproval ? (
            <div className="mt-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-800">Approval required</p>
                <p className="mt-1 text-xs text-amber-700">
                  The simulation is paused until a human decision is made.
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => decideApproval("approve")}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => decideApproval("reject")}
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">
              Run a workflow simulation to reach the human approval stage.
            </p>
          )}
        </Panel>

        <Panel>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Execution Summary</h2>
          </div>

          {!currentRun ? (
            <div className="mt-4 rounded-lg border border-dashed border-border p-5 text-center">
              <Activity className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">No simulation selected</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Select Simulate to start a workflow execution.
              </p>
            </div>
          ) : (
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Completion status</span>

                <span
                  className={`rounded-full px-2 py-1 text-xs font-medium ${completionStatusClasses(currentRun.completionStatus)}`}
                >
                  {currentRun.completionStatus}
                </span>
              </div>

              <div className="mt-3 text-xs text-muted-foreground">Run ID: {currentRun.id}</div>

              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                Started: {new Date(currentRun.startedAt).toLocaleString()}
              </div>

              <div className="mt-2 text-xs text-muted-foreground">
                Steps completed: {completedSteps}/{currentRun.steps.length}
              </div>

              {currentRun.failureReason && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
                  <div className="text-xs font-semibold text-red-800">Failure reason</div>
                  <p className="mt-1 text-xs text-red-700">{currentRun.failureReason}</p>
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>
      {/* Simulated execution timeline */}
      {currentRun && (
        <Panel className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Simulated Execution Timeline</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Chronological record of workflow events.
              </p>
            </div>

            <span className="rounded-full bg-muted px-2 py-1 text-xs">
              {currentRun.events.length} events
            </span>
          </div>

          {currentRun.events.length === 0 ? (
            <p className="mt-4 text-xs text-muted-foreground">No execution events recorded.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {currentRun.events.map((event) => {
                const isFailure =
                  event.type === "step_failed" ||
                  event.type === "workflow_failed" ||
                  event.type === "approval_rejected";

                const isApproval = event.type === "approval_requested";

                const EventIcon = isFailure
                  ? XCircle
                  : isApproval
                    ? ShieldCheck
                    : event.type === "workflow_started"
                      ? Activity
                      : CheckCircle2;

                const iconColour = isFailure
                  ? "text-red-600 bg-red-100"
                  : isApproval
                    ? "text-amber-700 bg-amber-100"
                    : "text-emerald-700 bg-emerald-100";

                return (
                  <div key={event.id} className="flex items-start gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${iconColour}`}
                    >
                      <EventIcon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">{event.message}</p>

                      {event.nodeId && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Workflow node: {event.nodeId}
                        </p>
                      )}

                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {new Date(event.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
            These are simulated event timestamps, not actual operational execution times.
          </p>
        </Panel>
      )}

      {/* Phase 4.1: Execution History */}
      <Panel className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">Execution History</h2>
            </div>

            <p className="mt-1 text-xs text-muted-foreground">
              Search, filter and inspect previous workflow executions.
            </p>
          </div>

          <span className="text-xs text-muted-foreground">
            {filteredHistory.length} of {history.length} runs · Saved locally
          </span>
        </div>

        {/* Search and filters */}
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by simulation ID..."
              aria-label="Search workflow executions"
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as "All" | SimulationCompletionStatus)
            }
            aria-label="Filter executions by status"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="All">All statuses</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
            <option value="Rejected">Rejected</option>
            <option value="Waiting for approval">Waiting for approval</option>
            <option value="In progress">In progress</option>
          </select>
        </div>

        {/* History records */}
        {history.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <History className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No executions yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Select Simulate to start your first workflow run.
            </p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <Search className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No matching executions</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try another simulation ID or status filter.
            </p>

            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("All");
              }}
              className="mt-3 text-xs font-medium text-primary hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredHistory.map((run) => {
              const runCompletedSteps = run.steps.filter(
                (step) => step.status === "Completed",
              ).length;

              const isSelected = currentRun?.id === run.id;

              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => {
                    setCurrentRun(run);
                    setMessage("");
                    setValidationIssues([]);
                  }}
                  aria-pressed={isSelected}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    isSelected ? "border-primary bg-primary/5" : "border-border hover:bg-accent/30"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{run.id}</span>

                        {isSelected && (
                          <span className="text-[10px] font-medium text-primary">Selected</span>
                        )}
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {new Date(run.startedAt).toLocaleString()}
                      </div>

                      <div className="mt-2 text-xs text-muted-foreground">
                        {runCompletedSteps}/{run.steps.length} steps completed
                        {" · "}
                        {run.events.length} events
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-1 text-[10px] font-medium ${completionStatusClasses(run.completionStatus)}`}
                      >
                        {run.completionStatus}
                      </span>

                      <span className="text-xs font-medium text-primary">View details →</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Panel>
    </PageContainer>
  );
}
