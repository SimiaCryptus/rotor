import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoSelect,
  installDemoCursor,
  runPaletteCommand,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Rotor, a single-file notebook where your notes live in a multi-dimensional cube instead of rigid folders.",
  grid:
    "Here is the starter notebook projected as Topic on the rows and Status across the columns. A note belonging to two topics displays an echo icon.",
  transpose:
    "Watch what happens when we rotate the cube. Pressing Control T transposes rows and columns with a smooth layout animation.",
  modes:
    "You can switch cell display modes on the fly: from full cards, to a compact list of first lines, to a pure count matrix for high-level overviews.",
  pivot:
    "Let's rotate again using the command palette to place Week on the rows, grouping every note by when it was created.",
  views:
    "Rotor also lets you jump instantly between saved views. Here is the Status-only layout, and back to Topic by Status.",
  closing:
    "One underlying cube of notes, rotated into any projection in an instant.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-cube-and-rotation",
    title: "Episode 1 — The Note Cube & Rotation",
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

test("Episode 1: The note cube, rotation, display modes, and saved views", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "The Note Cube & Rotation",
    subtitle:
      "See the same notes from any angle by rotating dimensions across rows and columns.",
    commands: ["Ctrl+T Transpose", "Cell Modes", "Saved Views"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#grid")).toBeVisible();
  await expect(page.locator("#grid .card").first()).toBeVisible();

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "starter-cube",
    "Starter notebook projected as Topic × Status, showing multi-topic echo badges.",
  );

  await narrator.say(page, NARRATION.grid);

  await narrator.speakDuring(page, NARRATION.transpose, async () => {
    await page.keyboard.press("Control+t");
    if (paced) await page.waitForTimeout(700);
  });
  await expect(
    page.locator('.shelf[data-shelf="Rows"] .chip', { hasText: "Status" }),
  ).toBeVisible();
  await demo.capture(
    page,
    "transposed-grid",
    "Transposed grid with Status on rows and Topic on columns.",
  );

  await narrator.speakDuring(page, NARRATION.modes, async () => {
    const modeSel = page.locator('select[aria-label="Cell display mode"]');
    await demoSelect(page, modeSel, "list", paced, 500);
    if (paced) await page.waitForTimeout(500);
    await demoSelect(page, modeSel, "count", paced, 500);
    if (paced) await page.waitForTimeout(600);
  });
  await demo.capture(
    page,
    "count-mode",
    "Count matrix cell mode for high-level overview of note distribution.",
  );

  const modeSel = page.locator('select[aria-label="Cell display mode"]');
  await demoSelect(page, modeSel, "stack", paced, 250);

  await narrator.speakDuring(page, NARRATION.pivot, async () => {
    await runPaletteCommand(page, "rows week", paced);
    if (paced) await page.waitForTimeout(450);
  });
  await expect(
    page.locator('.shelf[data-shelf="Rows"] .chip', { hasText: "Week" }),
  ).toBeVisible();
  await demo.capture(
    page,
    "week-on-rows",
    "Nested rows with Status and Week after pivoting via the command palette.",
  );

  await narrator.speakDuring(page, NARRATION.views, async () => {
    await demoClick(
      page,
      page.locator('#menubar button[role="menuitem"]', { hasText: "View" }),
      paced,
      350,
    );
    await demoClick(
      page,
      page.locator('.ctxmenu button', { hasText: "Saved views" }),
      paced,
      350,
    );
    await demoClick(
      page,
      page.locator('.ctxmenu button', { hasText: "Status only" }),
      paced,
      450,
    );
    if (paced) await page.waitForTimeout(600);
    await page.keyboard.press("1");
    if (paced) await page.waitForTimeout(450);
  });
  await expect(page.locator("#viewName")).toContainText("Topic × Status");
  await demo.capture(
    page,
    "saved-view-return",
    "Switched back to the saved Topic × Status view.",
  );

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
