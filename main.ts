import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildDossier,
  type DossierCaps,
  DossierError,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectory(source: string, destination: string): void {
  mkdirSync(destination, { recursive: true });

  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const from = join(source, entry.name);
    const to = join(destination, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
    } else {
      throw new Error(`Cannot copy directory entry ${from}: expected a regular file or directory`);
    }
  }
}

function main(): void {
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(out, { recursive: true });

  const ownDir = import.meta.dirname;
  copyDirectory(join(ownDir, 'game'), join(out, 'game'));

  const sourceScreenshots = join(ownDir, 'screenshots');
  const outputScreenshots = join(out, 'screenshots');
  mkdirSync(outputScreenshots, { recursive: true });
  if (existsSync(sourceScreenshots)) {
    copyDirectory(sourceScreenshots, outputScreenshots);
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(out, caps);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    printRejectionReport(out, caps, err);
    process.exit(1);
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
}

main();

import { lstatSync, readFileSync } from 'node:fs';

function collectRejectionReasons(out: string, caps: DossierCaps, err: DossierError): string[] {
  const reasons = [err.message];

  function inspect(path: string, label: string) {
    try {
      return lstatSync(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        reasons.push(`${label}: missing`);
      } else {
        reasons.push(`${label}: cannot inspect (${String(error)})`);
      }
      return undefined;
    }
  }

  function list(path: string, label: string) {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch (error) {
      reasons.push(`${label}: cannot list directory (${String(error)})`);
      return [];
    }
  }

  const gameDir = join(out, 'game');
  const game = inspect(gameDir, 'game/');
  if (game && !game.isDirectory()) reasons.push('game/: expected a directory');
  if (game?.isDirectory()) {
    const pathLimit = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
    const entryLimit = caps.game_max_files ?? Infinity;
    const byteLimit = caps.game_max_bytes ?? Infinity;
    let entryCount = 0;
    let totalBytes = 0;
    const pending = [''];

    while (pending.length > 0) {
      const parent = pending.pop()!;
      for (const entry of list(join(gameDir, parent), `game/${parent}`)) {
        const relative = parent ? `${parent}/${entry.name}` : entry.name;
        const label = `game/${relative}`;
        const pathBytes = Buffer.byteLength(relative, 'utf8');
        entryCount++;
        if (pathBytes > pathLimit) {
          reasons.push(`${label}: relative path is ${pathBytes} bytes, maximum ${pathLimit}`);
        }

        const stat = inspect(join(gameDir, relative), label);
        if (stat?.isDirectory()) {
          pending.push(relative);
        } else if (stat?.isFile()) {
          totalBytes += stat.size;
        } else if (stat) {
          reasons.push(`${label}: symbolic link or special file`);
        }
      }
    }

    if (entryCount > entryLimit) {
      reasons.push(`game/: ${entryCount} files and directories, maximum ${entryLimit}`);
    }
    if (totalBytes > byteLimit) {
      reasons.push(`game/: ${totalBytes} bytes in regular files, maximum ${byteLimit}`);
    }

    const index = inspect(join(gameDir, 'index.html'), 'game/index.html');
    if (index?.isDirectory()) {
      reasons.push('game/index.html: found a directory, expected a regular file');
    } else if (index?.isFile() && index.size > INDEX_HTML_MAX_BYTES) {
      reasons.push(`game/index.html: ${index.size} bytes, maximum ${INDEX_HTML_MAX_BYTES}`);
    }
  }

  const shotsDir = join(out, 'screenshots');
  const shots = inspect(shotsDir, 'screenshots/');
  if (shots && !shots.isDirectory()) reasons.push('screenshots/: expected a directory');
  if (shots?.isDirectory()) {
    const countLimit = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const sizeLimit = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    const imageName = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff]);
    const names = list(shotsDir, 'screenshots/')
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();

    if (names.length === 0) reasons.push('screenshots/: 0 image files, minimum 1');
    if (names.length > countLimit) {
      reasons.push(`screenshots/: ${names.length} candidate files, maximum ${countLimit}`);
    }

    for (const name of names) {
      const label = `screenshots/${name}`;
      const path = join(shotsDir, name);
      if (!imageName.test(name)) {
        reasons.push(`${label}: invalid name, expected 1 to 128 ASCII letters, digits, dots, underscores or hyphens, starting with a letter, digit or underscore`);
      }

      const stat = inspect(path, label);
      if (!stat) continue;
      if (stat.size > sizeLimit) {
        reasons.push(`${label}: ${stat.size} bytes on disk, maximum ${sizeLimit}`);
      }
      try {
        const bytes = readFileSync(path);
        if (bytes.length > sizeLimit && bytes.length !== stat.size) {
          reasons.push(`${label}: ${bytes.length} bytes read, maximum ${sizeLimit}`);
        }
        if (!bytes.subarray(0, png.length).equals(png) && !bytes.subarray(0, jpeg.length).equals(jpeg)) {
          reasons.push(`${label}: expected a PNG or JPEG signature`);
        }
      } catch (error) {
        reasons.push(`${label}: cannot read file (${String(error)})`);
      }
    }
  }

  return reasons;
}

function printRejectionReport(out: string, caps: DossierCaps, err: DossierError): void {
  const reasons = collectRejectionReasons(out, caps, err);
  console.error('Dossier rejected');
  for (const reason of reasons) console.error(reason.replace(/[\r\n]+/g, ' '));
}
