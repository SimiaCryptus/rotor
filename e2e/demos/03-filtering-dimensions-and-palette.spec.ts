import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoType,
  installDemoCursor,
  quickCapture,
  runPaletteCommand,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "As your notebook grows, you can add new dimensions, slice the grid with filters, and drive every operation from the keyboard.",
  addDim:
    "Press slash to open the command palette and run dim add Priority. Rotor adds Priority to the Unused shelf immediately.",
  populate:
    "Let's capture two prioritized tasks with inline tags so we have High and Low priority notes ready to pivot.",
  pivot:
    "Now run rows priority in the command palette to place Priority on the rows and see our notebook organized by urgency.",
  filter:
    "Right-click any column header to focus or hide a value. Here we hide Done notes, placing a removable blacklist token on the Filter shelf.",
  search:
    "Live search in the header narrows every cell instantaneously while keeping the cube structure intact.",
  saveView:
    "Finally, clear the filters and save this layout as a reusable view called Priority Board.",
  closing:
    "Dimensions, filters, and the command palette turn one notebook into as many workspaces as you need.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-filtering-dimensions-and-palette",
    title: "Episode 3 — Dimensions, Filtering & Command Palette",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 3: Custom dimensions, header filtering, live search, and saved views", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Dimensions, Filtering & Command Palette",
    subtitle:
      "Create custom dimensions, slice with whitelist/blacklist filters, and save custom views.",
    commands: ["/ Command Palette", "dim add", "Filter & Search"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#grid")).toBeVisible();

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.addDim, async () => {
    await runPaletteCommand(page, "dim add Priority", paced);
  });
  await expect(
    page.locator('.shelf[data-shelf="Unused"] .chip', { hasText: "Priority" }),
  ).toBeVisible();
  await demo.capture(
    page,
    "added-priority-dimension",
    "Added a new Priority dimension via the command palette.",
  );

  await narrator.speakDuring(page, NARRATION.populate, async () => {
    await quickCapture(
      page,
      "Review security audit topic:AI status:Open priority:High",
      paced,
    );
    await quickCapture(
      page,
      "Archive legacy benchmarks topic:History status:Done priority:Low",
      paced,
    );
  });

  await narrator.speakDuring(page, NARRATION.pivot, async () => {
    await runPaletteCommand(page, "unused topic", paced);
    await runPaletteCommand(page, "rows priority", paced);
  });
  await expect(
    page.locator('.shelf[data-shelf="Rows"] .chip', { hasText: "Priority" }),
  ).toBeVisible();
  await demo.capture(
    page,
    "priority-by-status",
    "Pivoted the cube to Priority × Status.",
  );

  await narrator.speakDuring(page, NARRATION.filter, async () => {
    const doneHeader = page.locator('#grid th[scope="col"]', {
      hasText: "Done",
    });
    await doneHeader.click({ button: "right" });
    const hideBtn = page.locator(".ctxmenu button", {
      hasText: 'Hide “Done”',
    });
    await expect(hideBtn).toBeVisible();
    await demoClick(page, hideBtn, paced, 400);
  });
  await expect(page.locator(".ftok.exclude", { hasText: "Done" })).toBeVisible();
  await demo.capture(
    page,
    "header-blacklist-filter",
    "Hid Done notes using the column header context menu.",
  );

  await narrator.speakDuring(page, NARRATION.search, async () => {
    const search = page.locator("#search");
    await demoClick(page, search, paced, 250);
    await demoType(page, search, "security", paced, 400);
    if (paced) await page.waitForTimeout(500);
  });
  await expect(
    page.locator("#grid .card", { hasText: "Review security audit" }),
  ).toBeVisible();
  await demo.capture(
    page,
    "live-search",
    "Live search filtering cells while preserving the Priority × Status grid.",
  );

  // Clear search before clearing filters and saving view
  await page.locator("#search").fill("");
  await page.locator("#search").press("Escape");

  await narrator.speakDuring(page, NARRATION.saveView, async () => {
    await runPaletteCommand(page, "unfilter", paced);
    await runPaletteCommand(page, "view new Priority Board", paced);
  });
  await expect(page.locator("#viewName")).toContainText("Priority Board");
  await demo.capture(
    page,
    "saved-priority-board",
    "Saved the custom Priority × Status layout as Priority Board.",
  );

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
