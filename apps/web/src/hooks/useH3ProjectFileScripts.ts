import {
  H3_PROJECT_FILE_NAME,
  type EnvironmentId,
  type H3ProjectFile,
  type H3ProjectFileScript,
} from "@h3tools/contracts";
import { parseH3ProjectFile } from "@h3tools/shared/h3ProjectFile";

import { useProjectFileQuery } from "~/components/files/projectFilesQueryState";

const NO_SCRIPTS: ReadonlyArray<H3ProjectFileScript> = [];

export interface H3ProjectFileState {
  status: "loading" | "missing" | "invalid" | "valid";
  file: H3ProjectFile | null;
  scripts: ReadonlyArray<H3ProjectFileScript>;
  refresh: () => void;
}

export function useH3ProjectFileState(
  environmentId: EnvironmentId,
  cwd: string | null,
): H3ProjectFileState {
  const query = useProjectFileQuery(environmentId, cwd ?? "", H3_PROJECT_FILE_NAME, cwd !== null);
  const contents = query.data && !query.data.truncated ? query.data.contents : null;
  const isPending = query.isPending;
  const refresh = query.refresh;
  if (contents === null) {
    return {
      status: isPending ? "loading" : "missing",
      file: null,
      scripts: NO_SCRIPTS,
      refresh,
    } as const;
  }
  const file = parseH3ProjectFile(contents);
  if (file === null) {
    return { status: "invalid", file: null, scripts: NO_SCRIPTS, refresh } as const;
  }
  return { status: "valid", file, scripts: file.scripts ?? NO_SCRIPTS, refresh } as const;
}
