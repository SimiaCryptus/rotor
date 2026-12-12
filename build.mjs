// Compiles src/ into self-contained HTML files:
//   dist/rotor.html        — standalone single-file utility (no Google code paths active)
//   dist/drive/index.html  — Google Drive app (Open with / New / Picker / autosave to Drive)
//
// Drive build configuration comes from the environment:
//   GOOGLE_CLIENT_ID  OAuth 2.0 Web client ID (required to sign in)
//   GOOGLE_API_KEY    API key, used by the Google Picker ("Open from Drive")
//   GOOGLE_APP_ID     Cloud project *number*, used by the Picker to grant drive.file access
import * as esbuild from "esbuild";
import {readFile, writeFile, mkdir, copyFile} from "node:fs/promises";
import {watch as fsWatch} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const r = p => path.join(root, p);
const argv = new Set(process.argv.slice(2));
const WATCH = argv.has("--watch");
const MINIFY = !argv.has("--no-minify") && !WATCH;
const env = process.env;

const TEMPLATE = r("src/index.html");
const CSS_SLOT = "/*@rotor:css*/";
const JS_SLOT = "/*@rotor:js*/";
const CSP_SLOT = "@rotor:csp";
const DATA_TAG = '<script type="application/json" id="rotor-data"></script>';

// Agents speak only to Cognotik (hosted, or a self-hosted server on localhost).
const AI_HOSTS = "https://cognotik.com https://*.cognotik.com http://localhost:* http://127.0.0.1:*";
const MILKDOWN_HOSTS = "https://esm.sh https://cdn.jsdelivr.net https://unpkg.com";

