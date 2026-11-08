import { esc, shuffle, avatarHtml, tone } from '../util.js';

const PADS = [
  { id: 'rojo', name: 'ROJO', col: '#ff2d4a', f: 262 },
  { id: 'azul', name: 'AZUL', col: '#2f6bff', f: 330 },
  { id: 'verde', name: 'VERDE', col: '#1fcc55', f: 392 },
  { id: 'amarillo', name: 'AMARILLO', col: '#ffd500', f: 440 },
  { id: 'morado', name: 'MORADO', col: '#b36bff', f: 523 },
  { id: 'naranja', name: 'NARANJA', col: '#ff7a2e', f: 587 },
];
const P = Object.fromEntries(PADS.map((p) => [p.id, p]));

export default {
  id: 'simon',
  name: 'Simón Borracho',
  emoji: '🧠',
  tag: 'coop',
  min: 1,
  desc: 'La tele enseña una secuencia de colores que crece cada ronda. Cada uno tiene solo algunos colores en su móvil, así que hay que tocarlos en orden entre todos sin pisarse. Y de vez en cuando se cambian los colores de dueño. Tres fallos y a casa.',
  say: 'Memorizad la secuencia y repetidla entre todos. Cada uno tiene unos colores distintos.',
  how: ['👀 Memoriza la secuencia de la tele', '👆 Si el siguiente color es tuyo, <b>púlsalo</b>. Coordinaos gritando', '❤️ Tres fallos y se acaba · 🔀 los colores cambian de dueño'],

  async host(H) {
    const root = H.html(`
      <div class="simon">
        <div class="shead"><span id="slvl"></span><span id="slives"></span></div>
        <div class="spads" id="spads">${PADS.map((p) => `<div class="spad" id="sp-${p.id}" style="--c:${p.col}"><b>${p.name}</b><div class="sown"></div></div>`).join('')}</div>
        <div class="sinfo" id="sinfo"></div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    const presses = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    let seq = [];
    let lives = 3;
    let best = 0;
    let owner = {};
    let phase = 'watch';
    let idx = 0;
    let lastInput = 0;
    let result = null;

    const flash = (id, ms = 380) => {
      const el = $(`#sp-${id}`);
      el.classList.add('on');
      tone(P[id].f, ms / 1000, 'triangle', 0.25);
      H.after(ms, () => el.classList.remove('on'));
    };
    const deal = () => {
      owner = {};
      const ids = shuffle(H.players.map((p) => p.id));
      const map = Object.fromEntries(ids.map((id) => [id, []]));
      shuffle(PADS).forEach((p, i) => { const who = ids[i % ids.length]; map[who].push(p.id); owner[p.id] = who; });
      H.privMany(Object.fromEntries(Object.entries(map).map(([id, pads]) => [id, { pads }])));
      for (const p of PADS) $(`#sp-${p.id} .sown`).innerHTML = avatarHtml(H.player(owner[p.id]), 36);
    };
    const paint = () => {
      $('#slvl').textContent = `Nivel ${seq.length}`;
      $('#slives').textContent = '❤️'.repeat(lives) + '🖤'.repeat(3 - lives);
    };

    H.on((pid, type, d) => {
      if (type !== 'press' || phase !== 'play' || owner[d.pad] !== pid) return;
      lastInput = Date.now();
      presses[pid]++;
      if (d.pad === seq[idx]) {
        flash(d.pad, 220);
        idx++;
        if (idx >= seq.length) { phase = 'wait'; result = 'ok'; }
      } else {
        phase = 'wait';
        result = { bad: pid, pad: d.pad };
      }
    });

    deal();
    paint();
    await H.wait(1200);
    while (lives > 0) {
      seq.push(PADS[Math.floor(Math.random() * PADS.length)].id);
      if (seq.length >= 4 && seq.length % 3 === 1) {
        deal();
        H.banner('🔀 ¡Cambio de colores!', 1600);
        H.players.forEach((p) => H.buzz(p.id, [150, 80, 150]));
        await H.wait(1800);
      }
      let replay = true;
      while (replay && lives > 0) {
        paint();
        phase = 'watch';
        H.pub({ ph: 'watch', lvl: seq.length });
        $('#sinfo').textContent = '👀 Memorizad…';
        await H.wait(900);
        const step = Math.max(330, 700 - seq.length * 30);
        for (const id of seq) {
          flash(id, step * 0.7);
          await H.wait(step);
        }
        idx = 0;
        result = null;
        phase = 'play';
        lastInput = Date.now();
        H.pub({ ph: 'play', lvl: seq.length });
        $('#sinfo').textContent = '👆 ¡Vuestro turno!';
        await H.waitUntil(seq.length * 6000 + 4000, (done) => {
          const iv = H.every(100, () => {
            if (!result && Date.now() - lastInput > 6000) result = { slow: true };
            if (result) { clearInterval(iv); done(); }
          });
        });
        phase = 'wait';
        if (result === 'ok') {
          best = seq.length;
          H.sfx.good();
          $('#sinfo').textContent = '✅ ¡Bien!';
          replay = false;
          await H.wait(900);
        } else {
          lives--;
          paint();
          H.sfx.bad();
          const r = result || { slow: true };
          const exp = P[seq[idx]];
          const who = r.bad ? H.player(r.bad) : null;
          $('#sinfo').innerHTML = r.slow ? `🐢 Demasiado lentos. Tocaba <b style="color:${exp.col}">${exp.name}</b>` : `❌ ${esc(who.name)} ha pulsado ${P[r.pad].name}. Tocaba <b style="color:${exp.col}">${exp.name}</b>`;
          if (who) H.say(`${who.name}, era el ${exp.name.toLowerCase()}.`);
          H.players.forEach((p) => H.buzz(p.id, 300));
          await H.wait(2200);
        }
      }
    }
    H.pub({ ph: 'over' });
    H.say(best >= 10 ? `Nivel ${best}. Memoria de elefante.` : best >= 6 ? `Nivel ${best}. Aceptable para ir bebidos.` : `Nivel ${best}. Vergonzoso.`);
    const top = Object.entries(presses).sort((a, b) => b[1] - a[1])[0];
    const pts = {};
    for (const p of H.players) pts[p.id] = Math.min(100, best * 9) + (top && p.id === top[0] && top[1] > 0 ? 15 : 0);
    H.end(pts, `Secuencia máxima: ${best} colores (+9 c/u a todos) · Más activo: ${esc(H.player(top[0]).name)} (+15)`);
  },

  ctrl(C) {
    C.html('<div class="sim"><h2 id="sh">👀 Mira la tele</h2><div class="simpads" id="sp"></div></div>');
    const sh = C.$('#sh'), sp = C.$('#sp');
    let play = false;
    C.onPriv((s) => {
      if (!s.pads) return;
      sp.innerHTML = s.pads.map((id) => `<button data-p="${id}" style="background:${P[id].col}">${P[id].name}</button>`).join('');
      sp.className = `simpads n${s.pads.length}`;
      C.$$('#sp button').forEach((b) => C.tap(b, () => {
        if (!play) return;
        C.send('press', { pad: b.dataset.p });
        C.vibrate(30);
        b.classList.add('on');
        C.after(150, () => b.classList.remove('on'));
      }));
      C.vibrate(80);
    });
    C.onPub((p) => {
      play = p.ph === 'play';
      sp.classList.toggle('off', !play);
      sh.textContent = p.ph === 'play' ? '👆 ¡A tocar! (en orden)' : p.ph === 'over' ? '🧠 Fin' : `👀 Memoriza (nivel ${p.lvl || 1})`;
    });
  },
};
