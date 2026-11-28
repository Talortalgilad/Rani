/**
 * Imports the recordings of the chase of the balloons: ONE FILE FOR EACH LINE, named by the id of the line (rn_intro.mp3, rn_right.0.mp3, ...), in a folder or in a zip. No long take to cut.
 * Each file: the silence is cut off its start and end (a short breath is left), the loudness is evened out, it is made a mono mp3 at 64 kbps and saved as public/runner/voice/<id>.mp3;
 * manifest.json (the list that the game reads) is updated. The ids come from voice/runner-voice-lines.csv; a file that is not on that list is ignored and reported, a line with no file is reported.
 *
 *   npx vite-node scripts/import-runner-voice.ts --from=<folder or .zip>
 *   options: --force (everything again), --out=<folder> (the default is public/runner/voice)
 *
 * Needs ffmpeg (and unzip, for a zip) on the PATH. Takes: m4a, mp3, wav, aac, ogg, caf, opus, flac, mp4, 3gp, amr.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';

const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = resolve(arg('out') ?? join(ROOT, 'public/runner/voice'));
const CSV = join(ROOT, 'voice/runner-voice-lines.csv');
const EXT = new Set(['.m4a', '.mp3', '.wav', '.aac', '.ogg', '.caf', '.opus', '.flac', '.mp4', '.3gp', '.amr']);
const force = process.argv.includes('--force');

/** the ids of the CSV (the text may hold a comma in quotes: only the first cell matters here) */
function lines(): { id: string; text: string }[] {
  return readFileSync(CSV, 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => {
      const m = /^([^,]+),[^,]*,("(?:[^"]|"")*"|[^,]*)/.exec(l)!;
      return { id: m[1].trim(), text: m[2].replace(/^"|"$/g, '').replace(/""/g, '"') };
    });
}

const FILTER = [
  'silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:detection=peak',
  'areverse',
  'silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:detection=peak',
  'areverse',
  'adelay=40:all=1',
  'apad=pad_dur=0.12',
  'loudnorm=I=-16:TP=-1.5:LRA=11',
].join(',');

function convert(input: string, output: string): string | null {
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', input, '-af', FILTER, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '64k', output], { encoding: 'utf8' });
  if (r.error) return `ffmpeg did not run (${r.error.message}). Is ffmpeg installed?`;
  return r.status === 0 ? null : (r.stderr || 'ffmpeg failed').trim().split('\n').slice(-2).join(' ');
}

/** the files of a folder, going down into folders (a zip often has one folder inside) */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? (f.startsWith('__MACOSX') ? [] : walk(p)) : [p];
  });
}

function main(): void {
  const from = arg('from');
  if (!from || !existsSync(from)) {
    console.error('Give the folder or the zip of the recordings: --from=<folder or .zip>');
    process.exit(1);
  }
  let dir = resolve(from);
  if (statSync(dir).isFile()) {
    if (extname(dir).toLowerCase() !== '.zip') {
      console.error('The file must be a .zip (or give a folder).');
      process.exit(1);
    }
    const tmp = mkdtempSync(join(tmpdir(), 'runner-voice-'));
    const u = spawnSync('unzip', ['-q', '-o', dir, '-d', tmp], { encoding: 'utf8' });
    if (u.status !== 0) {
      console.error(`unzip failed: ${(u.stderr || u.error?.message || '').trim()}`);
      process.exit(1);
    }
    dir = tmp;
  }
  const list = lines();
  const ids = new Set(list.map((l) => l.id));
  mkdirSync(OUT, { recursive: true });
  const unknown: string[] = [];
  const picked = new Map<string, string>();
  for (const p of walk(dir)) {
    const ext = extname(p).toLowerCase();
    if (!EXT.has(ext) || basename(p).startsWith('.') || basename(p).startsWith('._')) continue;
    const id = basename(p, extname(p));
    if (!ids.has(id)) {
      unknown.push(`${basename(p)} (no line with this id)`);
      continue;
    }
    const prev = picked.get(id);
    if (!prev || statSync(p).mtimeMs > statSync(prev).mtimeMs) picked.set(id, p);
  }
  let made = 0;
  let kept = 0;
  const failed: string[] = [];
  for (const [id, p] of [...picked.entries()].sort()) {
    const out = join(OUT, `${id}.mp3`);
    if (!force && existsSync(out) && statSync(out).mtimeMs >= statSync(p).mtimeMs) {
      kept++;
      continue;
    }
    const err = convert(p, out);
    if (err) failed.push(`${id}: ${err}`);
    else {
      made++;
      console.log(`${id.padEnd(12)} <- ${basename(p)}`);
    }
  }
  // the list of what exists (these recordings and the ones of Azure alike)
  const have = readdirSync(OUT).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ clips: have }, null, 1) + '\n');
  console.log(`\n${made} converted, ${kept} unchanged, ${have.length} of ${list.length} lines have a recording (manifest.json).`);
  const missing = list.filter((l) => !have.includes(l.id));
  if (missing.length) {
    console.log(`\nMissing (${missing.length}):`);
    for (const l of missing) console.log(`  ${l.id.padEnd(12)} ${l.text}`);
  } else console.log('Every line has a recording.');
  if (unknown.length) console.log(`\nIgnored files:\n  ${unknown.join('\n  ')}`);
  if (failed.length) {
    console.log(`\nFailed:\n  ${failed.join('\n  ')}`);
    process.exit(1);
  }
}

main();