const CSP_STANDALONE = [
    "default-src 'none'",
     `script-src 'unsafe-inline' 'unsafe-eval' 'self' ${MILKDOWN_HOSTS}`,
    `style-src 'unsafe-inline' ${MILKDOWN_HOSTS}`,
    "img-src data: blob: 'self'",
    `connect-src 'self' ${MILKDOWN_HOSTS} ${AI_HOSTS}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "form-action 'none'",
    "base-uri 'none'",
].join("; ") + ";";

// Google Identity Services (token popup) + Google Picker + Drive REST API, nothing else.
const CSP_DRIVE = [
    "default-src 'none'",
     `script-src 'unsafe-inline' 'unsafe-eval' 'self' ${MILKDOWN_HOSTS} https://accounts.google.com/gsi/client https://apis.google.com https://www.gstatic.com`,
    `style-src 'unsafe-inline' ${MILKDOWN_HOSTS} https://accounts.google.com/gsi/style`,
    "img-src data: blob: 'self' https://*.googleusercontent.com https://*.gstatic.com",
    `connect-src 'self' ${MILKDOWN_HOSTS} https://www.googleapis.com https://content.googleapis.com https://accounts.google.com/gsi/ ${AI_HOSTS}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-src https://accounts.google.com/gsi/ https://docs.google.com https://drive.google.com https://content.googleapis.com",
    "form-action 'none'",
    "base-uri 'none'",
].join("; ") + ";";

const pkg = JSON.parse(await readFile(r("package.json"), "utf8"));
const str = v => JSON.stringify(v || "");

const TARGETS = {
    standalone: {
        out: r("dist/rotor.html"),
        csp: CSP_STANDALONE,
        define: {
            __APP_VERSION__: str(pkg.version || "1.0.0"),
            __DRIVE__: "false",
            __GOOGLE_CLIENT_ID__: '""',
            __GOOGLE_API_KEY__: '""',
            __GOOGLE_APP_ID__: '""',
        },
    },
    drive: {
        out: r("dist/drive/index.html"),
        csp: CSP_DRIVE,
        define: {
            __APP_VERSION__: str(pkg.version || "1.0.0"),
            __DRIVE__: "true",
            __GOOGLE_CLIENT_ID__: str(env.GOOGLE_CLIENT_ID),
            __GOOGLE_API_KEY__: str(env.GOOGLE_API_KEY),
            __GOOGLE_APP_ID__: str(env.GOOGLE_APP_ID),
        },
    },
};

if (!env.GOOGLE_CLIENT_ID) console.warn("⚠ GOOGLE_CLIENT_ID is not set: the Drive build will load but cannot sign in.");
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

const out = {css: null, js: {}};
let tpl = await readFile(TEMPLATE, "utf8");

async function emit(name) {
    const t = TARGETS[name];
    if (out.css == null || out.js[name] == null) return;
    try {
        const html = assemble(tpl, out.css, out.js[name], t.csp);
        await mkdir(path.dirname(t.out), {recursive: true});
        await writeFile(t.out, html);
        console.log(`✓ ${path.relative(root, t.out)}  ${(Buffer.byteLength(html) / 1024).toFixed(1)} kB${MINIFY ? " (minified)" : ""}`);
    } catch (e) {
        console.error(`✗ ${name}: ${e.message}`);
        if (!WATCH) process.exitCode = 1;
    }
}

const emitAll = () => Promise.all(Object.keys(TARGETS).map(emit));
// ---- Static-site assets (SVG/PNG icons, manifest, service worker), emitted next to each target ----
// dist/         → rotor.html (+ PWA assets)
// dist/drive/   → index.html (+ PWA assets): upload this folder as-is to the Drive "Open URL"
const SITES = [["dist", "rotor.html"], ["dist/drive", "index.html"]];
const STATIC_ICONS = [
    "favicon.svg",
    "favicon-32.png",
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "maskable-512.png",
];
async function emitSiteAssets(dir, entry) {
     const d = r(dir);
     await mkdir(d, {recursive: true});
     const sub = s => s.replaceAll("./rotor.html", "./" + entry);
     const manifest = sub(await readFile(r("src/pwa/manifest.webmanifest"), "utf8"));
     const sw = sub(await readFile(r("src/pwa/sw.js"), "utf8"));
     await Promise.all([
         writeFile(path.join(d, "manifest.webmanifest"), manifest),
         writeFile(path.join(d, "sw.js"), sw),
         ...STATIC_ICONS.map(file => copyFile(r(`src/pwa/${file}`), path.join(d, file))),
     ]);
}
const emitPwaAssets = () => Promise.all(SITES.map(([dir, entry]) => emitSiteAssets(dir, entry)));


const collect = (kind, name) => ({
    name: `rotor-collect-${kind}-${name || "all"}`,
    setup(b) {
        b.onEnd(async res => {
            if (res.errors.length || !res.outputFiles?.length) return;
            const text = res.outputFiles[0].text;
            if (kind === "css") {
                out.css = text;
                await emitAll();
            } else {
                out.js[name] = text;
                await emit(name);
            }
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

const jsOpts = name => ({
    ...shared,
    entryPoints: [r("src/js/main.js")],
    outfile: r(`dist/${name}.js`),
    format: "iife",
    target: "es2022",
    banner: {js: '"use strict";'},
    define: TARGETS[name].define,
    plugins: [collect("js", name)],
});

const cssOpts = {
    ...shared,
    entryPoints: [r("src/styles/index.css")],
    outfile: r("dist/rotor.css"),
    plugins: [collect("css")],
};

const allOpts = [...Object.keys(TARGETS).map(jsOpts), cssOpts];

if (WATCH) {
    const ctxs = await Promise.all(allOpts.map(o => esbuild.context(o)));
    await Promise.all(ctxs.map(c => c.watch()));
    await emitPwaAssets();
    fsWatch(TEMPLATE, async () => {
        try {
            tpl = await readFile(TEMPLATE, "utf8");
            await emitAll();
            await emitPwaAssets();
        } catch (e) {
            console.error("✗ " + e.message);
        }
    });
    console.log("watching src/ …");
} else {
    try {
        await Promise.all(allOpts.map(o => esbuild.build(o)));
        await emitPwaAssets();
    } catch {
        process.exitCode = 1;
    }
}