import { rankScores, esc, rand, pick, avatarHtml } from '../util.js';

const DUR = 45;
const KINDS = [
  { k: 'topo', e: '🐹', pts: 1, w: 10 },
  { k: 'oro', e: '🌟', pts: 3, w: 1.5 },
  { k: 'bomba', e: '💣', pts: -2, w: 2.5 },
  { k: 'jefe', e: '🤵', pts: 2, w: 1.5 },
];

export default {
  id: 'topos',
  name: 'Cazatopos',
  emoji: '🐹',
  tag: 'vs',
  min: 1,
  desc: 'Nueve agujeros en la tele y los mismos en tu móvil. Cuando asome algo, dale a ese agujero antes que nadie: el topo vale 1, el camarero 2 y la estrella dorada 3. Pero si le das a una bomba, pierdes 2. Cada vez salen más rápido.',
  say: 'Dadle al agujero donde salga el topo antes que nadie. Ojo con las bombas.',
  how: ['🐹 Toca en el móvil el <b>mismo agujero</b> que en la tele', '🌟 Estrella +3 · 🤵 Camarero +2 · 🐹 Topo +1', '💣 Bomba −2 · el primero en darle se lo lleva'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const root = H.html(`
      <div class="topos">
        <div class="cq" id="tq"></div>
        <div class="holes">${Array.from({ length: 9 }, (_, i) => `<div class="hole" id="h${i}"><span></span><i></i></div>`).join('')}</div>
        <div class="tscore" id="tsc"></div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    const up = {}; // agujero → { id, kind, until }
    let seq = 0;
    let running = false;
    const paintScore = () => {
      $('#tsc').innerHTML = H.players.slice().sort((a, b) => score[b.id] - score[a.id]).map((p) => `<span>${avatarHtml(p, 28)} ${esc(p.name)} <b>${score[p.id]}</b></span>`).join('');
    };
    const hide = (i, who) => {
      const hole = $(`#h${i}`);
      hole.classList.remove('up');
      if (who) {
        hole.querySelector('i').textContent = who.name;
        hole.classList.add('hit');
        H.after(450, () => { hole.classList.remove('hit'); hole.querySelector('i').textContent = ''; });
      }
      delete up[i];
      H.pubUp({ [`u${i}`]: null });
    };
    H.on((pid, type, d) => {
      if (type !== 'hit' || !running) return;
      const m = up[d.i];
      if (!m || m.id !== d.id) return;
      const p = H.player(pid);
      score[pid] += m.kind.pts;
      if (m.kind.pts < 0) { H.sfx.boom(); H.buzz(pid, 300); } else H.sfx.hit();
      hide(d.i, p);
      paintScore();
    });
    paintScore();
    H.pub({});
    await H.wait(1000);
    await H.countdown();
    running = true;
    const t0 = Date.now();
    while (Date.now() - t0 < DUR * 1000) {
      const el = (Date.now() - t0) / 1000;
      $('#tq').textContent = `⏱ ${Math.ceil(DUR - el)}`;
      const free = [...Array(9).keys()].filter((i) => !up[i]);
      const howMany = el > 25 ? 2 : 1;
      for (let k = 0; k < howMany && free.length; k++) {
        const i = free.splice(Math.floor(Math.random() * free.length), 1)[0];
        const bag = KINDS.flatMap((x) => Array(Math.round(x.w * 2)).fill(x));
        const kind = pick(bag);
        const id = ++seq;
        const life = Math.max(650, 1500 - el * 18);
        up[i] = { id, kind };
        const hole = $(`#h${i}`);
        hole.querySelector('span').textContent = kind.e;
        hole.classList.add('up');
        H.pubUp({ [`u${i}`]: { id, e: kind.e } });
        H.after(life, () => { if (up[i]?.id === id) hide(i); });
      }
      await H.wait(Math.max(380, 900 - el * 12));
    }
    running = false;
    for (const i of Object.keys(up)) hide(i);
    H.pub({ over: true });
    await H.wait(1500);
    H.end(rankScores(score));
  },

  ctrl(C) {
    C.html(`<div class="toposc"><h3 id="tt">¡Dale al topo!</h3><div class="pholes">${Array.from({ length: 9 }, (_, i) => `<button data-i="${i}"><span></span></button>`).join('')}</div></div>`);
    let pub = {};
    const btns = C.$$('.pholes button');
    btns.forEach((b) => C.tap(b, () => {
      const i = +b.dataset.i;
      const m = pub[`u${i}`];
      b.classList.add('press');
      C.after(120, () => b.classList.remove('press'));
      if (!m) { C.vibrate(15); return; }
      C.send('hit', { i, id: m.id });
      C.vibrate(40);
    }));
    C.onPub((p) => {
      pub = p;
      if (p.over) C.$('#tt').textContent = '🏁 Fin';
      btns.forEach((b, i) => {
        const m = p[`u${i}`];
        b.classList.toggle('up', !!m);
        b.querySelector('span').textContent = m ? m.e : '';
      });
    });
  },
};
