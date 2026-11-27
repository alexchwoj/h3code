import type { PullRequestChangeBreakdown } from "@h3tools/contracts";
import { summarizeChangedFiles } from "@h3tools/shared/changedFileKind";
import type { ProviderFileStats } from "@h3tools/source-control-core/server/PullRequestProvider";

export function toChangeBreakdown(stats: ProviderFileStats): PullRequestChangeBreakdown {
  if (stats.truncated) return null;
  return summarizeChangedFiles(stats.files);
}
