#!/usr/bin/env node
// Fail-at-end local + CI quality gate (§7.3 Cognotik Tools Standards).
// Runs unit tests, production build, and ThemeCAD validation, writes reports/check-summary.json,
// and appends a Markdown table to GITHUB_STEP_SUMMARY when running in GitHub Actions.

import { spawnSync } from 'node:child_process';
import { mkdir, writeFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const STEPS = [
  { name: 'test', cmd: 'npm', args: ['test'] },
  { name: 'build', cmd: 'npm', args: ['run', 'build'] },
  {
    name: 'theme:check',
    cmd: 'node',
    args: ['.themecad/themecad.mjs', 'solve', 'theme.themecad.js', '--strict', '--json'],
  },
];

const results = [];
let failed = false;

for (const step of STEPS) {
  const start = Date.now();
  console.log(`\n==> Running ${step.name}...`);
  const res = spawnSync(step.cmd, step.args, {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });
  const durationMs = Date.now() - start;
  const ok = res.status === 0;
  if (!ok) failed = true;
  results.push({ name: step.name, ok, exitCode: res.status ?? 1, durationMs });
}

console.log('\n=== Rotor Check Summary ===');
for (const r of results) {
  const icon = r.ok ? 'PASS' : 'FAIL';
  console.log(`  [${icon}] ${r.name.padEnd(14)} ${(r.durationMs / 1000).toFixed(2)}s`);
}

const summary = {
  tool: 'rotor',
  timestamp: new Date().toISOString(),
  ok: !failed,
  steps: results,
};

await mkdir(path.join(root, 'reports'), { recursive: true });
await writeFile(
  path.join(root, 'reports', 'check-summary.json'),
  JSON.stringify(summary, null, 2) + '\n'
);

if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    '### Rotor Quality Gate',
    '',
    '| Step | Status | Duration |',
    '| :--- | :---: | ---: |',
    ...results.map(
      (r) => `| \`${r.name}\` | ${r.ok ? '✅ Pass' : '❌ Fail'} | ${(r.durationMs / 1000).toFixed(2)}s |`
    ),
    '',
  ];
  await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'));
}

if (failed) {
  for (const r of results.filter((x) => !x.ok)) {
    if (process.env.GITHUB_ACTIONS) {
      console.log(`::error::Rotor check step "${r.name}" failed with exit code ${r.exitCode}`);
    }
  }
  process.exit(1);
}
