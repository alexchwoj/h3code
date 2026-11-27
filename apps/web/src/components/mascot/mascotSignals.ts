import type { SidebarThreadSummary } from "../../types";
import { resolveSidebarThreadStatus } from "../Sidebar.logic";

/** What the mascot needs from the thread list; strings and counts so equality is cheap. */
export interface MascotSummary {
  readonly working: number;
  /** A thread waiting on the user (approval, answer, guest), or null. */
  readonly attention: { readonly key: string; readonly title: string } | null;
  readonly completed: ReadonlySet<string>;
  readonly failed: ReadonlySet<string>;
}

type SummaryThread = Pick<
  SidebarThreadSummary,
  | "environmentId"
  | "id"
  | "title"
  | "latestRun"
  | "hasPendingApprovals"
  | "hasPendingUserInput"
  | "pendingSubagentRequest"
  | "pendingGuestMessageCount"
  | "runtime"
  | "blockedOnThreadWait"
  | "snoozedUntil"
>;

export function summarizeThreads(threads: ReadonlyArray<SummaryThread>): MascotSummary {
  let working = 0;
  let attention: MascotSummary["attention"] = null;
  const completed = new Set<string>();
  const failed = new Set<string>();
  for (const thread of threads) {
    let status = resolveSidebarThreadStatus(thread);
    if (status === "ready" && thread.latestRun?.status === "failed") status = "failed";
    const runKey = `${thread.environmentId}:${thread.id}:${thread.latestRun?.runId ?? ""}`;
    if (status === "working" || status === "preparing") working += 1;
    else if (status === "approval" || status === "input" || status === "request") {
      attention ??= { key: `${runKey}:${status}`, title: thread.title };
    } else if (status === "failed" || status === "limited") failed.add(runKey);
    else if (
      status === "ready" &&
      thread.latestRun?.status === "completed" &&
      !thread.snoozedUntil
    ) {
      completed.add(runKey);
    }
  }
  return { working, attention, completed, failed };
}

export type MascotEvent =
  | { readonly kind: "done"; readonly othersWorking: boolean }
  | { readonly kind: "failed" }
  | { readonly kind: "attention"; readonly title: string };

/**
 * What changed between two summaries. The first summary only sets a baseline, so opening the app
 * does not replay every past completion.
 */
export function diffSummaries(previous: MascotSummary | null, next: MascotSummary): MascotEvent[] {
  if (previous === null) return [];
  const events: MascotEvent[] = [];
  if (next.attention && next.attention.key !== previous.attention?.key) {
    events.push({ kind: "attention", title: next.attention.title });
  }
  for (const key of next.failed) {
    if (!previous.failed.has(key)) {
      events.push({ kind: "failed" });
      break;
    }
  }
  for (const key of next.completed) {
    if (!previous.completed.has(key)) {
      events.push({ kind: "done", othersWorking: next.working > 0 });
      break;
    }
  }
  return events;
}
