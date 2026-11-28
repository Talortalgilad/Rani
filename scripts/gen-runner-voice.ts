/**
 * Makes the recordings of the chase of the balloons with Azure Text to Speech, from voice/runner-voice-lines.csv (a Hebrew voice for the lines with lang he, an English one for en):
 * one mp3 for each line, public/runner/voice/<id>.mp3, and manifest.json (the list that the game reads). A clip that exists is kept (a recording of a person is never replaced), unless --force.
 *
 *   AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=westeurope npx vite-node scripts/gen-runner-voice.ts
 *   options: --force (everything again), --only=rn_intro,rn_go (some lines), --dry (writes nothing, asks nothing: prints what it would make),
 *            --out=<folder> (the default is public/runner/voice)
 *   the voices: AZURE_SPEECH_VOICE_HE (default he-IL-HilaNeural), AZURE_SPEECH_VOICE_EN (default en-US-AnaNeural, a child's voice), AZURE_SPEECH_RATE (default -12%)
 *
 * The key is read from the environment only; it is never written anywhere. The whole list is about 600 characters (a fraction of a cent).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = resolve(arg('out') ?? join(ROOT, 'public/runner/voice'));
const CSV = join(ROOT, 'voice/runner-voice-lines.csv');
const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION;
const VOICES = { he: process.env.AZURE_SPEECH_VOICE_HE ?? 'he-IL-HilaNeural', en: process.env.AZURE_SPEECH_VOICE_EN ?? 'en-US-AnaNeural' } as const;
const RATE = process.env.AZURE_SPEECH_RATE ?? '-12%';
const force = process.argv.includes('--force');
const dry = process.argv.includes('--dry');
const only = arg('only')?.split(',');

interface Row { id: string; lang: 'he' | 'en'; text: string }
function parse(csv: string): Row[] {
  return csv
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => {
      const m = /^([^,]+),([^,]*),("(?:[^"]|"")*"|[^,]*)/.exec(l)!;
      return { id: m[1].trim(), lang: m[2].trim() === 'en' ? 'en' : 'he', text: m[3].replace(/^"|"$/g, '').replace(/""/g, '"') };
    });
}
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

async function synth(r: Row): Promise<Buffer> {
  const lang = r.lang === 'en' ? 'en-US' : 'he-IL';
  const ssml = `<speak version="1.0" xml:lang="${lang}" xmlns="http://www.w3.org/2001/10/synthesis"><voice name="${VOICES[r.lang]}"><prosody rate="${RATE}">${esc(r.text)}</prosody></voice></speak>`;
  const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: { 'Ocp-Apim-Subscription-Key': KEY!, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'rani-runner-voice' },
    body: ssml,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main(): Promise<void> {
  const rows = parse(readFileSync(CSV, 'utf8')).filter((r) => !only || only.includes(r.id));
  if (!dry && (!KEY || !REGION)) {
    console.error('Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION (for example westeurope) in the environment.');
    process.exit(1);
  }
  if (!dry) mkdirSync(OUT, { recursive: true });
  let made = 0;
  for (const r of rows) {
    const file = join(OUT, `${r.id}.mp3`);
    if (!force && existsSync(file)) continue;
    process.stdout.write(`${r.id.padEnd(12)} ${VOICES[r.lang]}: ${r.text} ... `);
    if (dry) {
      console.log('(dry)');
      continue;
    }
    try {
      writeFileSync(file, await synth(r));
      made++;
      console.log('ok');
    } catch (e) {
      console.log(`FAILED (${(e as Error).message})`);
    }
  }
  if (dry) return console.log(`dry run: nothing written (${rows.length} lines on the list).`);
  const have = readdirSync(OUT).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ voices: VOICES, clips: have }, null, 1) + '\n');
  console.log(`${made} new recordings, ${have.length} in manifest.json`);
}

void main();
