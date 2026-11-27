import {
  H3_PROJECT_FILE_NAME,
  type EnvironmentId,
  type ProjectReadFileResult,
  type H3ProjectFile,
} from "@h3tools/contracts";
import { parseH3ProjectFile } from "@h3tools/shared/h3ProjectFile";
import { executeAtomQuery } from "@h3tools/client-runtime/state/runtime";
import { AsyncResult } from "effect/reactivity";

import {
  getProjectFileQueryAtom,
  resolveProjectFileQueryData,
} from "~/components/files/projectFilesQueryState";
import { appAtomRegistry } from "~/rpc/atomRegistry";

function toH3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
  result: ProjectReadFileResult | null,
): H3ProjectFile | null {
  const data = resolveProjectFileQueryData(
    environmentId,
    workspaceRoot,
    H3_PROJECT_FILE_NAME,
    result,
  );
  if (data === null || data.exists === false || data.truncated) return null;
  return parseH3ProjectFile(data.contents);
}

export async function readH3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
  signal?: AbortSignal,
): Promise<H3ProjectFile | null> {
  const result = await executeAtomQuery(
    appAtomRegistry,
    getProjectFileQueryAtom(environmentId, workspaceRoot, H3_PROJECT_FILE_NAME),
    { reportDefect: false, reportFailure: false, signal },
  );
  return toH3ProjectFile(
    environmentId,
    workspaceRoot,
    result._tag === "Success" ? result.value : null,
  );
}

/** The project's h3.json from an earlier read, or `undefined` when none has loaded yet. */
export function peekH3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
): H3ProjectFile | null | undefined {
  const result = appAtomRegistry.get(
    getProjectFileQueryAtom(environmentId, workspaceRoot, H3_PROJECT_FILE_NAME),
  );
  return AsyncResult.isSuccess(result)
    ? toH3ProjectFile(environmentId, workspaceRoot, result.value)
    : undefined;
}
