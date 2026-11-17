import { drawAvatar, rankScores, esc, rand, clamp } from '../util.js';

const ROUNDS = 3;
const ROUND_MS = 16000;

export default {
  id: 'champan',
  name: 'Champán Ruso',
  emoji: '🍾',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Agita tu botella para meterle presión y descórchala cuando quieras: cuanta más presión, más puntos. Todas las botellas de la ronda tienen el mismo límite secreto… y si lo pasas, te explota en la cara.',
  say: 'Agitad la botella y descorchad antes de que os explote. Cada botella tiene un límite secreto.',
  how: ['🫨 <b>Agita el móvil</b> para subir la presión', '🍾 Pulsa <b>DESCORCHAR</b> para asegurar los puntos', '😬 Cuando cruje (vibra) estás cerca del límite: a todos os avisa en el mismo punto', '💥 Si te pasas o se acaba el tiempo: 0 puntos'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const total = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    let st = {};
    let round = 0;
    let endAt = 0;
    let corks = [];
    let shards = [];

    const resolve = (id, kind, score = 0) => {
      const s = st[id];
      if (!s || s.state !== 'shake') return;
      s.state = kind;
      s.score = score;
      total[id] += score;
      const p = H.player(id);
      if (kind === 'boom') {
        H.sfx.boom();
        H.buzz(id, [600]);
        H.priv(id, { st: 'boom', round });
        for (let k = 0; k < 18; k++) shards.push({ id, x: 0, y: 0, vx: rand(-300, 300), vy: rand(-500, -100), life: 1.2 });
        H.banner(`💥 A ${esc(p.name)} le ha explotado`, 1300, 'small');
      } else if (kind === 'popped') {
        H.sfx.pop();
        H.buzz(id, 60);
        H.priv(id, { st: 'popped', score, round });
        corks.push({ id, x: 0, y: 0, vx: rand(-60, 60), vy: -200 - score * 9, life: 2.5 });
      } else {
        H.priv(id, { st: 'flat', round });
      }
    };

    H.on((pid, type, d) => {
      if (type !== 'pop') return;
      const s = st[pid];
      if (!s || s.state !== 'shake') return;
      const p = clamp(Number(d.p) || 0, 0, 200);
      if (p >= s.thr) resolve(pid, 'boom');
      else resolve(pid, 'popped', Math.round(p));
    });

    const bottleX = (i) => (c.W / (H.players.length + 1)) * (i + 1);

    H.loop((dt, time) => {
      const W = c.W, Hh = c.H;
      const g = ctx.createLinearGradient(0, 0, 0, Hh);
      g.addColorStop(0, '#1b0b2e');
      g.addColorStop(1, '#3a1440');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, Hh);
      if (round) {
        for (const [id, s] of Object.entries(st)) {
          if (s.state !== 'shake') continue;
          const inp = H.input(id);
          if (inp.r !== round) continue;
          s.p = Number(inp.p) || 0;
          s.shake = Number(inp.s) || 0;
          if (s.p >= s.thr) resolve(id, 'boom');
          else if (s.p >= s.creakAt && !s.creak) { s.creak = true; H.privUp(id, { creak: true }); }
        }
      }
      const n = H.players.length;
      const bh = Math.min(Hh * 0.42, 340);
      const bw = Math.min(bh * 0.32, (W / (n + 1)) * 0.55);
      const baseY = Hh * 0.78;
      H.players.forEach((p, i) => {
        const s = st[p.id] || { p: 0, state: 'shake', shake: 0 };
        const jx = s.state === 'shake' ? Math.sin(time * 60 + i) * Math.min(12, s.shake * 0.8) : 0;
        const x = bottleX(i) + jx;
        ctx.save();
        ctx.translate(x, baseY);
        if (s.state !== 'boom') {
          ctx.fillStyle = '#123d22';
          ctx.strokeStyle = 'rgba(255,255,255,.35)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-bw / 2, -bh * 0.62, bw, bh * 0.62, 14);
          ctx.moveTo(-bw / 2, -bh * 0.6);
          ctx.quadraticCurveTo(-bw * 0.18, -bh * 0.75, -bw * 0.16, -bh * 0.92);
          ctx.lineTo(bw * 0.16, -bh * 0.92);
          ctx.quadraticCurveTo(bw * 0.18, -bh * 0.75, bw / 2, -bh * 0.6);
          ctx.fill();
          ctx.stroke();
          const lvl = clamp(s.p / 100, 0, 1.05);
          const lg = ctx.createLinearGradient(0, 0, 0, -bh * 0.6);
          lg.addColorStop(0, '#ffd34d');
          lg.addColorStop(1, lvl > 0.75 ? '#ff4d4d' : '#fff3b0');
          ctx.fillStyle = lg;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(-bw / 2 + 6, -6 - (bh * 0.6 - 12) * Math.min(1, lvl), bw - 12, (bh * 0.6 - 12) * Math.min(1, lvl));
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#e9d8a6';
          ctx.fillRect(-bw / 2 + 4, -bh * 0.4, bw - 8, bh * 0.16);
          ctx.fillStyle = '#5a3b12';
          ctx.font = `700 ${Math.round(bw * 0.2)}px Bungee, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.state === 'popped' ? s.score : s.state === 'flat' ? '😴' : Math.round(s.p), 0, -bh * 0.32);
          if (s.state === 'shake') {
            ctx.fillStyle = '#c99a5b';
            ctx.fillRect(-bw * 0.13, -bh * 1.0, bw * 0.26, bh * 0.09);
            if (s.creak) {
              ctx.strokeStyle = '#fff';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(-bw * 0.3, -bh * 0.5);
              ctx.lineTo(-bw * 0.05, -bh * 0.42);
              ctx.lineTo(-bw * 0.2, -bh * 0.3);
              ctx.stroke();
            }
          }
          if (s.state === 'popped') {
            for (let k = 0; k < 6; k++) {
              ctx.fillStyle = 'rgba(255,240,180,.8)';
              ctx.beginPath();
              ctx.arc(Math.sin(time * 9 + k) * bw * 0.2, -bh * 0.95 - ((time * 140 + k * 30) % 90), 4 + k % 3, 0, 7);
              ctx.fill();
            }
          }
        } else {
          ctx.font = `${Math.round(bh * 0.4)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('💥', 0, -bh * 0.3);
        }
        ctx.restore();
        drawAvatar(ctx, p, bottleX(i), baseY + 48, 28, { name: true });
        ctx.fillStyle = '#ffd34d';
        ctx.font = '700 20px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Total: ${total[p.id]}`, bottleX(i), baseY + 120);
      });
      for (const k of corks) {
        const i = H.players.findIndex((p) => p.id === k.id);
        k.vy += 400 * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.life -= dt;
        ctx.fillStyle = '#c99a5b';
        ctx.fillRect(bottleX(i) + k.x - 8, baseY - bh + k.y, 16, 22);
      }
      for (const s of shards) {
        const i = H.players.findIndex((p) => p.id === s.id);
        s.vy += 900 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        ctx.fillStyle = 'rgba(40,140,70,.9)';
        ctx.fillRect(bottleX(i) + s.x, baseY - bh * 0.5 + s.y, 8, 5);
      }
      corks = corks.filter((k) => k.life > 0);
      shards = shards.filter((s) => s.life > 0);
      ctx.fillStyle = '#fff';
      ctx.font = '700 30px Rubik, sans-serif';
      ctx.textAlign = 'center';
      if (round) {
        const left = Math.max(0, (endAt - H.now()) / 1000);
        ctx.fillText(`Ronda ${round}/${ROUNDS}   ·   ⏱ ${left.toFixed(1)}`, W / 2, 50);
      }
    });

    for (round = 1; round <= ROUNDS; round++) {
      st = {};
      // Mismo límite y mismo aviso para todos en cada ronda: gana quien mejor se la juega, no quien tiene suerte.
      const thr = rand(58, 96);
      const creakAt = thr - rand(8, 14);
      for (const p of H.players) {
        st[p.id] = { p: 0, thr, creakAt, state: 'shake', shake: 0, creak: false, score: 0 };
      }
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { st: 'wait', round }])));
      H.pub({ ph: 'wait', round });
      H.banner(`Ronda ${round}`, 1200);
      await H.wait(1300);
      await H.countdown();
      endAt = H.now() + ROUND_MS;
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { st: 'shake', round }])));
      H.pub({ ph: 'go', round, end: endAt });
      await H.waitUntil(ROUND_MS, (done) => {
        const iv = H.every(150, () => { if (Object.values(st).every((s) => s.state !== 'shake')) { clearInterval(iv); done(); } });
      });
      for (const [id, s] of Object.entries(st)) if (s.state === 'shake') resolve(id, 'flat');
      H.pub({ ph: 'end', round });
      const roundBest = Object.entries(st).filter(([, s]) => s.state === 'popped').sort((a, b) => b[1].score - a[1].score)[0];
      if (roundBest) H.say(`${H.player(roundBest[0]).name} se lleva ${roundBest[1].score}.`);
      else H.say('Nadie ha descorchado nada. Penoso.');
      await H.wait(3500);
    }
    H.end(rankScores(total), 'Puntos = suma de presión al descorchar en las 3 rondas');
  },

  ctrl(C) {
    C.html(`
      <div class="champ">
        <div class="gauge"><i id="gfill"></i><b id="gval">0</b></div>
        <h2 id="cst">Espera…</h2>
        <p id="csub"></p>
        <button class="act" id="pop">🍾 DESCORCHAR</button>
        <button class="act alt hidden" id="tapshake">🫨 AGITAR (toca rápido)</button>
      </div>`);
    const fill = C.$('#gfill'), val = C.$('#gval'), cst = C.$('#cst'), csub = C.$('#csub');
    const popB = C.$('#pop'), tapB = C.$('#tapshake');
    let p = 0;
    let intensity = 0;
    let active = false;
    let round = 0;
    let creak = false;
    let lastTap = 0;
    const paint = () => {
      val.textContent = Math.round(p);
      fill.style.height = `${Math.min(100, p)}%`;
      fill.style.background = p > 75 ? '#ff4d4d' : p > 50 ? '#ffb000' : '#2ee59d';
    };
    C.motion((m) => {
      intensity = intensity * 0.9 + m.mag * 0.1;
      if (!active) return;
      // Tope de velocidad: agitar más fuerte no da ventaja, solo hace falta agitar.
      p += Math.min(14, Math.max(0, m.mag - 3.5) * 1.1) * m.dt;
      paint();
      C.input({ p: +p.toFixed(1), s: +intensity.toFixed(1), r: round });
      if (creak && m.mag > 6 && Math.random() < 0.15) C.vibrate(25);
    });
    C.tap(tapB, () => {
      if (!active) return;
      const tNow = performance.now();
      p += Math.min(2.5, (14 * (tNow - lastTap)) / 1000);
      lastTap = tNow;
      intensity = 10;
      paint();
      C.input({ p: +p.toFixed(1), s: 10, r: round });
    });
    C.tap(popB, () => {
      if (!active) return;
      active = false;
      C.send('pop', { p: +p.toFixed(1) });
      popB.disabled = true;
    });
    C.onPriv((s) => {
      if (s.round !== round) { round = s.round; p = 0; creak = false; paint(); }
      if (s.creak && !creak) { creak = true; csub.textContent = '😬 La botella cruje…'; C.vibrate([40, 40, 40]); }
      if (s.st === 'wait') { active = false; cst.textContent = `Ronda ${round}: prepárate`; csub.textContent = ''; popB.disabled = true; tapB.classList.add('hidden'); }
      else if (s.st === 'shake') {
        active = true;
        cst.textContent = '¡AGITA!';
        if (!creak) csub.textContent = 'Descorcha antes de que explote';
        popB.disabled = false;
        tapB.classList.toggle('hidden', C.sensor.motionSeen);
      } else if (s.st === 'boom') { active = false; cst.textContent = '💥 ¡BOOM!'; csub.textContent = 'Te ha explotado. 0 puntos.'; popB.disabled = true; }
      else if (s.st === 'popped') { active = false; cst.textContent = `🍾 +${s.score}`; csub.textContent = '¡Descorchada!'; popB.disabled = true; }
      else if (s.st === 'flat') { active = false; cst.textContent = '😴 Tiempo'; csub.textContent = 'No has descorchado. 0 puntos.'; popB.disabled = true; }
    });
  },
};
