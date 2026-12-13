// Speaking for children who can't read yet.
// 1) If a recorded clip of the sentence is bundled (made by scripts/make-voice.mjs), play it.
// 2) Otherwise use the clearest voice on the device, with fully vowelled Arabic so it is pronounced right.
import { t as tr, getLang } from './i18n.js';
import { SAY_AR } from './say-ar.js';
import CLIPS from './voice/clips.json';
import { VOICE } from './features.js';

export const sayText = (en, lang = getLang()) => (lang === 'ar' ? SAY_AR[en] || tr(en) : en);

let voices = [];
function loadVoices() { try { voices = window.speechSynthesis?.getVoices() || []; } catch (e) { voices = []; } }
loadVoices();
window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);
const FEMALE = /female|woman|zira|aria|jenny|samantha|karen|moira|tessa|victoria|susan|hazel|libby|sonia|emma|\bava\b|allison|google us english|zariyah|salma|hoda|laila|layla|mariam|amany|fatima|sana|noura|rana|hala|amina|iman|reem|aysha|mona|lana|google العربية/i;
const MALE = /\bmale\b|\bman\b|naayf|hamed|shakir|maged|majed|tarik|omar|david|mark|guy|daniel|alex|fred|george|ryan|james|thomas|christopher|\beric\b|roger|steffan/i;
function bestVoice(ar) {
  if (!voices.length) loadVoices();
  let best = null, bestScore = -1e9;
  for (const v of voices) {
    const lang = (v.lang || '').toLowerCase().replace('_', '-');
    if (!lang.startsWith(ar ? 'ar' : 'en')) continue;
    const name = v.name || '';
    let sc = 0;
    if (/natural|neural|online|premium|enhanced|wavenet/i.test(name)) sc += 50;
    if (/google|microsoft|siri|apple/i.test(name)) sc += 15;
    if (/espeak|compact|robot/i.test(name)) sc -= 60;
    if (ar) { if (lang === 'ar-sa') sc += 8; else if (lang === 'ar-eg' || lang === 'ar-ae') sc += 5; }
    else if (lang === 'en-us' || lang === 'en-gb') sc += 5;
    if (v.localService === false) sc += 5;
    // a child-like voice: Ana is a real kid's voice; otherwise a light female voice, pitched up below
    if (/\bana\b|child|kid/i.test(name)) sc += 120;
    else if (FEMALE.test(name)) sc += 40;
    else if (MALE.test(name)) sc -= 40;
    if (sc > bestScore) { bestScore = sc; best = v; }
  }
  return best;
}

let audio = null;
let queue = [];
let turn = 0; // goes up whenever speech is stopped, so late callbacks from old sentences do nothing
export function stopSpeech() {
  turn++;
  queue = [];
  if (audio) { audio.pause(); audio = null; }
  try { window.speechSynthesis?.cancel(); } catch (e) { /* ignore */ }
}
export const speaking = () => !!audio || !!window.speechSynthesis?.speaking;

// keys: one English sentence, or a list said one after another
export function speakKey(keys) {
  stopSpeech();
  if (!VOICE) return;
  queue = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
  next();
}
function next() {
  const en = queue.shift();
  if (!en) return;
  const lang = getLang();
  const text = sayText(en, lang);
  const clip = CLIPS[lang + '|' + text];
  if (clip) {
    const my = turn;
    const a = new Audio(clip);
    audio = a;
    const done = () => { if (my !== turn || audio !== a) return; audio = null; return true; };
    a.onended = a.onerror = () => { if (done()) next(); };
    a.play().catch(() => { if (done()) browserSay(text, lang); });
    return;
  }
  browserSay(text, lang);
}
function browserSay(text, lang) {
  const synth = window.speechSynthesis;
  if (!synth) { next(); return; }
  // say words only: no emoji, arrows or symbols
  const clean = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}·•]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) { next(); return; }
  const ar = lang === 'ar';
  const v = bestVoice(ar);
  if (ar && !v) { next(); return; } // without an Arabic voice the device would read Arabic letters badly: skip, but go on
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = v ? v.lang : ar ? 'ar-SA' : 'en-US';
  if (v) u.voice = v;
  // sound like a child: higher pitch, a little lively, but slow enough for small children to follow
  const kid = v && /\bana\b|child|kid/i.test(v.name || '');
  u.rate = ar ? 0.9 : 0.98;
  u.pitch = kid ? 1.2 : ar ? 1.55 : 1.7;
  const my = turn;
  u.onend = () => { if (my === turn) next(); };
  synth.speak(u);
}
