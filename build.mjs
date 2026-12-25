// Compiles src/ into a self-contained HTML app + PWA assets under dist/:
//   dist/index.html  — Rotor app (Drive activates automatically over HTTPS / localhost;
//                      inert under file:// for downloaded .rotor.html copies)
//
// Drive build configuration comes from (highest to lowest priority):
//   1. process.env (CLI / CI environment variables)
//   2. .env (optional gitignored local override)
//   3. .env.defaults (committed public defaults for rotor.cognotik.com)
//
// Variables:
//   GOOGLE_CLIENT_ID  OAuth 2.0 Web client ID (required to sign in)
//   GOOGLE_API_KEY    API key, used by the Google Picker ("Open from Drive")
//   GOOGLE_APP_ID     Cloud project *number*, used by the Picker to grant drive.file access
import * as esbuild from "esbuild";
import {readFile, writeFile, mkdir, copyFile, chmod} from "node:fs/promises";
import {watch as fsWatch} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const r = p => path.join(root, p);
const argv = new Set(process.argv.slice(2));
const WATCH = argv.has("--watch");
const MINIFY = !argv.has("--no-minify") && !WATCH;

async function loadEnvFile(filePath) {
    try {
        const text = await readFile(filePath, "utf8");
        const parsed = {};
        for (const rawLine of text.split(/\r?\n/)) {
            const line = rawLine.trim();
            if (!line || line.startsWith("#")) continue;
            const eq = line.indexOf("=");
            if (eq <= 0) continue;
            const key = line.slice(0, eq).trim();
            let val = line.slice(eq + 1).trim();
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
                val = val.slice(1, -1);
            parsed[key] = val;
        }
        return parsed;
    } catch {
        return {};
    }
}

const env = {
    ...(await loadEnvFile(r(".env.defaults"))),
    ...(await loadEnvFile(r(".env"))),
    ...process.env,
};

const TEMPLATE = r("src/index.html");
const OUT_HTML = r("dist/index.html");
const CSS_SLOT = "/*@rotor:css*/";
const JS_SLOT = "/*@rotor:js*/";
const CSP_SLOT = "@rotor:csp";
const DATA_TAG = '<script type="application/json" id="rotor-data"></script>';

// Agents speak only to Cognotik (hosted, or a self-hosted server on localhost).
const AI_HOSTS = "https://cognotik.com https://*.cognotik.com http://localhost:* http://127.0.0.1:*";
const MILKDOWN_HOSTS = "https://esm.sh https://cdn.jsdelivr.net https://unpkg.com";

