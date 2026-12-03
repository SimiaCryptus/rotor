import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
  quickCapture,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Every view in Rotor is writable. Let's capture new notes, edit Markdown, and update coordinates directly inside the grid.",
  capture:
    "At the bottom, Quick Capture parses inline dimension tags. Typing topic colon AI and status colon in progress drops the note straight into that intersection.",
  newValue:
    "If you mention a new value like topic colon Design alongside topic colon AI, Rotor creates the Design row on the fly and places an echo of the note in both rows.",
  sideEditor:
    "Click any note to open the side editor. You can edit in rich WYSIWYG mode or toggle to raw Markdown source with a live preview.",
  coords:
    "Under Coordinates, you can inspect and change any dimension directly—and see every cell placement listed below.",
  drag:
    "Dragging a card from Open to Done updates only the Status dimension while preserving its Topic, and Control Z undoes the move cleanly.",
  closing:
    "Write once, edit anywhere, and every projection stays in sync.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-capture-and-editing",
    title: "Episode 2 — Quick Capture & Writable Projections",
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

test("Episode 2: Quick capture, Markdown editing, multi-coordinates, and drag-to-move", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Quick Capture & Writable Projections",
    subtitle:
      "Add notes with inline coordinates, edit Markdown, and move cards directly across cells.",
    commands: ["Quick Capture", "Markdown Editor", "Drag & Undo"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#grid")).toBeVisible();

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.capture, async () => {
    await quickCapture(
      page,
      'Draft Q4 roadmap topic:AI status:"In progress"',
      paced,
    );
  });
  const roadmapCard = page.locator("#grid .card", {
    hasText: "Draft Q4 roadmap",
  });
  await expect(roadmapCard).toBeVisible();
  await demo.capture(
    page,
    "quick-capture",
    "Captured a new note directly into the AI × In progress cell.",
  );

  await narrator.speakDuring(page, NARRATION.newValue, async () => {
    await quickCapture(
      page,
      "Refresh icon system topic:Design topic:AI status:Open",
      paced,
    );
  });
  await expect(
    page.locator("#grid th.rh", { hasText: "Design" }),
  ).toBeVisible();
  await expect(
    page.locator("#grid .card", { hasText: "Refresh icon system" }),
  ).toHaveCount(2);
  await demo.capture(
    page,
    "auto-created-value",
    "Quick capture created the Design row and placed an echo of the note in both AI and Design.",
  );

  await narrator.speakDuring(page, NARRATION.sideEditor, async () => {
    await demoClick(page, roadmapCard, paced, 400);
    await expect(page.locator("#editor.open")).toBeVisible();
    const toggleBtn = page.locator("#editor .editor-mode-toggle", {
      hasText: "Source code",
    });
    await demoClick(page, toggleBtn, paced, 350);
    const ta = page.locator('#editorBody textarea[aria-label="Note content (Markdown)"]');
    await expect(ta).toBeVisible();
    await demoType(
      page,
      ta,
      "**Draft Q4 roadmap** — align AI agents, offline sync, and theme polish.",
      paced,
      300,
    );
  });
  await demo.capture(
    page,
    "side-editor-markdown",
    "Side panel editor in Markdown source mode with live rendered preview.",
  );

  await narrator.speakDuring(page, NARRATION.coords, async () => {
    const statusSel = page.locator('#editorBody select[aria-label="Status"]');
    await demoSelect(page, statusSel, "v_done", paced, 400);
    if (paced) await page.waitForTimeout(450);
  });
  await expect(
    page.locator('td.cell[data-r="0"][data-c="2"] .card', {
      hasText: "Draft Q4 roadmap",
    }),
  ).toBeVisible();
  await demo.capture(
    page,
    "updated-coordinates",
    "Updating Status in the side editor moved the note to the Done column immediately.",
  );

  // Close side panel to give the grid full breathing room for drag-and-drop
  await demoClick(
    page,
    page.locator("#editorBody button", { hasText: "✕ close" }),
    paced,
    250,
  );

  await narrator.speakDuring(page, NARRATION.drag, async () => {
    const designCard = page
      .locator('td.cell[data-r="2"][data-c="0"] .card', {
        hasText: "Refresh icon system",
      });
    // Row 2 is Design (0=AI, 1=History, 2=Design), Col 2 is Done (0=Open, 1=In progress, 2=Done)
    const doneCell = page.locator('td.cell[data-r="2"][data-c="2"]');
    await designCard.dragTo(doneCell);
    if (paced) await page.waitForTimeout(700);
    await expect(doneCell.locator(".card", { hasText: "Refresh icon system" })).toBeVisible();
    await page.keyboard.press("Control+z");
    if (paced) await page.waitForTimeout(500);
  });
  await demo.capture(
    page,
    "drag-and-undo",
    "Dragged card across Status columns and restored it cleanly with Undo.",
  );

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
