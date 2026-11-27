import { expect } from "e2e";

import { test, WEB } from "./h3.ts";

test(
  "Tab moves from the add-project Git URL field to its submit button",
  WEB,
  async ({ h3, app, screen, browser }) => {
    await h3.project("demo");
    await h3.open();

    await screen.getByRole("combobox", "Projects").tap();
    await screen.getByRole("option", "Add project").tap();
    await screen.getByText("Git URL").tap();
    await screen.getByRole("combobox").fill("https://github.com/alexchwoj/h3code.git");
    const submit = screen.getByRole("button", "Continue (Enter)");
    await expect(submit).toBeEnabled();

    await browser.keyboard.press("Tab");
    await app.screenshot("after-tab");
    await expect(submit).toBeFocused();
  },
);
