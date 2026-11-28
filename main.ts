// SINKSTONE's hand-in (Node 22, standard library only).
//
// The entry itself is the static game/ folder beside this file: game/index.html plus its ES modules,
// which a desktop browser loads and plays with no build step, no network request and no library.
// This program copies game/ and screenshots/ where the grader reads them and writes dossier.json,
// the summary of the entry the judge reads, using the make.fun library vendored in vendor/.
//
//   node main.ts                                  # writes the grader's output directory
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes ./out instead, for a local check
//
// The caps below are the scorer's: four screenshots at most, 256 KiB each; 993 files and 48 MiB of
// game files; a path under game/ no longer than 1000 bytes. buildDossier refuses an entry that
// breaks one of them, so a run that writes dossier.json is a run the scorer's file rules accept.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(output, { recursive: true });

// A second run must not inherit the first run's files: clear only the two trees this program owns.
// (The grader's container is fresh, but the local check reuses ./out.)
for (const owned of ['game', 'screenshots']) {
  rmSync(join(output, owned), { recursive: true, force: true });
}

// The island, its modules and its title art: everything under game/.
cpSync(join(root, 'game'), join(output, 'game'), {
  recursive: true,
  filter: (path) => !path.endsWith('.DS_Store'),
});

// The four renders, the first by name being the cover.
const shots = join(root, 'screenshots');
if (existsSync(shots)) {
  cpSync(shots, join(output, 'screenshots'), {
    recursive: true,
    filter: (path) => !path.endsWith('.DS_Store'),
  });
}

const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(join(output, 'dossier.json'), dossier);
