import {
  threadRuntimeCanArchive,
  type ThreadRuntimeSummary,
} from "@h3tools/client-runtime/state/models";

export function threadCanArchive(runtime: ThreadRuntimeSummary | null | undefined): boolean {
  return threadRuntimeCanArchive(runtime);
}
