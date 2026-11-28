import { afterEach, describe, expect, it, vi } from 'vitest';
import manifest from '../../../public/runner/voice/manifest.json';
import { VoiceQueue } from '../../lobby/carnival/voice';
import { LINES, MOMENT, parseLines, resetRecorded, sayLine, textOf } from './voice';

afterEach(() => {
  vi.unstubAllGlobals();
  resetRecorded();
});

describe('the voice of the chase', () => {
  it('has every line of the list, with its text, and every line has a moment in the game (and every moment a line)', () => {
    expect(LINES).toHaveLength(23);
    expect(LINES.filter((l) => l.lang === 'en').map((l) => l.id)).toEqual(['rn_go', 'rn_jump', 'rn_great', 'rn_did_it']);
    expect(textOf('rn_wrong')).toBe('לא נורא, ננסה שוב בשער הבא.');
    expect(textOf('rn_go')).toBe('Ready, set, go!');
    expect(LINES.map((l) => l.id).sort()).toEqual(Object.keys(MOMENT).sort());
    for (const l of LINES) expect(l.file).toBe(`${l.id}.mp3`);
    expect(parseLines('id,lang,text,file\na,he,"x, y ""z""",a.mp3\n')[0].text).toBe('x, y "z"');
  });
  it('the manifest lists exactly the recordings that are in the folder (none yet: then everything is text only)', () => {
    const files = Object.keys(import.meta.glob('../../../public/runner/voice/*.mp3')).map((k) => k.split('/').pop()!.replace('.mp3', '')).sort();
    expect([...manifest.clips].sort()).toEqual(files);
    for (const c of manifest.clips) expect(LINES.some((l) => l.id === c)).toBe(true);
  });
  it('a line with no recording says nothing: no clip, no voice of the phone, and it does not cut a clip that plays', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ clips: ['rn_intro'] }) }));
    const q = new VoiceQueue({ now: () => 0, stop: () => undefined, after: () => undefined });
    const played: string[] = [];
    const play = async (u: string): Promise<boolean> => (played.push(u), true);
    expect(await sayLine('rn_wrong', 'tap', play, q)).toBe(false);
    expect(played).toEqual([]);
    expect(q.stats.asked).toBe(0);
    expect(await sayLine('rn_intro', 'entry', play, q)).toBe(true);
    expect(played).toEqual(['/runner/voice/rn_intro.mp3']);
  });
  it('one clip at a time: a line that must be heard cuts the one that plays, and never two are on together', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ clips: ['rn_right.0', 'rn_bump', 'rn_close'] }) }));
    let clock = 0;
    const q = new VoiceQueue({ now: () => clock, stop: () => undefined, after: () => undefined });
    const open: (() => void)[] = [];
    const play = (): Promise<boolean> => new Promise((ok) => open.push(() => ok(true)));
    const a = sayLine('rn_right.0', 'tap', play, q);
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 5));
    const b = sayLine('rn_bump', 'tap', play, q);
    await new Promise((r) => setTimeout(r, 5));
    open.forEach((f: () => void) => f());
    expect(await a).toBe(false);
    expect(await b).toBe(true);
    let on = 0;
    let max = 0;
    for (const e of q.log) {
      on += e.ev === 'start' ? 1 : -1;
      max = Math.max(max, on);
    }
    expect(max).toBe(1);
  });
});
