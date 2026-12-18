// Executable entrypoint for the bundled single-file Node.js CLI (dist/rotor.mjs).
// Also re-exports the library API so dist/rotor.mjs can be imported without triggering CLI execution.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli } from './index.js';

export * from './index.js';

function isDirectInvocation() {
  if (!process.argv[1]) return false;
  try {
    return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
  } catch {
    return false;
  }
}

if (isDirectInvocation()) {
  const code = await runCli(process.argv.slice(2));
  if (code !== 0) process.exitCode = code;
}
