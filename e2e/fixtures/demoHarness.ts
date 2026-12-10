import { existsSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import {
  createDemoHarness,
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
  startStaticServer,
  type EpisodeContext,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const TOKENS_CSS_PATH = path.join(REPO_ROOT, "src", "styles", "themes.css");
const DIST_DIR = path.join(REPO_ROOT, "dist");

export const harness = createDemoHarness({
  projectName: "Rotor",
  brandLabel: "Rotor · Cube Notebook",
  repoRoot: REPO_ROOT,
  repoUrl: "https://github.com/SimiaCryptus/Rotor",
  installCmd: "npm install && npm run build && open dist/rotor.html",
  tokensCssPath: TOKENS_CSS_PATH,
  startServer: async () => {
    const rotorHtml = path.join(DIST_DIR, "rotor.html");
    if (!existsSync(rotorHtml)) {
      throw new Error(
        `Built Rotor bundle not found at ${rotorHtml}. Run "npm run build" in tools/Rotor first.`,
      );
    }
    return startStaticServer({
      rootDir: DIST_DIR,
      defaultFile: "rotor.html",
      mimeTypes: {
        ".webmanifest": "application/manifest+json; charset=utf-8",
      },
    });
  },
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

/**
 * Open Rotor's Command Palette (`Ctrl+K`), type a command with paced typing, and execute it.
 */
export async function runPaletteCommand(
  page: Page,
  command: string,
  paced: boolean,
): Promise<void> {
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
  await page.keyboard.press("Control+k");
  const palIn = page.locator("#palIn");
  await palIn.waitFor({ state: "visible" });
  await demoType(page, palIn, command, paced, 300);
  await page.keyboard.press("Enter");
  await palIn.blur();
  if (paced) await page.waitForTimeout(350);
}

/**
 * Type a note into the Quick Capture bar (`#capture`) and submit it with Enter.
 */
export async function quickCapture(
  page: Page,
  text: string,
  paced: boolean,
): Promise<void> {
  const capture = page.locator("#capture");
  await demoClick(page, capture, paced, 250);
  await demoType(page, capture, text, paced, 250);
  await page.keyboard.press("Enter");
  await capture.blur();
  if (paced) await page.waitForTimeout(350);
}
