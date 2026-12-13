// All sounds and music are made in code with Web Audio, so there are no sound files to download.
import { MUSIC } from './features.js';
let ctx = null;
let master, sfxGain, musicGain;
let sfxOn = true;
let musicOn = true;
let musicTimer = null;
let nextNoteTime = 0;
let step = 0;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
  musicGain = ctx.createGain(); musicGain.gain.value = musicOn ? 0.16 : 0; musicGain.connect(master);
  if (MUSIC) startMusic();
}

export function setSfx(on) { sfxOn = on; }
export function setMusic(on) {
  musicOn = on;
  if (musicGain) musicGain.gain.setTargetAtTime(on ? 0.16 : 0, ctx.currentTime, 0.2);
}

function tone(freq, start, dur, type = 'sine', vol = 0.5, slideTo = null, dest = sfxGain) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g); g.connect(dest);
  o.start(start); o.stop(start + dur + 0.05);
}

function noise(start, dur, vol = 0.4, freq = 800) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(sfxGain);
  src.start(start);
}

export function sfx(name) {
  if (!ctx || !sfxOn) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'click': tone(660, t, 0.08, 'sine', 0.3, 880); break;
    case 'road': tone(300, t, 0.07, 'triangle', 0.25, 380); break;
    case 'build':
      noise(t, 0.12, 0.25, 600);
      tone(392, t, 0.12, 'triangle', 0.4);
      tone(587, t + 0.09, 0.2, 'triangle', 0.4);
      break;
    case 'coin': tone(988, t, 0.08, 'square', 0.12); tone(1319, t + 0.07, 0.22, 'square', 0.12); break;
    case 'grow': [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.07, 0.18, 'triangle', 0.3)); break;
    case 'star':
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, t + i * 0.09, 0.35, 'triangle', 0.35));
      tone(2093, t + 0.6, 0.6, 'sine', 0.2);
      break;
    case 'bulldoze': noise(t, 0.35, 0.5, 400); tone(140, t, 0.3, 'sawtooth', 0.15, 70); break;
    case 'error': tone(220, t, 0.15, 'square', 0.15); tone(185, t + 0.13, 0.22, 'square', 0.15); break;
    case 'pop': tone(500, t, 0.1, 'sine', 0.35, 1200); break;
    case 'siren': for (let i = 0; i < 4; i++) { tone(880, t + i * 0.3, 0.15, 'triangle', 0.12); tone(660, t + i * 0.3 + 0.15, 0.15, 'triangle', 0.12); } break;
    case 'alarm': tone(1046, t, 0.1, 'square', 0.08); tone(1046, t + 0.18, 0.1, 'square', 0.08); break;
    case 'spray': noise(t, 0.18, 0.3, 2500); break;
    case 'splash': noise(t, 0.5, 0.45, 1800); tone(700, t, 0.3, 'sine', 0.15, 300); break;
    case 'heal': [659, 784, 988, 1319].forEach((f, i) => tone(f, t + i * 0.08, 0.3, 'sine', 0.25)); break;
    case 'whoosh': noise(t, 0.4, 0.35, 1200); tone(300, t, 0.3, 'sine', 0.08, 900); break;
    case 'grumpy': tone(330, t, 0.18, 'triangle', 0.2, 220); break;
    case 'meow': tone(700, t, 0.12, 'sine', 0.22, 950); tone(950, t + 0.12, 0.25, 'sine', 0.2, 600); break;
    case 'woof': tone(260, t, 0.09, 'sawtooth', 0.15, 180); tone(240, t + 0.14, 0.1, 'sawtooth', 0.15, 170); break;
    case 'quack': tone(520, t, 0.12, 'square', 0.1, 380); tone(500, t + 0.16, 0.12, 'square', 0.1, 360); break;
    case 'hi': tone(440, t, 0.1, 'triangle', 0.25, 520); tone(660, t + 0.1, 0.16, 'triangle', 0.25); break;
    case 'hi2': tone(660, t, 0.08, 'triangle', 0.25, 780); tone(990, t + 0.09, 0.14, 'triangle', 0.25); break;
    case 'treasure': [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, t + i * 0.06, 0.25, 'square', 0.1)); break;
    case 'launch': tone(300, t, 0.5, 'sine', 0.06, 1400); noise(t, 0.4, 0.08, 3000); break;
    case 'boom': noise(t, 0.6, 0.35, 500); tone(90, t, 0.4, 'sine', 0.25, 50); break;
    case 'honk': tone(392, t, 0.18, 'square', 0.14); tone(494, t, 0.18, 'square', 0.1); break;
    case 'shutter': noise(t, 0.05, 0.4, 5000); noise(t + 0.09, 0.06, 0.35, 4000); break;
    case 'undo': tone(700, t, 0.12, 'triangle', 0.25, 400); break;
    case 'engine': tone(110, t, 0.25, 'sawtooth', 0.05, 160); break;
  }
}

// Gentle looping tune on a pentatonic scale (always sounds nice).
const MEL = [0, 2, 4, 7, 4, 2, 9, 7, 4, 7, 9, 12, 9, 7, 4, 2, 0, 4, 7, 4, 2, 4, 2, 0, -3, 0, 2, 4, 2, 0, -3, -5];
const CHORDS = [0, 0, -3, -3, 5, 5, 7, 7];
const BPM = 96;

function startMusic() {
  nextNoteTime = ctx.currentTime + 0.3;
  musicTimer = setInterval(schedule, 50);
}

function schedule() {
  const spb = 60 / BPM / 2; // eighth notes
  while (nextNoteTime < ctx.currentTime + 0.25) {
    const root = 60; // middle C
    const m = MEL[step % MEL.length];
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    if (step % 4 !== 3 || step % 8 === 3) tone(midi(root + 12 + m), nextNoteTime, spb * 1.6, 'triangle', 0.35, null, musicGain);
    if (step % 4 === 0) {
      const c = CHORDS[Math.floor(step / 4) % CHORDS.length];
      tone(midi(root - 12 + c), nextNoteTime, spb * 3.5, 'sine', 0.5, null, musicGain);
      tone(midi(root + c + (c === -3 ? 3 : 4)), nextNoteTime, spb * 3, 'sine', 0.12, null, musicGain);
      tone(midi(root + c + 7), nextNoteTime, spb * 3, 'sine', 0.12, null, musicGain);
    }
    nextNoteTime += spb;
    step++;
  }
}
