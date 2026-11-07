import { drawAvatar, esc, pick, shuffle, clamp } from '../util.js';

const NAMES = [['Los Cuñaos', 'Las Suegras'], ['Team Resaca', 'Team Siesta'], ['Gin-tonic FC', 'Calimocho United'], ['Los del Fondo Norte', 'Los del Fondo Sur'], ['Los Sin Wifi', 'Los Sin Batería'], ['Hacienda', 'Los Autónomos']];
const ROUNDS = 3;
const ROUND_S = 25;

export default {
  id: 'soga',
  name: 'Tira y Afloja',
  emoji: '🪢',
  tag: 'team',
  min: 1,
  sensors: true,
  desc: 'Dos equipos, una cuerda y un charco de barro en medio. Agita el móvil como si te fuera la vida para tirar de la cuerda. Al mejor de tres rondas. Los brazos mañana os van a odiar.',
  say: 'Dos equipos. Agitad el móvil como locos para tirar de la cuerda. Al mejor de tres.',
  how: ['🫨 <b>Agita el móvil</b> lo más fuerte que puedas (sin soltarlo, por favor)', '🪢 Gana quien arrastre la cuerda hasta su lado', '🏆 Al mejor de 3 rondas · el más bestia se lleva +20'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const ids = shuffle(H.players.map((p) => p.id));
    const A = ids.filter((_, i) => i % 2 === 0);
    const B = ids.filter((_, i) => i % 2 === 1);
    const [nameA, nameB] = pick(NAMES);
    const team = Object.fromEntries([...A.map((id) => [id, 'A']), ...B.map((id) => [id, 'B'])]);
    const effort = Object.fromEntries(ids.map((id) => [id, 0]));
    const last = {};
    let wins = { A: 0, B: 0 };
    let pos = 0;
    let round = 0;
    let running = false;
    let t = 0;
    let pubT = 0;
    let pull = { A: 0, B: 0 };

    H.privMany(Object.fromEntries(ids.map((id) => [id, { team: team[id], name: team[id] === 'A' ? nameA : nameB }])));

    const draw = (time) => {
      const W = c.W, Hh = c.H;
      const g = ctx.createLinearGradient(0, 0, 0, Hh);
      g.addColorStop(0, '#2a6fdb');
      g.addColorStop(0.55, '#8fd3ff');
      g.addColorStop(0.56, '#4f8a2b');
      g.addColorStop(1, '#2c5418');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, Hh);
      const cy = Hh * 0.62;
      ctx.fillStyle = '#5b3a1a';
      ctx.beginPath();
      ctx.ellipse(W / 2, cy + 40, 120, 30, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#7a5226';
      ctx.font = '700 18px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BARRO', W / 2, cy + 46);
      const off = pos * W * 0.22;
      ctx.strokeStyle = '#d9b77a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(40, cy);
      ctx.lineTo(W - 40, cy);
      ctx.stroke();
      ctx.fillStyle = '#ff3b3b';
      ctx.fillRect(W / 2 + off - 6, cy - 30, 12, 60);
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 3;
      for (const xx of [W / 2 - W * 0.22, W / 2 + W * 0.22]) {
        ctx.beginPath();
        ctx.moveTo(xx, cy - 60);
        ctx.lineTo(xx, cy + 60);
        ctx.stroke();
      }
      const lean = (side) => (running ? Math.sin(time * 20) * Math.min(8, pull[side] * 0.5) : 0);
      A.forEach((id, i) => {
        const p = H.player(id);
        drawAvatar(ctx, p, W / 2 + off - 110 - i * 80 + lean('A'), cy - 10, 30, { name: true });
      });
      B.forEach((id, i) => {
        const p = H.player(id);
        drawAvatar(ctx, p, W / 2 + off + 110 + i * 80 + lean('B'), cy - 10, 30, { name: true });
      });
      ctx.font = '700 34px Bungee, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.lineWidth = 6;
      ctx.textAlign = 'left';
      ctx.strokeText(`${nameA} ${wins.A}`, 30, 105);
      ctx.fillText(`${nameA} ${wins.A}`, 30, 105);
      ctx.textAlign = 'right';
      ctx.strokeText(`${wins.B} ${nameB}`, W - 30, 105);
      ctx.fillText(`${wins.B} ${nameB}`, W - 30, 105);
      ctx.textAlign = 'center';
      ctx.font = '700 28px Rubik, sans-serif';
      if (round) {
        ctx.strokeText(`Ronda ${round} · ⏱ ${Math.max(0, Math.ceil(ROUND_S - t))}`, W / 2, 150);
        ctx.fillText(`Ronda ${round} · ⏱ ${Math.max(0, Math.ceil(ROUND_S - t))}`, W / 2, 150);
      }
    };

    H.loop((dt, time) => {
      if (running) {
        t += dt;
        const sum = { A: 0, B: 0 };
        for (const id of ids) {
          const inp = H.input(id);
          if (inp.r !== round) continue;
          const e = Number(inp.e) || 0;
          const d = Math.max(0, e - (last[id] || 0));
          last[id] = Math.max(last[id] || 0, e);
          effort[id] += d;
          sum[team[id]] += d;
        }
        const fa = A.length ? sum.A / A.length : 0;
        const fb = B.length ? sum.B / B.length : 0;
        pull.A = pull.A * 0.9 + (fa / Math.max(dt, 0.001)) * 0.1;
        pull.B = pull.B * 0.9 + (fb / Math.max(dt, 0.001)) * 0.1;
        pos = clamp(pos + (fb - fa) * 0.045, -1, 1);
        pubT -= dt;
        if (pubT <= 0) { pubT = 0.25; H.pubUp({ pos: +pos.toFixed(2) }); }
      }
      draw(time);
    });

    for (round = 1; round <= ROUNDS; round++) {
      pos = 0;
      t = 0;
      for (const id of ids) last[id] = 0;
      H.pub({ round, go: false, pos: 0, nameA, nameB });
      H.banner(`Ronda ${round}`, 1200);
      await H.wait(1300);
      await H.countdown();
      running = true;
      H.pubUp({ go: true });
      await H.waitUntil(ROUND_S * 1000, (done) => {
        const iv = H.every(100, () => { if (Math.abs(pos) >= 1) { clearInterval(iv); done(); } });
      });
      running = false;
      H.pubUp({ go: false });
      const w = pos < 0 ? 'A' : pos > 0 ? 'B' : null;
      if (w) {
        wins[w]++;
        H.sfx.splash();
        H.banner(`🏆 ${esc(w === 'A' ? nameA : nameB)}`, 2000);
        H.say(`Ronda para ${w === 'A' ? nameA : nameB}. Los otros, al barro.`);
        (w === 'A' ? B : A).forEach((id) => H.buzz(id, 400));
      } else H.banner('Empate. Qué aburrido.', 2000);
      await H.wait(2600);
      if (wins.A >= 2 || wins.B >= 2) break;
    }
    const winner = wins.A > wins.B ? 'A' : wins.B > wins.A ? 'B' : null;
    const mvp = Object.entries(effort).sort((a, b) => b[1] - a[1])[0];
    const pts = {};
    for (const id of ids) pts[id] = winner ? (team[id] === winner ? 100 : 30) : 60;
    if (mvp && mvp[1] > 0) pts[mvp[0]] += 20;
    H.end(pts, `${winner ? `Gana ${esc(winner === 'A' ? nameA : nameB)}` : 'Empate'} · El más bestia: ${esc(H.player(mvp[0]).name)} (+20)`);
  },

  ctrl(C) {
    C.html(`
      <div class="soga">
        <h2 id="steam">…</h2>
        <div class="big" id="sicon">🪢</div>
        <div class="srope"><i id="smark"></i></div>
        <div class="prog"><i id="seff"></i></div>
        <button class="act alt hidden" id="stap">💪 TIRA (toca rápido)</button>
      </div>`);
    let r = 0;
    let e = 0;
    let go = false;
    let side = 'A';
    let inst = 0;
    const stap = C.$('#stap');
    const sendE = () => C.input({ e: +e.toFixed(2), r });
    C.onPriv((s) => {
      if (!s.team) return;
      side = s.team;
      C.$('#steam').textContent = s.name;
      C.root.style.setProperty('--team', side === 'A' ? '#ff3b6b' : '#3db8ff');
      C.root.querySelector('.soga').classList.add(side === 'A' ? 'ta' : 'tb');
    });
    C.motion((m) => {
      inst = inst * 0.85 + m.mag * 0.15;
      C.$('#seff').style.width = `${Math.min(100, inst * 4)}%`;
      if (!go) return;
      e += Math.max(0, m.mag - 3) * m.dt;
      sendE();
    });
    C.tap(stap, () => { if (go) { e += 0.8; inst = 20; sendE(); C.vibrate(10); } });
    C.onPub((p) => {
      if (p.round !== r) { r = p.round; e = 0; }
      go = !!p.go;
      C.$('#sicon').textContent = go ? '🫨' : '✋';
      stap.classList.toggle('hidden', !go || C.sensor.motionSeen);
      const pos = side === 'A' ? -(p.pos || 0) : p.pos || 0;
      C.$('#smark').style.left = `${50 + pos * 45}%`;
    });
  },
};
