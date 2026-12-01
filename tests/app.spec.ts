import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("discovery is local, responsive, and error-free", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await expect(
    page.getByRole("heading", { name: "Stay curious." }),
  ).toBeVisible();
  await expect(page.getByText("Offline demo", { exact: true })).toBeVisible();
  await expect(page.locator(".video-card")).toHaveCount(8);
  await expect(page.locator(".hero-card img")).toHaveJSProperty(
    "complete",
    true,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("categories filter the demo library and have useful empty states", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Architecture", exact: true }).click();
  await expect(page.locator(".video-card")).toHaveCount(2);
  await page.getByRole("button", { name: "Music", exact: true }).click();
  await expect(page.locator(".empty-state")).toBeVisible();
  await page.getByRole("button", { name: "Show all categories" }).click();
  await expect(page.locator(".video-card")).toHaveCount(8);
});

test("search and clear search work", async ({ page }) => {
  const search = page.getByRole("textbox", {
    name: "Search videos, channels, and playlists",
  });
  await search.fill("Tokyo");
  await search.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Results for “Tokyo”" }),
  ).toBeVisible();
  await expect(page.locator(".video-card")).toHaveCount(1);
  await search.fill("no-such-video");
  await search.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Nothing here just yet." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(
    page.getByRole("heading", { name: "Stay curious." }),
  ).toBeVisible();
});

test("watch later persists across reloads", async ({ page }) => {
  const first = page.locator(".video-card").first();
  await first.getByRole("button", { name: /More options/ }).click();
  await first.getByRole("button", { name: "Watch later", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Your library" })
    .getByRole("button", { name: /Watch later/ })
    .click();
  await expect(page.locator(".video-card")).toHaveCount(4);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Your library" })
    .getByRole("button", { name: /Watch later/ })
    .click();
  await expect(page.locator(".video-card")).toHaveCount(4);
});

test("create a playlist and save a video", async ({ page }) => {
  await page
    .getByRole("navigation", { name: "Your library" })
    .getByRole("button", { name: "Playlists", exact: true })
    .click();
  await page.getByRole("button", { name: "New playlist", exact: true }).click();
  await page.getByLabel("Playlist name").fill("Weekend discoveries");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create playlist", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Weekend discoveries" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Discover" })
    .click();
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  await page
    .getByRole("button", { name: "Save to playlist", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Weekend discoveries/ })
    .click();
  await expect(page.getByRole("dialog").getByText("1 videos")).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.reload();
  await page
    .getByRole("navigation", { name: "Your library" })
    .getByRole("button", { name: "Playlists", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Weekend discoveries" }),
  ).toBeVisible();
});

test("player discloses sample playback, records history, and queues videos", async ({
  page,
}) => {
  await page
    .locator(".video-card")
    .nth(1)
    .getByRole("button", { name: /More options/ })
    .click();
  await page.getByRole("button", { name: "Add to queue", exact: true }).click();
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("DEMO PLAYBACK")).toBeVisible();
  await expect(
    dialog.getByText("Big Buck Bunny", { exact: true }),
  ).toBeVisible();
  await expect(dialog.locator("video")).toHaveJSProperty("readyState", 4, {
    timeout: 15000,
  });
  await expect(dialog.locator(".queue-heading")).toContainText("1");
  await dialog.getByRole("button", { name: "Play next in queue" }).click();
  await expect(dialog.locator(".player-title")).toHaveText(
    "Somewhere, nothing is happening. And that’s everything.",
  );
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  // History is hidden from the compact mobile bottom bar, so use the local navigation trail via storage check there.
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("np:history") || "[]"),
    ),
  ).toEqual(["forest", "architecture"]);
});

test("subscriptions control the local feed", async ({ page }) => {
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Subscriptions" })
    .click();
  await expect(page.locator(".video-card")).toHaveCount(4);
  const nasa = page
    .locator(".channel-card")
    .filter({ has: page.getByRole("heading", { name: "NASA", exact: true }) });
  await nasa.getByRole("button", { name: "Subscribe", exact: true }).click();
  await expect(page.locator(".video-card")).toHaveCount(5);
  await nasa.getByRole("button", { name: "Subscribed", exact: true }).click();
  await expect(page.locator(".video-card")).toHaveCount(4);
});

test("curated collection opens and plays all", async ({ page }) => {
  await page.getByRole("button", { name: "Explore the mix" }).click();
  await expect(
    page.getByRole("heading", { name: "The slow lane", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".video-card")).toHaveCount(6);
  await page.getByRole("button", { name: "Play all", exact: true }).click();
  await expect(
    page.getByRole("dialog").locator(".queue-heading"),
  ).toContainText("5");
});

test("downloads the actual local sample file", async ({ page }) => {
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download demo clip", exact: true })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("newpipe-demo-big-buck-bunny.mp4");
  expect(await download.failure()).toBeNull();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("np:downloads") || "[]"),
    ),
  ).toEqual(["architecture"]);
});

test("settings persist, export library, and switch themes", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "mobile") {
    await page
      .getByRole("button", { name: "Notifications", exact: true })
      .click();
  }
  await page.getByRole("button", { name: "Settings", exact: false }).click();
  await page.getByRole("switch", { name: "Evening mode" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("switch", { name: "Compact library" }).check();
  await expect(page.locator(".app")).toHaveClass(/compact/);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export your library" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("newpipe-library.json");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".app")).toHaveClass(/compact/);
});

test("keyboard search shortcut and desktop navigation work", async ({
  page,
}, testInfo) => {
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("textbox", {
      name: "Search videos, channels, and playlists",
    }),
  ).toBeFocused();
  if (testInfo.project.name === "desktop") {
    await page.getByRole("button", { name: "Trending", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Trending", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Go back", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Stay curious." }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Go forward", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Trending", exact: true }),
    ).toBeVisible();
  }
});

test("search finds local playlists and creators", async ({ page }) => {
  const search = page.getByRole("textbox", {
    name: "Search videos, channels, and playlists",
  });
  await search.fill("The slow lane");
  await search.press("Enter");
  await page
    .getByRole("region", { name: "Matching channels and playlists" })
    .getByRole("button", { name: /The slow lane/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "The slow lane", exact: true }),
  ).toBeVisible();
  await search.fill("NASA");
  await search.press("Enter");
  await expect(
    page
      .getByRole("region", { name: "Matching channels and playlists" })
      .getByRole("button", { name: /NASA/ }),
  ).toBeVisible();
  await expect(page.locator(".video-card")).toHaveCount(1);
});