// Content Security Policy: Milkdown CDNs + optional Cognotik agents + Google Identity Services / Picker / Drive v3.
const CSP = [
    "default-src 'none'",
    `script-src 'unsafe-inline' 'unsafe-eval' 'self' ${MILKDOWN_HOSTS} https://accounts.google.com/gsi/client https://apis.google.com https://www.gstatic.com`,
    `style-src 'unsafe-inline' ${MILKDOWN_HOSTS} https://accounts.google.com/gsi/style`,
    "img-src data: blob: 'self' https:",
    `connect-src 'self' ${MILKDOWN_HOSTS} https://www.googleapis.com https://content.googleapis.com https://oauth2.googleapis.com https://accounts.google.com/gsi/ ${AI_HOSTS}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-src https://md2.cognotik.com https://accounts.google.com/gsi/ https://docs.google.com https://drive.google.com https://content.googleapis.com https:",
    "form-action 'none'",
    "base-uri 'none'",
].join("; ") + ";";

const pkg = JSON.parse(await readFile(r("package.json"), "utf8"));
const str = v => JSON.stringify(v || "");

const DEFINE = {
    __APP_VERSION__: str(pkg.version || "1.0.0"),
    __GOOGLE_CLIENT_ID__: str(env.GOOGLE_CLIENT_ID),
    __GOOGLE_API_KEY__: str(env.GOOGLE_API_KEY),
    __GOOGLE_APP_ID__: str(env.GOOGLE_APP_ID),
};

if (!env.GOOGLE_CLIENT_ID) console.warn("⚠ GOOGLE_CLIENT_ID is not set: Google Drive sign-in will not work.");
if (!env.GOOGLE_API_KEY || !env.GOOGLE_APP_ID) console.warn("⚠ GOOGLE_API_KEY / GOOGLE_APP_ID not set: \"Open from Drive\" (Picker) is disabled; Drive's \"Open with\" still works.");

function assemble(tpl, css, js, csp) {
    for (const s of [CSS_SLOT, JS_SLOT, CSP_SLOT, DATA_TAG])
        if (!tpl.includes(s)) throw new Error(`template is missing ${s}`);
    // saveHTML() replaces the first rotor-data block up to the next </script>.
    if (tpl.indexOf(DATA_TAG) > tpl.indexOf(JS_SLOT))
        throw new Error("rotor-data must come before the app script");
    if (/<\/style/i.test(css)) throw new Error("CSS contains </style");
    const safeJs = js.replace(/<\/(script)/gi, "<\\/$1");
    if (safeJs.includes('<script type="application/json" id="rotor-data">'))
        throw new Error("bundle contains a literal rotor-data tag; saveHTML would match it");
    // Function replacers: the bundle contains "$1"/"$2" which string replacement would expand.
    return tpl
        .replace(CSP_SLOT, () => csp)
        .replace(CSS_SLOT, () => css.trim())
        .replace(JS_SLOT, () => safeJs.trim());
}

const out = {css: null, js: null};
let tpl = await readFile(TEMPLATE, "utf8");

async function emit() {
    if (out.css == null || out.js == null) return;
    try {
        const html = assemble(tpl, out.css, out.js, CSP);
        await mkdir(path.dirname(OUT_HTML), {recursive: true});
        await writeFile(OUT_HTML, html);
        console.log(`✓ ${path.relative(root, OUT_HTML)}  ${(Buffer.byteLength(html) / 1024).toFixed(1)} kB${MINIFY ? " (minified)" : ""}`);
    } catch (e) {
        console.error(`✗ build: ${e.message}`);
        if (!WATCH) process.exitCode = 1;
    }
}

// ---- Static-site assets (SVG/PNG icons, manifest, service worker, legal pages) ----
const STATIC_ICONS = [
    "favicon.svg",
    "icon-16.png",
    "favicon-32.png",
    "icon-64.png",
    "icon-128.png",
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "maskable-512.png",
];
const LEGAL_PAGES = ["privacy.html", "terms.html"];
const EMBED_FILES = ["embed.html", "embed.js", "embed.css"];

async function emitSiteAssets() {
    const d = r("dist");
    const libDir = r("dist/lib");
    const docsDir = r("dist/docs");
    await mkdir(d, {recursive: true});
    await mkdir(libDir, {recursive: true});
    await mkdir(docsDir, {recursive: true});
    await Promise.all([
        copyFile(r("src/pwa/manifest.webmanifest"), path.join(d, "manifest.webmanifest")),
        copyFile(r("src/pwa/sw.js"), path.join(d, "sw.js")),
        copyFile(r("src/pwa/robots.txt"), path.join(d, "robots.txt")),
        copyFile(r("src/pwa/llms.txt"), path.join(d, "llms.txt")).catch(() => {}),
        copyFile(r("src/pwa/agents.txt"), path.join(d, "agents.txt")).catch(() => {}),
        copyFile(r("src/pwa/llms.txt"), path.join(d, "llms.txt")),
        ...STATIC_ICONS.map(file => copyFile(r(`src/pwa/${file}`), path.join(d, file))),
        ...LEGAL_PAGES.map(file => copyFile(r(`src/${file}`), path.join(d, file))),
        ...EMBED_FILES.map(file => copyFile(r(`src/embed/${file}`), path.join(libDir, file))),
        copyFile(r("docs/cli.md"), path.join(docsDir, "cli.md")).catch(() => {}),
    ]);
}

const collect = kind => ({
    name: `rotor-collect-${kind}`,
    setup(b) {
        b.onEnd(async res => {
            if (res.errors.length || !res.outputFiles?.length) return;
            out[kind] = res.outputFiles[0].text;
            await emit();
        });
    }
});

const shared = {
    bundle: true,
    write: false,
    minify: MINIFY,
    legalComments: "none",
    charset: "utf8",
    logLevel: "warning",
    external: ["https://*", "http://*"],
};

const jsOpts = {
    ...shared,
    entryPoints: [r("src/js/main.js")],
    outfile: r("dist/rotor.js"),
    format: "iife",
    target: "es2022",
    banner: {js: '"use strict";'},
    define: DEFINE,
    plugins: [collect("js")],
};

const cssOpts = {
    ...shared,
    entryPoints: [r("src/styles/index.css")],
    outfile: r("dist/rotor.css"),
    plugins: [collect("css")],
};

const logLib = label => ({
    name: `rotor-log-${label}`,
    setup(b) {
        b.onEnd(res => {
            if (res.errors.length) return;
            console.log(`✓ dist/lib/${label}${MINIFY ? " (minified)" : ""}`);
        });
    },
});

const libEsmOpts = {
    ...shared,
    write: true,
    entryPoints: [r("src/js/embed/index.js")],
    outfile: r("dist/lib/rotor.js"),
    format: "esm",
    target: "es2022",
    define: { __APP_VERSION__: DEFINE.__APP_VERSION__ },
    plugins: [logLib("rotor.js")],
};

const libUmdOpts = {
    ...shared,
    write: true,
    entryPoints: [r("src/js/embed/index.js")],
    outfile: r("dist/lib/rotor.umd.js"),
    format: "iife",
    globalName: "rotor",
    target: "es2022",
    define: { __APP_VERSION__: DEFINE.__APP_VERSION__ },
    plugins: [logLib("rotor.umd.js")],
};

const cliOpts = {
    bundle: true,
    write: true,
    minify: false,
    legalComments: "none",
    charset: "utf8",
    logLevel: "warning",
    platform: "node",
    format: "esm",
    target: "node22",
    entryPoints: [r("src/js/cli/bin.js")],
    outfile: r("dist/rotor.mjs"),
    banner: {
        js: [
            "#!/usr/bin/env node",
            "// Rotor Standalone Node.js CLI & Library — single-file zero-dependency bundle.",
            "// Download: https://rotor.cognotik.com/rotor.mjs",
            "// Usage:    node rotor.mjs --help",
            "// Library:  import { loadNotebook, addRecord, queryRecords } from './rotor.mjs';",
        ].join("\n"),
    },
    define: { __APP_VERSION__: DEFINE.__APP_VERSION__ },
    plugins: [{
        name: "rotor-log-cli",
        setup(b) {
            b.onEnd(async res => {
                if (res.errors.length) return;
                await chmod(r("dist/rotor.mjs"), 0o755);
                console.log("✓ dist/rotor.mjs (Node.js CLI)");
            });
        },
    }],
};

const allOpts = [jsOpts, cssOpts, libEsmOpts, libUmdOpts, cliOpts];

if (WATCH) {
    const ctxs = await Promise.all(allOpts.map(o => esbuild.context(o)));
    await Promise.all(ctxs.map(c => c.watch()));
    await emitSiteAssets();
    fsWatch(TEMPLATE, async () => {
        try {
            tpl = await readFile(TEMPLATE, "utf8");
            await emit();
            await emitSiteAssets();
        } catch (e) {
            console.error("✗ " + e.message);
        }
    });
    console.log("watching src/ …");
} else {
    try {
        await Promise.all(allOpts.map(o => esbuild.build(o)));
        await emitSiteAssets();
    } catch {
        process.exitCode = 1;
    }
}
