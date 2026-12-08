// Pocket Pitch — entry packager for the make.fun bounty.
//
// What this little program does, in one sentence: it gathers the playable
// game and its screenshots into a clean output folder, then asks the
// vendored dossier library to describe that folder as dossier.json.
//
// How to run it (from this folder, the repository root):
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
// With no MAKEFUN_OUTPUT_DIR set it writes to /output instead.
//
// It uses only the Node standard library plus ./vendor/makefun-game.ts.
// It makes no network requests and reads nothing outside this repository.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The dossier caps the bounty gate publishes for this competition: how
// much source text the dossier may hold, how many screenshots and how
// large each may be, and how large game/ may be in files and bytes.
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// The two folders that make up an entry, alongside this file.
const ENTRY_FOLDERS = ['game', 'screenshots'] as const;

// Where this repository lives on disk. Prefer the script's own folder so
// the packager works even when it is started from somewhere else; fall
// back to the working directory if that information is unavailable.
function pickSourceRoot(): string {
  const fromMeta = (import.meta as { dirname?: string }).dirname;
  if (typeof fromMeta === 'string' && fromMeta.length > 0) return fromMeta;
  return dirname(fileURLToPath(import.meta.url));
}

// Where the packed entry goes: the environment's choice, or /output.
function pickOutputDir(): string {
  const wanted = process.env.MAKEFUN_OUTPUT_DIR;
  if (typeof wanted === 'string' && wanted.trim() !== '') return resolve(wanted);
  return '/output';
}

// Empty a destination folder (if it is already there) and refill it from
// the matching source folder, so stale files from an earlier run cannot
// leak into this one. An absent source folder becomes an empty folder.
function refreshFolder(sourceRoot: string, outputRoot: string, name: string): void {
  const from = join(sourceRoot, name);
  const to = join(outputRoot, name);
  rmSync(to, { recursive: true, force: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  } else {
    mkdirSync(to, { recursive: true });
  }
}

// The whole job: copy the entry folders, build the dossier from the
// copy, and save it beside the copy as dossier.json.
function packPocketPitch(): void {
  const sourceRoot = pickSourceRoot();
  const outputRoot = pickOutputDir();

  mkdirSync(outputRoot, { recursive: true });
  for (const name of ENTRY_FOLDERS) refreshFolder(sourceRoot, outputRoot, name);

  const dossierBytes = buildDossier(outputRoot, DOSSIER_LIMITS);
  const dossierPath = join(outputRoot, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);

  console.log(`Pocket Pitch packager: entry copied to ${outputRoot}`);
  console.log(`Pocket Pitch packager: dossier.json written (${dossierBytes.length} bytes)`);
}

try {
  packPocketPitch();
} catch (problem) {
  const message = problem instanceof Error ? problem.message : String(problem);
  console.error(`Pocket Pitch packager failed: ${message}`);
  process.exitCode = 1;
}
