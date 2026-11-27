import { createMemoryHistory } from "@tanstack/react-router";
import { scopeThreadRef } from "@h3tools/client-runtime/environment";
import { DEFAULT_CLIENT_SETTINGS } from "@h3tools/contracts/settings";
import type * as Context from "effect/Context";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { AppRoot } from "~/AppRoot";
// The route loads ChatView lazily; importing it here keeps its first transform out of the timeout.
import "~/components/ChatView";
import { __setClientSettingsForTests } from "~/hooks/useSettings";
import { useRightPanelStore } from "~/rightPanelStore";
import { getRouter } from "~/router";
import {
  ENVIRONMENT_ID,
  installFakeEnvironment,
  threadWithHistory,
  type FakeDriver,
} from "../../test/fakeEnvironment";
import { act, render } from "../../test/render";

// The socket is the only fake layer.
vi.mock("../../../../packages/client-runtime/src/connection/driver.ts", async (importOriginal) => {
  const [actual, { fakeDriver }, Layer] = await Promise.all([
    importOriginal<{ readonly ConnectionDriver: Context.Key<unknown, FakeDriver> }>(),
    import("../../test/fakeEnvironment"),
    import("effect/Layer"),
  ]);
  return { ...actual, layer: Layer.succeed(actual.ConnectionDriver, fakeDriver) };
});

// Its own file: the environment keeps the server config of the first test that connects it.
it("a No project thread offers no thread details panel, even from its shortcut", async () => {
  await page.viewport(1280, 800);
  const thread = threadWithHistory("thread-no-project-details", 1);
  using _environment = installFakeEnvironment([thread], { projectIsScratch: true });
  __setClientSettingsForTests({
    ...DEFAULT_CLIENT_SETTINGS,
    onboardingCompletedAt: "2026-01-01T00:00:00.000Z",
  });
  const router = getRouter(
    createMemoryHistory({ initialEntries: [`/${ENVIRONMENT_ID}/${thread.id}`] }),
  );
  await router.load();
  await using _app = await render(<AppRoot router={router} />, { router: false });
  await expect.element(page.getByTestId("composer-editor")).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Toggle right panel", exact: true }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Toggle thread details panel" }))
    .not.toBeInTheDocument();
  await act(() =>
    useRightPanelStore
      .getState()
      .toggleThreadPanel(scopeThreadRef(ENVIRONMENT_ID, thread.id), "popover"),
  );
  await expect
    .element(page.getByRole("region", { name: "Thread details" }))
    .not.toBeInTheDocument();
});
