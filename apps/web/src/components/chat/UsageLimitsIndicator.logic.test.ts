import {
  EnvironmentId,
  ProviderDriverKind,
  ProviderInstanceId,
  type ServerProvider,
} from "@h3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { limitTone, providerLimitSummaries, worstTone } from "./UsageLimitsIndicator.logic";

function provider(overrides: Partial<ServerProvider>): ServerProvider {
  return {
    instanceId: ProviderInstanceId.make("codex"),
    driver: ProviderDriverKind.make("codex"),
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: { status: "authenticated" },
    checkedAt: "2026-09-03T11:00:00.000Z",
    models: [],
    slashCommands: [],
    skills: [],
    ...overrides,
  };
}

function summariesFor(providers: readonly ServerProvider[]) {
  const presentations = new Map([
    [
      EnvironmentId.make("local"),
      { entry: { target: { label: "Local" } }, serverConfig: { providers } },
    ],
  ]);
  return providerLimitSummaries(presentations);
}

const codex = provider({
  usageLimits: {
    checkedAt: "2026-09-03T11:00:00.000Z",
    windows: [
      { id: "weekly", kind: "weekly", label: "Weekly", usedPercent: 80 },
      {
        id: "five_hour",
        kind: "session",
        label: "5h",
        usedPercent: 25,
        windowDurationMins: 300,
        resetsAt: "2026-09-03T14:00:00.000Z",
      },
    ],
  },
});

describe("providerLimitSummaries", () => {
  it("orders windows shortest first, finds the tightest, and picks the next reset", () => {
    const [summary, ...rest] = summariesFor([codex]);
    expect(rest).toEqual([]);
    expect(summary?.driver).toBe("codex");
    expect(
      summary?.windows.map(({ label, remainingPercent, tone }) => [label, remainingPercent, tone]),
    ).toEqual([
      ["5h", 75, "normal"],
      ["Weekly", 20, "warning"],
    ]);
    expect(summary?.tightest.label).toBe("Weekly");
    expect(summary?.windows[0]?.nextReset?.resetsAt).toBe("2026-09-03T14:00:00.000Z");
    expect(summary?.windows[1]?.nextReset).toBeNull();
  });

  it("skips providers that report no limits or cannot read them", () => {
    expect(
      summariesFor([
        provider({}),
        provider({
          instanceId: ProviderInstanceId.make("claude"),
          driver: ProviderDriverKind.make("claudeAgent"),
          usageLimits: {
            checkedAt: "2026-09-03T11:00:00.000Z",
            windows: [],
            unavailable: { reason: "probeFailed" },
          },
        }),
      ]),
    ).toEqual([]);
  });
});

describe("limitTone", () => {
  it.each([
    [100, "normal"],
    [31, "normal"],
    [30, "warning"],
    [11, "warning"],
    [10, "error"],
    [0, "error"],
  ] as const)("maps %d%% left to %s", (remaining, tone) => {
    expect(limitTone(remaining)).toBe(tone);
  });
});

describe("worstTone", () => {
  it("is the lowest provider's tone, or normal when there are none", () => {
    expect(worstTone([])).toBe("normal");
    expect(worstTone(summariesFor([codex]))).toBe("warning");
  });
});
