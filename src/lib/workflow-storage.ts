import type { SimulationRun } from "./workflow-simulation";

const STORAGE_KEY = "operational-ai-hub-workflow-runs";
const MAX_SAVED_RUNS = 10;

export function loadWorkflowRuns(): SimulationRun[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const storedRuns = window.localStorage.getItem(STORAGE_KEY);

    if (!storedRuns) {
      return [];
    }

    const parsed: unknown = JSON.parse(storedRuns);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.slice(0, MAX_SAVED_RUNS) as SimulationRun[];
  } catch {
    return [];
  }
}

export function saveWorkflowRuns(runs: SimulationRun[]): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runs.slice(0, MAX_SAVED_RUNS)));
  } catch {
    // Storage may be unavailable or full.
  }
}
