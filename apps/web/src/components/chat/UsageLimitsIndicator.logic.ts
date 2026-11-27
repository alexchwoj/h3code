import type { ServerProvider, ServerProviderUsageWindow } from "@h3tools/contracts";
import {
  collectLimitAccounts,
  collectLimitPools,
  displayLimitWindows,
  type LimitPresentations,
} from "@h3tools/shared/usageLimits";

export type LimitTone = "normal" | "warning" | "error";

export function limitTone(remainingPercent: number): LimitTone {
  if (remainingPercent > 30) return "normal";
  if (remainingPercent > 10) return "warning";
  return "error";
}

export interface ProviderLimitWindow {
  readonly key: string;
  readonly label: string;
  readonly remainingPercent: number;
  readonly tone: LimitTone;
  /** The member window that refills first, so callers can format its reset. */
  readonly nextReset: ServerProviderUsageWindow | null;
}

export interface ProviderLimitSummary {
  readonly driver: ServerProvider["driver"];
  readonly accountCount: number;
  /** Every displayed window, shortest first. */
  readonly windows: readonly ProviderLimitWindow[];
  /** The window with the least headroom, which is what blocks the provider first. */
  readonly tightest: ProviderLimitWindow;
}

/**
 * Pools are judged at the newest probe time rather than the wall clock, so the result is a pure
 * function of the pushed statuses and refreshes with each push.
 */
export function providerLimitSummaries(
  presentations: LimitPresentations,
): readonly ProviderLimitSummary[] {
  const accounts = collectLimitAccounts(presentations);
  const now = Math.max(0, ...accounts.map((account) => Date.parse(account.limits.checkedAt) || 0));
  return collectLimitPools(accounts, now).flatMap((pool) => {
    const windows = displayLimitWindows(pool)
      .filter((window) => window.members.length > 0)
      .map((window) => {
        const remainingPercent = Math.max(0, Math.min(100, window.remainingPercent));
        return {
          key: `${window.kind}:${window.id}`,
          label: window.label,
          remainingPercent,
          tone: limitTone(remainingPercent),
          nextReset: window.resets.find((reset) => reset.at > now)?.member.window ?? null,
        };
      });
    const tightest = windows.reduce<ProviderLimitWindow | undefined>(
      (lowest, window) =>
        lowest === undefined || window.remainingPercent < lowest.remainingPercent ? window : lowest,
      undefined,
    );
    return tightest
      ? [{ driver: pool.driver, accountCount: pool.accounts.length, windows, tightest }]
      : [];
  });
}

const TONE_RANK: Record<LimitTone, number> = { normal: 0, warning: 1, error: 2 };

export function worstTone(summaries: readonly ProviderLimitSummary[]): LimitTone {
  return summaries.reduce<LimitTone>(
    (worst, summary) =>
      TONE_RANK[summary.tightest.tone] > TONE_RANK[worst] ? summary.tightest.tone : worst,
    "normal",
  );
}
