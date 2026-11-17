import { rankScores, esc, rand, avatarHtml } from '../util.js';

const ROUNDS = 5;
const NAMES = ['un pintalabios', 'un mojito', 'una resaca', 'tu ex', 'un tanga', 'el Jägermeister', 'un lunes', 'una sandía', 'un pitufo', 'Hacienda', 'un Aperol', 'una suegra enfadada'];

// HSV (h 0-360, s y v 0-100) → RGB → Lab, para medir cuánto se parecen dos colores como lo ve el ojo.
export function hsv2rgb(h, s, v) {
  s /= 100; v /= 100;
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}
const rgbCss = (c) => { const [r, g, b] = hsv2rgb(c.h, c.s, c.v); return `rgb(${r | 0},${g | 0},${b | 0})`; };
function lab([r, g, b]) {
  const lin = (u) => { u /= 255; return u > 0.04045 ? ((u + 0.055) / 1.055) ** 2.4 : u / 12.92; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const scoreOf = (a, b) => {
  const [l1, a1, b1] = lab(hsv2rgb(a.h, a.s, a.v));
  const [l2, a2, b2] = lab(hsv2rgb(b.h, b.s, b.v));
  const dE = Math.hypot(l1 - l2, a1 - a2, b1 - b2);
  return Math.max(0, Math.round((10 - dE / 6) * 100) / 100);
};

export default {
  id: 'color',
  name: 'Color Exacto',
  emoji: '🎨',
  tag: 'vs',
  min: 1,
  desc: 'La tele enseña un color durante tres segundos y desaparece. Recréalo de memoria en el móvil con el tono, la saturación y el brillo. Parece fácil hasta que lo intentas. Puntuación sobre 10 en cada ronda.',
  say: 'Memorizad el color. Luego recreadlo en el móvil. El más parecido gana.',
  how: ['👀 Memoriza el color (solo 3 segundos)', '🎚️ Recréalo con <b>tono, saturación y brillo</b>', '🎯 Nota sobre 10 por ronda · 5 rondas'],

  async host(H) {
    const total = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const root = H.html('<div class="colorg"><div class="cq" id="cq"></div><div class="cswatch" id="cs"></div><div class="cres" id="cr"></div></div>');
    const $ = (s) => root.querySelector(s);
    let guesses = {};
    let open = false;
    let r = 0;
    H.on((pid, type, d) => {
      if (type !== 'guess' || !open || d.r !== r || guesses[pid]) return;
      guesses[pid] = { h: +d.h, s: +d.s, v: +d.v };
      H.sfx.blip();
    });
    for (r = 1; r <= ROUNDS; r++) {
      const target = { h: Math.round(rand(0, 360)), s: Math.round(rand(35, 100)), v: Math.round(rand(35, 100)) };
      guesses = {};
      $('#cr').innerHTML = '';
      $('#cq').textContent = `Ronda ${r} de ${ROUNDS} · El color de ${NAMES[(r * 7) % NAMES.length]}`;
      $('#cs').style.background = rgbCss(target);
      $('#cs').className = 'cswatch show';
      H.pub({ r, ph: 'look' });
      H.say('Memorizad este color.');
      for (let k = 3; k > 0; k--) { $('#cs').textContent = k; H.sfx.count(); await H.wait(1000); }
      $('#cs').className = 'cswatch gone';
      $('#cs').textContent = '?';
      $('#cs').style.background = '';
      open = true;
      H.pub({ r, ph: 'guess' });
      await H.waitUntil(30000, (done) => {
        H.every(150, () => { if (H.players.every((p) => guesses[p.id] || !H.online(p.id))) done(); });
      });
      open = false;
      const res = H.players.map((p) => ({ p, g: guesses[p.id], sc: guesses[p.id] ? scoreOf(target, guesses[p.id]) : 0 })).sort((a, b) => b.sc - a.sc);
      res.forEach((x) => { total[x.p.id] += x.sc; });
      $('#cs').className = 'cswatch show';
      $('#cs').style.background = rgbCss(target);
      $('#cs').textContent = '';
      $('#cr').innerHTML = res.map((x) => `
        <div class="cguess">${x.g ? `<span style="background:${rgbCss(x.g)}"></span>` : '<span class="none">💤</span>'}${avatarHtml(x.p, 30)}<b>${esc(x.p.name)}</b><i>${x.sc.toFixed(2)}</i></div>`).join('');
      H.pub({ r, ph: 'reveal', res: Object.fromEntries(res.map((x) => [x.p.id, x.sc])) });
      if (res[0]?.sc >= 9) { H.sfx.fanfare(); H.say(`${res[0].p.name} tiene ojo de pintor.`); } else H.sfx.good();
      await H.wait(5000);
    }
    const best = Object.entries(total).sort((a, b) => b[1] - a[1])[0];
    H.end(rankScores(Object.fromEntries(Object.entries(total).map(([id, v]) => [id, Math.round(v * 100)]))), best ? `Mejor ojo: ${esc(H.player(best[0]).name)} (${(best[1] / ROUNDS).toFixed(2)} de media)` : '');
  },

  ctrl(C) {
    C.html(`
      <div class="colc">
        <h3 id="ch">Mira la tele 👀</h3>
        <div class="cprev" id="cp"></div>
        <label>Tono</label><input type="range" id="sh" min="0" max="360" value="180" class="rhue">
        <label>Saturación</label><input type="range" id="ss" min="0" max="100" value="60">
        <label>Brillo</label><input type="range" id="sv" min="0" max="100" value="70">
        <button class="act" id="cgo" disabled>🎯 Enviar color</button>
      </div>`);
    const sh = C.$('#sh'), ss = C.$('#ss'), sv = C.$('#sv'), cp = C.$('#cp'), go = C.$('#cgo'), ch = C.$('#ch');
    let r = 0;
    let open = false;
    const paint = () => {
      const c = { h: +sh.value, s: +ss.value, v: +sv.value };
      cp.style.background = rgbCss(c);
      ss.style.background = `linear-gradient(90deg, ${rgbCss({ ...c, s: 0 })}, ${rgbCss({ ...c, s: 100 })})`;
      sv.style.background = `linear-gradient(90deg, #000, ${rgbCss({ ...c, v: 100 })})`;
    };
    for (const i of [sh, ss, sv]) i.addEventListener('input', paint);
    paint();
    go.onclick = () => {
      if (!open) return;
      open = false;
      go.disabled = true;
      go.textContent = '✅ Enviado';
      C.send('guess', { r, h: +sh.value, s: +ss.value, v: +sv.value });
      C.vibrate(40);
    };
    C.onPub((p) => {
      if (p.r !== r) { r = p.r; go.textContent = '🎯 Enviar color'; }
      if (p.ph === 'look') { open = false; go.disabled = true; ch.textContent = '👀 ¡Memoriza el color de la tele!'; }
      if (p.ph === 'guess' && go.textContent !== '✅ Enviado') { open = true; go.disabled = false; ch.textContent = '🎨 Recréalo'; }
      if (p.ph === 'reveal') { open = false; go.disabled = true; const v = p.res?.[C.me.id]; ch.textContent = v == null ? 'Mira la tele' : `Tu nota: ${v.toFixed(2)} / 10`; }
    });
  },
};
