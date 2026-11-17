import { rankScores, esc, rand, randInt, pick, shuffle, avatarHtml } from '../util.js';

const ROUNDS = [
  { size: 3, n: [6, 9], gap: 900, speed: 1.6 },
  { size: 4, n: [9, 13], gap: 700, speed: 1.3 },
  { size: 5, n: [12, 16], gap: 550, speed: 1.05, colors: true },
  { size: 6, n: [15, 20], gap: 420, speed: 0.85 },
  { size: 7, n: [18, 24], gap: 330, speed: 0.7, colors: true },
];
const COLS = [{ n: 'ROJOS', c: '#ff2d4a' }, { n: 'AZULES', c: '#2f6bff' }, { n: 'AMARILLOS', c: '#ffd500' }];

export default {
  id: 'cubos',
  name: 'Cuenta Cubos',
  emoji: '🟥',
  tag: 'vs',
  min: 1,
  desc: 'Por la cuadrícula pasan cubos deslizándose por filas y columnas, cada vez más rápido, en más direcciones y en una cuadrícula más grande. Cuéntalos y di cuántos han pasado. En algunas rondas solo cuentan los de un color.',
  say: 'Contad los cubos que pasan por la cuadrícula. Al final, decid cuántos.',
  how: ['🟥 Cuenta los cubos que <b>cruzan</b> la cuadrícula', '🎨 A veces solo cuentan los de <b>un color</b>', '🎯 Exacto: +3 · a uno: +2 · a dos: +1'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    let grid = 3;
    let cubes = [];
    let label = '';
    let answers = {};
    let open = false;
    let r = 0;
    H.on((pid, type, d) => {
      if (type !== 'count' || !open || d.r !== r || answers[pid] !== undefined) return;
      answers[pid] = Math.max(0, Math.min(99, Math.round(Number(d.n) || 0)));
      H.sfx.blip();
    });
    H.loop((dt) => {
      const W = c.W, Hh = c.H;
      ctx.fillStyle = '#0d0a1c';
      ctx.fillRect(0, 0, W, Hh);
      const size = Math.min(W * 0.8, Hh - 220);
      const x0 = (W - size) / 2, y0 = 110;
      const cell = size / grid;
      ctx.strokeStyle = 'rgba(255,255,255,.2)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= grid; i++) {
        ctx.beginPath(); ctx.moveTo(x0 + i * cell, y0); ctx.lineTo(x0 + i * cell, y0 + size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, y0 + i * cell); ctx.lineTo(x0 + size, y0 + i * cell); ctx.stroke();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, size, size);
      ctx.clip();
      for (const q of cubes) {
        q.p += dt / q.speed;
        const along = -1 + q.p * (grid + 2);
        const pos = q.rev ? grid - 1 - along : along;
        const x = q.vert ? q.lane : pos;
        const y = q.vert ? pos : q.lane;
        ctx.fillStyle = q.c;
        ctx.shadowColor = q.c;
        ctx.shadowBlur = 16;
        ctx.fillRect(x0 + x * cell + cell * 0.12, y0 + y * cell + cell * 0.12, cell * 0.76, cell * 0.76);
      }
      ctx.restore();
      ctx.shadowBlur = 0;
      cubes = cubes.filter((q) => q.p < 1);
      ctx.font = '700 32px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, W / 2, 60);
    });
    for (r = 1; r <= ROUNDS.length; r++) {
      const R = ROUNDS[r - 1];
      grid = R.size;
      const target = R.colors ? pick(COLS) : null;
      label = target ? `Ronda ${r}: cuenta solo los ${target.n}` : `Ronda ${r}: cuenta TODOS los cubos`;
      answers = {};
      H.pub({ r, ph: 'watch', q: label });
      H.say(target ? `Contad solo los ${target.n.toLowerCase()}.` : 'Contad todos los cubos.');
      await H.wait(2400);
      const n = randInt(R.n[0], R.n[1]);
      let truth = 0;
      for (let k = 0; k < n; k++) {
        const col = R.colors ? pick(COLS) : COLS[0];
        if (!target || col === target) truth++;
        cubes.push({ lane: randInt(0, grid - 1), vert: Math.random() < 0.5, rev: r > 1 && Math.random() < 0.5, p: 0, speed: R.speed * rand(0.85, 1.2), c: col.c });
        await H.wait(rand(R.gap * 0.5, R.gap * 1.3));
      }
      await H.wait(R.speed * 1000 + 600);
      open = true;
      label = '🔢 ¿Cuántos? Marca tu número en el móvil';
      H.pub({ r, ph: 'answer', q: label });
      await H.waitUntil(15000, (done) => {
        H.every(150, () => { if (H.players.every((p) => answers[p.id] !== undefined || !H.online(p.id))) done(); });
      });
      open = false;
      label = `Eran ${truth}`;
      H.pub({ r, ph: 'reveal', truth });
      const res = H.players.map((p) => ({ p, a: answers[p.id], d: answers[p.id] === undefined ? 99 : Math.abs(answers[p.id] - truth) }));
      for (const x of res) score[x.p.id] += x.d === 0 ? 3 : x.d === 1 ? 2 : x.d === 2 ? 1 : 0;
      const box = H.html(`<div class="cntres">${shuffle(res).sort((a, b) => a.d - b.d).map((x) => `
        <div class="cr ${x.d === 0 ? 'ok' : x.d <= 2 ? 'near' : ''}">${avatarHtml(x.p, 40)}<b>${esc(x.p.name)}</b><span>${x.a ?? '—'}</span></div>`).join('')}</div>`);
      H.sfx[res.some((x) => x.d === 0) ? 'good' : 'bad']();
      H.say(`Eran ${truth}.`);
      await H.wait(4200);
      box.remove();
    }
    H.end(rankScores(score));
  },

  // El mando es el mismo contador que en «El Portero».
  ctrl(C) {
    C.html(`
      <div class="cntc">
        <h3 id="cq">Mira la tele 👀</h3>
        <div class="cnum" id="cn">0</div>
        <div class="cbtns"><button data-d="-5">−5</button><button data-d="-1">−1</button><button data-d="1">+1</button><button data-d="5">+5</button></div>
        <button class="act" id="cgo" disabled>Enviar</button>
      </div>`);
    let n = 0;
    let r = 0;
    let editable = false;
    let open = false;
    const cn = C.$('#cn'), go = C.$('#cgo');
    C.$$('.cbtns button').forEach((b) => C.tap(b, () => {
      if (!editable) return;
      n = Math.max(0, Math.min(99, n + Number(b.dataset.d)));
      cn.textContent = n;
      C.vibrate(10);
    }));
    C.tap(go, () => {
      if (!open) return;
      open = editable = false;
      go.disabled = true;
      go.textContent = '✅ Enviado';
      C.send('count', { r, n });
    });
    C.onPub((p) => {
      if (p.r !== r) { r = p.r; n = 0; cn.textContent = '0'; go.textContent = 'Enviar'; }
      C.$('#cq').textContent = p.ph === 'reveal' ? `Eran ${p.truth} · tú: ${n}` : p.q || 'Mira la tele 👀';
      if (p.ph === 'watch') { editable = true; open = false; go.disabled = true; }
      if (p.ph === 'answer' && go.textContent !== '✅ Enviado') { editable = open = true; go.disabled = false; }
      if (p.ph === 'reveal') { editable = open = false; go.disabled = true; }
    });
  },
};
