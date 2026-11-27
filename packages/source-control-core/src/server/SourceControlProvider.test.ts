import { assert, it } from "@effect/vitest";

import {
  repositoryPathFromRemoteUrl,
  transportSafeSourceControlErrorValue,
} from "./SourceControlProvider.ts";

it("removes URL credentials, query parameters, and fragments from error transport values", () => {
  assert.strictEqual(
    transportSafeSourceControlErrorValue(
      "https://user:secret@example.test/org/repo/pull/42?token=secret#discussion",
    ),
    "https://example.test/org/repo/pull/42",
  );
});

it.each([
  ["git@github.com:H3Tools/h3code.git", "H3Tools/h3code"],
  ["github.com:H3Tools/h3code.git", "H3Tools/h3code"],
  ["gitlab.com:H3Tools/platform/h3code", "H3Tools/platform/h3code"],
  ["https://github.com/H3Tools/h3code.git", "H3Tools/h3code"],
  ["https://github.com/H3Tools/h3code.git?view=compact", "H3Tools/h3code"],
  ["https://github.com/H3Tools/h3code.git#section", "H3Tools/h3code"],
  ["C:/repos/h3code", null],
])("reads the repository path of %s", (remoteUrl, expected) => {
  assert.strictEqual(repositoryPathFromRemoteUrl(remoteUrl), expected);
});
