import { expect } from "e2e";

import { test, WEB } from "./h3.ts";

test(
  "A seeded thread opens by its link and shows its history",
  WEB,
  async ({ h3, app, screen }) => {
    const project = await h3.project("demo");
    const thread = await h3.thread({
      project,
      title: "Earlier work",
      messages: ["first", "second"],
    });
    await h3.open(thread);

    await expect(screen.getByText("second fixture turn complete", { exact: false })).toBeVisible();
    await app.screenshot("thread");
  },
);
