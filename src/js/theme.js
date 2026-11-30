// Runtime theme manager built on top of the ThemeCAD-generated manifest (src/styles/themes.js).
// Adding a new theme block to theme.themecad.js and running `npm run theme:solve`
// automatically exposes it in the View -> Theme menu and command palette.
import {
    themes as GENERATED_THEMES,
    defaultTheme,
    getTheme as getThemeMeta,
    applyTheme as applyManifestTheme,
} from "../styles/themes.js";

const THEME_KEY = "rotorui:theme";

const AUTO_OPTION = {
    id: "auto",
    label: "System (auto)",
    colorScheme: "light dark",
    swatches: null,
};

export const THEME_OPTIONS = [AUTO_OPTION, ...GENERATED_THEMES];

const normalizeKey = s => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");

export function findThemeOption(query) {
    const q = normalizeKey(query);
    if (!q || q === "auto" || q === "system") return AUTO_OPTION;
    return (
        GENERATED_THEMES.find(t => normalizeKey(t.id) === q || normalizeKey(t.label) === q) ||
        null
    );
}

export function getTheme() {
    try {
        const stored = localStorage.getItem(THEME_KEY);
        if (stored) {
            const match = findThemeOption(stored);
            if (match) return match.id;
        }
    } catch {
        // Ignore storage errors in restricted contexts.
    }
    return "auto";
}

function resolveAutoMeta() {
    const prefersDark =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    if (prefersDark) {
        return getThemeMeta("dark") || GENERATED_THEMES.find(t => t.colorScheme === "dark") || GENERATED_THEMES[0];
    }
    return getThemeMeta(defaultTheme) || GENERATED_THEMES[0];
}

function updateMetaThemeColor(meta) {
    if (typeof document === "undefined" || !meta?.swatches?.brand) return;
    const el = document.querySelector('meta[name="theme-color"]');
    if (el) el.setAttribute("content", meta.swatches.brand);
}

export function applyTheme(id = getTheme()) {
    const opt = findThemeOption(id) || AUTO_OPTION;
    if (typeof document !== "undefined") {
        const root = document.documentElement;
        if (opt.id === "auto") {
            applyManifestTheme("system", root);
            delete root.dataset.colorScheme;
            updateMetaThemeColor(resolveAutoMeta());
        } else {
            const meta = applyManifestTheme(opt.id, root);
            if (meta?.colorScheme) {
                root.dataset.colorScheme = meta.colorScheme;
            } else {
                delete root.dataset.colorScheme;
            }
            updateMetaThemeColor(meta);
        }
    }
    return opt.id;
}

export function setTheme(id) {
    const valid = applyTheme(id);
    try {
        if (valid === "auto") localStorage.removeItem(THEME_KEY);
        else localStorage.setItem(THEME_KEY, valid);
    } catch {
        // Ignore storage errors in restricted contexts.
    }
    return valid;
}

let initialized = false;

export function initTheme() {
    const active = applyTheme();
    if (!initialized && typeof window !== "undefined" && window.matchMedia) {
        initialized = true;
        const mql = window.matchMedia("(prefers-color-scheme: dark)");
        mql.addEventListener?.("change", () => {
            if (getTheme() === "auto") updateMetaThemeColor(resolveAutoMeta());
        });
    }
    return active;
}
