import { describe, expect, it } from "vite-plus/test";

import {
  H3_MCP_TOOL_NAMES,
  resolveH3McpSummaryAction,
  resolveH3McpToolDefinition,
  resolveH3McpToolPresentation,
} from "./h3McpToolPresentation.ts";

describe("resolveH3McpToolPresentation", () => {
  it("recognizes every H3 tool across provider prefixes and completion suffixes", () => {
    for (const tool of H3_MCP_TOOL_NAMES) {
      const presentation = resolveH3McpToolPresentation(tool);
      for (const prefix of [
        "mcp__h3-code__",
        "mcp__h3_code__",
        "mcp__h3code__",
        "H3-code.",
        "h3code.",
        "h3-code-direct.",
        "mcp__h3_code_direct__",
        "h3_code/",
        "h3code:",
        "mcp_h3-code_",
        "H3 Code ",
        "h3-code · ",
      ]) {
        expect(resolveH3McpToolPresentation(`${prefix}${tool} completed`), tool).toEqual(
          presentation,
        );
      }
      expect(resolveH3McpToolPresentation(`mcp__another-server__${tool}`), tool).toBeNull();
    }
  });

  it("matches OpenCode 2's per-thread server names, whose thread ids hold underscores", () => {
    expect(
      resolveH3McpToolPresentation("h3-code-thread_opencode2-adapter_delegate_task")?.displayName,
    ).toBe("Delegate a child task");
    expect(resolveH3McpToolPresentation("h3-code-thread_opencode2-adapter_not_a_tool")).toBeNull();
  });
});

describe("resolveH3McpToolDefinition", () => {
  it("labels an action tool call as the action it ran", () => {
    expect(
      resolveH3McpToolDefinition("mcp__h3-code__preview_act", { action: "type" })?.labels,
    ).toEqual(resolveH3McpToolDefinition("preview_type")?.labels);
    expect(resolveH3McpToolDefinition("h3_thread_transfer", { action: "fork" })?.displayName).toBe(
      resolveH3McpToolDefinition("h3_thread_fork")?.displayName,
    );
    expect(resolveH3McpToolDefinition("preview_act", { action: "unknown" })?.labels[2]).toBe(
      "Used",
    );
  });
});

describe("resolveH3McpSummaryAction", () => {
  it("summarizes an action tool by the action each call ran", () => {
    expect(resolveH3McpSummaryAction("mcp__h3-code__h3_queue", { action: "list" })).toBe(
      "queue-list",
    );
    expect(resolveH3McpSummaryAction("h3_queue", { action: "edit" })).toBe("queue-edit");
    expect(resolveH3McpSummaryAction("h3_thread_transfer", { action: "status" })).toBe(
      "thread-transfers",
    );
    expect(resolveH3McpSummaryAction("h3_thread_configure", {})).toBe("thread-configuration");
    expect(resolveH3McpSummaryAction("schedule_task", { scheduledTaskId: "task-1" })).toBe(
      "schedule-update",
    );
    expect(resolveH3McpSummaryAction("delegate_task", { task: "x" })).toBe("delegate");
  });
});
