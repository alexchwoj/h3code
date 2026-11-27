import * as Schema from "effect/Schema";
import { describe, expect, it } from "vite-plus/test";

import { parseH3ProjectFile, H3ProjectFileFromJson } from "./h3ProjectFile.ts";

const decodeJson = Schema.decodeUnknownSync(H3ProjectFileFromJson);

describe("H3ProjectFileFromJson", () => {
  it("decodes lenient JSONC with comments and trailing commas", () => {
    const decoded = decodeJson(`{
      // team scripts
      "iconPath": "assets/logo.svg",
      "scripts": [
        { "name": "Dev", "command": "pnpm dev", "stopOnSettle": true, },
      ],
    }`);

    expect(decoded.iconPath).toBe("assets/logo.svg");
    expect(decoded.scripts?.[0]).toEqual({ name: "Dev", command: "pnpm dev", stopOnSettle: true });
  });
});

describe("parseH3ProjectFile", () => {
  it("reads project defaults from JSONC with a URL in a block comment", () => {
    expect(
      parseH3ProjectFile(`{
        /* See https://h3.hyaxe.com/schema/h3.json */
        "defaultThreadEnvMode": "worktree"
      }`),
    ).toEqual({ defaultThreadEnvMode: "worktree" });
  });
});
