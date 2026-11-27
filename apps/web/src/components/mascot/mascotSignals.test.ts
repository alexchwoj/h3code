import { EnvironmentId, ThreadId } from "@h3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { diffSummaries, summarizeThreads } from "./mascotSignals";

type Thread = Parameters<typeof summarizeThreads>[0][number];

function thread(id: string, overrides: Partial<Thread> = {}): Thread {
  return {
    environmentId: EnvironmentId.make("env"),
    id: ThreadId.make(id),
    title: `Thread ${id}`,
    latestRun: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    pendingSubagentRequest: null,
    pendingGuestMessageCount: 0,
    runtime: null,
    blockedOnThreadWait: false,
    snoozedUntil: null,
    ...overrides,
  } as Thread;
}

const running = { runtime: { status: "running" } } as Partial<Thread>;
const completed = (runId: string) =>
  ({ latestRun: { runId, status: "completed" } }) as Partial<Thread>;
const failed = (runId: string) =>
  ({
    runtime: { status: "failed", lastErrorClass: null },
    latestRun: { runId, status: "failed" },
  }) as Partial<Thread>;

describe("summarizeThreads", () => {
  it("counts working threads and keeps the first one waiting on the user", () => {
    const summary = summarizeThreads([
      thread("a", running),
      thread("b", running),
      thread("c", { hasPendingApprovals: true }),
      thread("d", { hasPendingUserInput: true }),
    ]);
    expect(summary.working).toBe(2);
    expect(summary.attention?.title).toBe("Thread c");
  });

  it("does not count a snoozed thread's completion", () => {
    const summary = summarizeThreads([
      thread("a", { ...completed("r1"), snoozedUntil: "2099-01-01T00:00:00.000Z" }),
    ]);
    expect(summary.completed.size).toBe(0);
  });
});

describe("diffSummaries", () => {
  it("treats the first summary as a baseline, so old completions are not replayed", () => {
    expect(diffSummaries(null, summarizeThreads([thread("a", completed("r1"))]))).toEqual([]);
  });

  it("reports a run that just finished, and whether others are still working", () => {
    const before = summarizeThreads([thread("a", running), thread("b", running)]);
    const after = summarizeThreads([thread("a", completed("r1")), thread("b", running)]);
    expect(diffSummaries(before, after)).toEqual([{ kind: "done", othersWorking: true }]);
  });

  it("reports a new failure and a new request for the user once each", () => {
    const before = summarizeThreads([thread("a", running), thread("b", running)]);
    const after = summarizeThreads([
      thread("a", failed("r1")),
      thread("b", { hasPendingUserInput: true }),
    ]);
    expect(diffSummaries(before, after)).toEqual([
      { kind: "attention", title: "Thread b" },
      { kind: "failed" },
    ]);
    expect(diffSummaries(after, after)).toEqual([]);
  });
});
