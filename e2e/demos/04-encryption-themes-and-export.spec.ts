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
    "Because Rotor is a local-first single-file notebook, it includes built-in AES encryption, thirteen colour themes, and self-contained saving.",
  capture:
    "First, let's capture a sensitive note containing vault recovery instructions.",
  encrypt:
    "Open the note and click Encrypt. Rotor's password dialog includes a live entropy meter and encrypts the note right in your browser.",
  locked:
    "The card is now locked with AES-GCM encryption, while its coordinates remain visible in the grid.",
  unlock:
    "Click Unlock and enter the passphrase to view the decrypted note for this session, then lock it back when finished.",
  themes:
    "Rotor ships with thirteen perceptual OKLCH themes. Let's switch through Oceanic, Warm, and Synthwave right from the command palette.",
  fileMenu:
    "Finally, open the File menu to see snapshots and portable exports—including Save as HTML, which bundles the entire Rotor app and your notes into one file.",
  closing:
    "Private, customizable, and completely self-contained. That is Rotor.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-encryption-themes-and-export",
    title: "Episode 4 — Encryption, Themes & Portable Saving",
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

test("Episode 4: AES note encryption, OKLCH themes, snapshots, and single-file export", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Encryption, Themes & Portable Saving",
    subtitle:
      "Lock sensitive notes with AES-GCM, switch OKLCH themes, and save as a single HTML file.",
    commands: ["AES-GCM Lock", "13 OKLCH Themes", "Save as HTML"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#grid")).toBeVisible();

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.capture, async () => {
    await quickCapture(
      page,
      "Vault recovery key: rotor-demo-42 topic:AI status:Open",
      paced,
    );
  });
  const secretCard = page.locator("#grid .card", {
    hasText: "Vault recovery key",
  });
  await expect(secretCard).toBeVisible();

  await narrator.speakDuring(page, NARRATION.encrypt, async () => {
    await demoClick(
      page,
      secretCard.getByRole("button", { name: "Open details editor" }),
      paced,
      350,
    );
    await expect(page.locator("#editor.open")).toBeVisible();
    await demoClick(
      page,
      page.locator("#editorBody button", { hasText: "🔒 Encrypt" }),
      paced,
      350,
    );
    const pw1 = page.getByLabel("Password", { exact: true });
    const pw2 = page.getByLabel("Repeat password", { exact: true });
    await expect(pw1).toBeVisible();
    await demoType(page, pw1, "RotorVault#2026!", paced, 300);
    await demoType(page, pw2, "RotorVault#2026!", paced, 300);
    if (paced) await page.waitForTimeout(400);
  });
  await demo.capture(
    page,
    "encrypt-entropy-modal",
    "Password dialog showing live entropy meter before encrypting the note.",
  );

  await demoClick(
    page,
    page.getByRole("button", { name: "Encrypt", exact: true }),
    paced,
    350,
  );
  await expect(page.locator("#editorBody .preview.locked")).toBeVisible();
  await narrator.say(page, NARRATION.locked);
  await demo.capture(
    page,
    "encrypted-note-locked",
    "Encrypted note locked in the grid and side editor.",
  );

  await narrator.speakDuring(page, NARRATION.unlock, async () => {
    await demoClick(
      page,
      page.locator("#editorBody button", { hasText: "Unlock…" }),
      paced,
      350,
    );
    const pw = page.locator('input[aria-label="Password"]');
    await expect(pw).toBeVisible();
    await demoType(page, pw, "RotorVault#2026!", paced, 300);
    await demoClick(
      page,
      page.getByRole("button", { name: "Unlock", exact: true }),
      paced,
      400,
    );
    await expect(page.locator("#editorBody")).toContainText(
      "Vault recovery key: rotor-demo-42",
    );
    if (paced) await page.waitForTimeout(500);
  });
  await demo.capture(
    page,
    "unlocked-session-view",
    "Note decrypted for the current session with one-click Lock control.",
  );

  await demoClick(
    page,
    page.locator("#editorBody button", { hasText: "Lock" }),
    paced,
    250,
  );
  await demoClick(
    page,
    page.locator("#editorBody button", { hasText: "✕ close" }),
    paced,
    250,
  );

  await narrator.speakDuring(page, NARRATION.themes, async () => {
    await runPaletteCommand(page, "theme oceanic", paced);
    if (paced) await page.waitForTimeout(500);
    await runPaletteCommand(page, "theme warm", paced);
    if (paced) await page.waitForTimeout(500);
    await runPaletteCommand(page, "theme synthwave", paced);
    if (paced) await page.waitForTimeout(500);
  });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "synthwave");
  await demo.capture(
    page,
    "synthwave-theme",
    "Rotor workspace styled with the Synthwave OKLCH theme.",
  );

  await narrator.speakDuring(page, NARRATION.fileMenu, async () => {
    await demoClick(
      page,
      page.locator('#menubar button[role="menuitem"]', { hasText: "File" }),
      paced,
      450,
    );
    if (paced) await page.waitForTimeout(600);
  });
  await expect(
    page.locator(".ctxmenu button", { hasText: "Save as HTML file…" }),
  ).toBeVisible();
  await demo.capture(
    page,
    "file-menu-export",
    "File menu showing single-file HTML export, .rotor export, and snapshots.",
  );
  await page.keyboard.press("Escape");

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
