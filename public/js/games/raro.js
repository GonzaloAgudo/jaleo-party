import { rankScores, esc, pick, shuffle, avatarHtml } from '../util.js';

const PAIRS = [['🙂', '🙃'], ['🍏', '🍎'], ['😺', '😸'], ['🐵', '🙈'], ['☕', '🍵'], ['🔒', '🔓'], ['💛', '🧡'], ['🎅', '🤶'], ['😀', '😃'], ['🕐', '🕑'],
  ['🍺', '🍻'], ['🐶', '🐕'], ['😴', '😪'], ['🌝', '🌚'], ['🚗', '🚙'], ['👍', '👎'], ['🐢', '🦎'], ['🍋', '🍌'], ['🌕', '🌖'], ['🥂', '🍾']];
const SIZES = [[4, 3], [5, 3], [5, 4], [6, 4], [6, 5], [7, 5], [8, 5], [8, 6]];

export default {
  id: 'raro',
  name: 'Encuentra al Raro',
  emoji: '🔍',
  tag: 'vs',
  min: 1,
  desc: 'En la tele aparece una cuadrícula llena de dibujos iguales… menos uno. Encuéntralo y toca su misma posición en tu móvil antes que nadie. Cada ronda la cuadrícula es más grande y los dibujos se parecen más.',
  say: 'Buscad el dibujo diferente y tocad su posición en el móvil. Fallar te deja fuera de la ronda.',
  how: ['🔍 Busca en la tele el <b>único dibujo distinto</b>', '👆 Toca <b>la misma casilla</b> en tu móvil', '⚡ El primero gana más · fallar resta y te bloquea la ronda'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const root = H.html('<div class="raro"><div class="rhead" id="rh"></div><div class="rgrid" id="rg"></div><div class="rres" id="rr"></div></div>');
    const $ = (s) => root.querySelector(s);
    const pairs = shuffle(PAIRS);
    let cur = null;
    let ans = {};
    let curFit = null;
    const onResize = () => curFit?.();
    addEventListener('resize', onResize);
    H.onEnd(() => removeEventListener('resize', onResize));
    H.on((pid, type, d) => {
      if (type !== 'pick' || !cur || d.r !== cur.r || ans[pid]) return;
      ans[pid] = { i: d.i, t: Math.max(0, (Number(d.t) || H.now()) - cur.at) };
      H.sfx.blip();
    });
    for (let r = 1; r <= SIZES.length; r++) {
      const [cols, rows] = SIZES[r - 1];
      const [a, b] = Math.random() < 0.5 ? pairs[r - 1] : pairs[r - 1].slice().reverse();
      const odd = Math.floor(Math.random() * cols * rows);
      ans = {};
      $('#rh').textContent = `Ronda ${r} de ${SIZES.length}`;
      $('#rr').innerHTML = '';
      const g = $('#rg');
      g.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
      // Que quepan todas las filas: el tamaño de casilla sale del hueco libre, no solo del ancho.
      const fit = () => {
        const cell = Math.min((innerWidth * 0.92) / cols, (innerHeight - 230) / rows * 1.5);
        g.style.width = `${cell * cols}px`;
        g.style.fontSize = `${Math.max(18, cell * 0.42)}px`;
      };
      fit();
      curFit = fit;
      g.innerHTML = Array.from({ length: cols * rows }, (_, i) => `<span data-i="${i}">${i === odd ? b : a}</span>`).join('');
      g.classList.add('hide');
      const at = H.now() + 1200;
      cur = { r, at };
      H.pub({ r, cols, rows, at });
      await H.wait(at - H.now());
      g.classList.remove('hide');
      H.sfx.tick();
      await H.waitUntil(12000, (done) => {
        const iv = H.every(100, () => {
          if (H.players.every((p) => ans[p.id] || !H.online(p.id))) { clearInterval(iv); done(); }
        });
      });
      cur = null;
      g.querySelector(`[data-i="${odd}"]`).classList.add('odd');
      const good = Object.entries(ans).filter(([, v]) => v.i === odd).sort((x, y) => x[1].t - y[1].t);
      good.forEach(([id], k) => { score[id] += [3, 2, 1][k] || 1; });
      for (const [id, v] of Object.entries(ans)) if (v.i !== odd) score[id] -= 1;
      $('#rr').innerHTML = H.players.map((p) => {
        const v = ans[p.id];
        const k = good.findIndex(([id]) => id === p.id);
        return `<span class="schip ${v ? (v.i === odd ? 'ok' : 'bad') : 'slow'}">${avatarHtml(p, 32)}<b>${esc(p.name)}</b><i>${!v ? '💤' : v.i === odd ? `+${[3, 2, 1][k] || 1} · ${(v.t / 1000).toFixed(2)}s` : '−1'}</i></span>`;
      }).join('');
      H.pub({ r, done: true, odd });
      if (good.length) H.sfx.coin(); else H.sfx.bad();
      await H.wait(2800);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    C.html('<div class="rarc"><h3 id="rh">Mira la tele 👀</h3><div class="rpad" id="rp"></div></div>');
    const rp = C.$('#rp'), rh = C.$('#rh');
    let r = 0;
    let locked = true;
    C.onPub((p) => {
      if (!p.r) return;
      if (p.done) {
        locked = true;
        rp.querySelector(`[data-i="${p.odd}"]`)?.classList.add('odd');
        rh.textContent = 'Mira la tele 👀';
        return;
      }
      if (p.r === r) return;
      r = p.r;
      locked = true;
      rh.textContent = '¡Prepárate!';
      rp.style.gridTemplateColumns = `repeat(${p.cols}, 1fr)`;
      rp.innerHTML = Array.from({ length: p.cols * p.rows }, (_, i) => `<button data-i="${i}"></button>`).join('');
      C.$$('#rp button').forEach((b) => C.tap(b, () => {
        if (locked) return;
        locked = true;
        b.classList.add('picked');
        C.send('pick', { r, i: Number(b.dataset.i), t: C.now() });
        C.vibrate(30);
      }));
      C.after(Math.max(0, p.at - C.now()), () => { locked = false; rh.textContent = '¿Dónde está el raro?'; });
    });
  },
};
