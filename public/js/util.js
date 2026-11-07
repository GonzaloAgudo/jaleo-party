// Utilidades compartidas por la pantalla grande y los mandos.

export const AVATARS = ['🦊', '🐸', '🐙', '🦄', '🐷', '🐵', '🦁', '🐼', '🐔', '🦖', '🐲', '👽', '🤖', '💀', '🤡', '👻', '🎃', '🍆', '🌶️', '🍑', '🥑', '🍕', '🌮', '🍺', '🦩', '🦥', '🐐', '🦔', '🧛', '🥷', '🧔', '💩'];
export const COLORS = ['#ff3b6b', '#ffb000', '#2ee59d', '#3db8ff', '#b36bff', '#ff7a2e', '#e8f542', '#ff5ce1', '#00e0d0', '#9aff3b', '#ff8a8a', '#8a9bff'];
export const MAX_PLAYERS = 12;

export const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
export const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]/g, '').replace(/\s+/g, ' ').trim();
export const uid = () => Math.random().toString(36).slice(2, 10);

export function lev(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

// Puntos de la fiesta según el puesto. `groups` es una lista de grupos de
// empatados, del mejor al peor: [[idGanador], [idSegundo, idTercero], ...].
const TABLE = [100, 70, 50, 35, 25, 15, 10, 5];
export function rankPoints(groups) {
  const pts = {};
  let pos = 0;
  for (const g of groups) {
    for (const id of g) pts[id] = TABLE[Math.min(pos, TABLE.length - 1)];
    pos += g.length;
  }
  return pts;
}
// Convierte un marcador interno {id: puntos} en grupos ordenados.
export function groupsFromScores(scores) {
  const by = {};
  for (const [id, s] of Object.entries(scores)) (by[s] ||= []).push(id);
  return Object.keys(by).map(Number).sort((a, b) => b - a).map((s) => by[s]);
}
export const rankScores = (scores) => rankPoints(groupsFromScores(scores));

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function avatarHtml(p, size = 64) {
  return `<span class="av" style="--c:${p.color};--s:${size}px">${esc(p.avatar)}</span>`;
}

export function drawAvatar(ctx, p, x, y, r, opts = {}) {
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = p.color;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = opts.glow ?? 18;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.stroke();
  ctx.font = `${Math.round(r * 1.15)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.avatar, x, y + r * 0.08);
  if (opts.name) {
    ctx.font = `700 ${Math.max(13, Math.round(r * 0.55))}px Rubik, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.strokeText(p.name, x, y + r + r * 0.55);
    ctx.fillStyle = '#fff';
    ctx.fillText(p.name, x, y + r + r * 0.55);
  }
  ctx.restore();
}

// ---------- Sonido (solo pantalla grande) ----------
let ac = null;
let master = null;
export let muted = false;
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.9; }
export function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
export function tone(freq, dur = 0.15, type = 'square', vol = 0.12, slideTo = 0, delay = 0) {
  const a = audio();
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}
export function noise(dur = 0.5, vol = 0.4, freq = 900, delay = 0) {
  const a = audio();
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}
export const sfx = {
  tick: () => tone(1400, 0.03, 'square', 0.06),
  tock: () => tone(900, 0.04, 'square', 0.06),
  blip: () => tone(660, 0.08, 'triangle', 0.15),
  join: () => { tone(523, 0.1, 'triangle', 0.15); tone(784, 0.18, 'triangle', 0.15, 0, 0.09); },
  coin: () => { tone(988, 0.07, 'square', 0.1); tone(1319, 0.25, 'square', 0.1, 0, 0.07); },
  good: () => { tone(660, 0.1, 'triangle', 0.18); tone(880, 0.1, 'triangle', 0.18, 0, 0.08); tone(1320, 0.2, 'triangle', 0.18, 0, 0.16); },
  bad: () => { tone(300, 0.25, 'sawtooth', 0.12, 120); },
  boom: () => { noise(1.4, 0.9, 500); tone(90, 0.8, 'sine', 0.5, 30); },
  bang: () => { noise(0.25, 0.7, 2500); tone(180, 0.15, 'square', 0.15, 60); },
  pop: () => { tone(220, 0.08, 'sine', 0.4, 900); noise(0.08, 0.3, 4000); },
  whoosh: () => noise(0.35, 0.35, 1800),
  splash: () => { noise(0.9, 0.5, 1200); tone(400, 0.4, 'sine', 0.15, 80); },
  hit: () => { tone(160, 0.12, 'square', 0.2, 60); noise(0.1, 0.4, 1500); },
  go: () => { tone(523, 0.12, 'square', 0.12); tone(1046, 0.35, 'square', 0.12, 0, 0.12); },
  count: () => tone(440, 0.15, 'square', 0.1),
  fanfare: () => { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i === 5 ? 0.6 : 0.14, 'square', 0.1, 0, i * 0.13)); },
  sad: () => { [392, 370, 349, 330].forEach((f, i) => tone(f, i === 3 ? 0.7 : 0.3, 'sawtooth', 0.08, 0, i * 0.3)); },
};

// ---------- Locutor (síntesis de voz) ----------
let voice = null;
function pickVoice() {
  const vs = window.speechSynthesis?.getVoices() || [];
  voice = vs.find((v) => v.lang === 'es-ES' && /male|pablo|alvaro|jorge|raul/i.test(v.name))
    || vs.find((v) => v.lang === 'es-ES') || vs.find((v) => v.lang?.startsWith('es')) || null;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}
export let voiceOn = true;
export function setVoice(v) { voiceOn = v; if (!v) speechSynthesis?.cancel(); }
export function say(text, { rate = 1.08, pitch = 0.95, interrupt = false } = {}) {
  if (!window.speechSynthesis || !voiceOn || muted) return;
  if (interrupt) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'es-ES';
  if (voice) u.voice = voice;
  u.rate = rate;
  u.pitch = pitch;
  speechSynthesis.speak(u);
}
