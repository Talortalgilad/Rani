/**
 * The voice of the chase: every line of voice/runner-voice-lines.csv has a moment (MOMENT), and when its recording is there (public/runner/voice/<id>.mp3, listed in manifest.json) it is played,
 * through the ONE voice of the carnival (a clip at a time: a new one that she must hear cuts the old one, the rest wait their turn). A line with no recording is only shown as text:
 * no voice of the phone reads it, and nothing waits for it.
 */
import csv from '../../../voice/runner-voice-lines.csv?raw';
import { playClip, stopSpeech } from '../english/voice';
import { voice, type Prio, type VoiceQueue } from '../../lobby/carnival/voice';

export interface Line { id: string; lang: 'he' | 'en'; text: string; file: string }

/** the rows of the CSV: id, lang, text (in quotes when it has a comma), file */
export function parseLines(src: string): Line[] {
  const rows: string[][] = [];
  for (const raw of src.split(/\r?\n/).slice(1)) {
    if (!raw.trim()) continue;
    const cells: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (q) {
        if (c === '"' && raw[i + 1] === '"') (cur += '"', i++);
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') (cells.push(cur), (cur = ''));
      else cur += c;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows.map(([id, lang, text, file]) => ({ id, lang: lang === 'en' ? 'en' : 'he', text, file: file || `${id}.mp3` }));
}
export const LINES: Line[] = parseLines(csv);
export const textOf = (id: string): string => LINES.find((l) => l.id === id)?.text ?? '';

/** the moment of each line (the tests keep this list and the CSV the same) */
export const MOMENT: Record<string, string> = {
  rn_intro: 'the first run of the visit: when she presses go',
  rn_pick: 'the screen of the choice of the runner opens',
  rn_how_move: 'the hand of the lesson over a tall obstacle',
  rn_how_jump: 'the hand of the lesson over a low obstacle',
  rn_gate: 'the first gate of a run comes into view',
  'rn_right.0': 'a right gate (every other one)',
  'rn_right.1': 'a right gate (every other one)',
  rn_wrong: 'a wrong gate',
  rn_bump: 'a hit (once in a while)',
  rn_close: 'the right gate that brings her close to Shovi',
  rn_caught: 'Shovi is caught',
  rn_sorry: 'Shovi gives one balloon back',
  rn_escaped: 'Shovi runs away',
  rn_finish: 'the line, when Shovi got away',
  rn_magnet: 'the magnet is taken',
  rn_shield: 'the shield is taken',
  rn_boost: 'the lightning is taken',
  rn_giant: 'the giant squishy',
  rn_balloon: 'Shovi lets a balloon go',
  rn_go: 'the countdown',
  rn_jump: 'the lesson of the jump, after the Hebrew line',
  rn_great: 'a balloon of Shovi is caught',
  rn_did_it: 'the screen of the end when Shovi was caught',
};

const base = (): string => `${import.meta.env?.BASE_URL ?? '/'}runner/voice/`;
export const clipUrl = (id: string): string => `${base()}${id}.mp3`;
let have: Promise<Set<string>> | null = null;
/** the ids that have a recording (an empty set when there is no manifest) */
export function recorded(): Promise<Set<string>> {
  have ??= fetch(`${base()}manifest.json`)
    .then((r) => (r.ok ? r.json() : { clips: [] }))
    .then((j: { clips?: string[] }) => new Set(j.clips ?? []))
    .catch(() => new Set<string>());
  return have;
}
export const resetRecorded = (): void => void (have = null);

/**
 * Says a line, when it has a recording: true when it was played to its end. With no recording it does nothing at all (it does not even take the place of a clip that plays).
 * `prio`: 'tap' is for what she must hear now (it cuts what plays and clears what waits), 'banner' waits its turn, 'entry' is the first one of a run.
 */
export async function sayLine(id: string, prio: Prio = 'banner', play: (url: string) => Promise<boolean> = playClip, q: VoiceQueue = voice): Promise<boolean> {
  if (!(await recorded()).has(id)) return false;
  return q.request(() => play(clipUrl(id)), { prio });
}
/** the end of the game: nothing that plays goes on, nothing that waits is said later */
export function hush(): void {
  voice.begin();
  stopSpeech();
}
