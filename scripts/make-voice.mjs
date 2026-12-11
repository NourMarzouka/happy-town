// Records every sentence the game says, with a real text-to-speech service, into src/voice/clips.json.
// The clips are bundled into the game, so players need no internet and no key.
//
// Works with any service that follows the OpenAI speech request format, such as HUMAIN Voice:
//   TTS_URL=https://<speech endpoint>/v1/audio/speech TTS_KEY=... TTS_VOICE=<voice> [TTS_MODEL=...] \
//   [LANGS=ar,en] node scripts/make-voice.mjs
// If ffmpeg is installed, clips are squeezed to small mono MP3s (about 5 KB per sentence).
import fs from 'fs';
import { execFileSync } from 'child_process';
import * as S from '../src/sim.js';
import { SAY_AR } from '../src/say-ar.js';

const { TTS_URL, TTS_KEY, TTS_VOICE, TTS_MODEL = '', LANGS = 'ar' } = process.env;
if (!TTS_URL || !TTS_KEY || !TTS_VOICE) {
  console.error('Set TTS_URL, TTS_KEY and TTS_VOICE (and TTS_MODEL if the service needs one).');
  process.exit(1);
}

// every English sentence the game can say
const keys = new Set();
S.GOALS.forEach((g) => keys.add(g.text));
Object.values(S.SCENARIOS).forEach((sc) => sc.goals.forEach((g) => keys.add(g.text)));
S.LEVELS.forEach((l) => keys.add(l.name));
Object.values(S.REGIONS).forEach((r) => keys.add(r.name));
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
for (const re of [/const TIPS = \{([\s\S]*?)\};/, /const FACTS = \{([\s\S]*?)\};/, /const names = \{([^}]*)\}/]) {
  for (const m of main.match(re)[1].matchAll(/: '([^']+)'/g)) keys.add(m[1]);
}
['Adventure complete!', 'You did it all! Keep building!', 'My towns', 'Where do you want to build your town?', 'Unlimited coins'].forEach((k) => keys.add(k));

const out = new URL('../src/voice/clips.json', import.meta.url);
const clips = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
let ffmpeg = true;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch (e) { ffmpeg = false; }

for (const lang of LANGS.split(',')) {
  for (const en of keys) {
    const text = lang === 'ar' ? SAY_AR[en] : en;
    if (!text) { console.warn('no', lang, 'text for', en); continue; }
    const id = lang + '|' + text;
    if (clips[id]) continue; // already recorded
    const body = { voice: TTS_VOICE, input: text, response_format: 'mp3' };
    if (TTS_MODEL) body.model = TTS_MODEL;
    const res = await fetch(TTS_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + TTS_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { console.error(res.status, await res.text()); process.exit(1); }
    let buf = Buffer.from(await res.arrayBuffer());
    if (ffmpeg) {
      fs.writeFileSync('/tmp/clip-in.mp3', buf);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', '/tmp/clip-in.mp3', '-ac', '1', '-ar', '22050', '-b:a', '32k', '/tmp/clip-out.mp3']);
      buf = fs.readFileSync('/tmp/clip-out.mp3');
    }
    clips[id] = 'data:audio/mpeg;base64,' + buf.toString('base64');
    console.log(lang, Math.round(buf.length / 1024) + ' KB', text);
    fs.writeFileSync(out, JSON.stringify(clips)); // save as we go
  }
}
console.log('clips:', Object.keys(clips).length, 'total', Math.round(fs.statSync(out).size / 1024) + ' KB');
