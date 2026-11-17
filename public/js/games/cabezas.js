import { drawAvatar, esc, shuffle, pick, clamp } from '../util.js';

const LIMIT = 75;
const CW = 1.6; // ancho de la pista (alto = 1)
const HR = 0.075, BR = 0.04;
const RIM_Y = 0.6, RIM_W = 0.13;
const NAMES = [['Los Calvos', 'Los Melenas'], ['Cerveceros', 'Vinateros'], ['Resacosos', 'Madrugadores'], ['Los del Sofá', 'Los del Gym']];

export default {
  id: 'cabezas',
  name: 'Cabezazos',
  emoji: '🏀',
  tag: 'team',
  min: 1,
  sensors: true,
  desc: 'Baloncesto de cabezones por equipos: solo vale la cabeza. Muévete con los botones y salta agitando el móvil para meterla en la canasta rival. Cada equipo puede tocarla como mucho 3 veces seguidas antes de pasarla al otro campo; al cuarto toque, balón para el rival.',
  say: 'Baloncesto con la cabeza. Máximo tres toques por equipo antes de pasarla al otro campo.',
  how: ['◀️ ▶️ Muévete · 🦘 <b>agita el móvil</b> (o botón) para saltar', '🏀 Métela en la <b>canasta del rival</b> a cabezazos', '✋ Máximo <b>3 toques</b> por equipo antes de cruzar el centro'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const ids = shuffle(H.players.map((p) => p.id));
    const teamOf = Object.fromEntries(ids.map((id, i) => [id, i % 2 ? 'B' : 'A']));
    const [nameA, nameB] = pick(NAMES);
    const TC = { A: '#ff3b6b', B: '#3db8ff' };
    const heads = ids.map((id, i) => {
      const team = teamOf[id];
      const k = Math.floor(i / 2);
      return { id, p: H.player(id), team, x: team === 'A' ? 0.35 + k * 0.15 : CW - 0.35 - k * 0.15, y: HR, vx: 0, vy: 0, cd: 0, jumpQ: 0 };
    });
    const ball = { x: CW / 2, y: 0.8, vx: 0, vy: 0 };
    const score = { A: 0, B: 0 };
    const baskets = {};
    let touch = { team: null, n: 0 };
    let t = 0;
    let running = false;
    let pause = 0;
    let lastSide = 0;

    H.privMany(Object.fromEntries(ids.map((id) => [id, { team: teamOf[id], name: teamOf[id] === 'A' ? nameA : nameB }])));
    const resetBall = (towards) => {
      ball.x = towards === 'A' ? CW * 0.3 : towards === 'B' ? CW * 0.7 : CW / 2;
      ball.y = 0.85;
      ball.vx = 0;
      ball.vy = 0;
      touch = { team: null, n: 0 };
      lastSide = Math.sign(ball.x - CW / 2);
    };
    resetBall(null);

    H.on((pid, type) => {
      if (type !== 'jump' || !running) return;
      const h = heads.find((q) => q.id === pid);
      if (h) h.jumpQ = 0.15;
    });

    const update = (dt) => {
      t += dt;
      if (pause > 0) { pause -= dt; return; }
      for (const h of heads) {
        const inp = H.input(h.id);
        h.vx = clamp(Number(inp.d) || 0) * 0.75;
        h.x = clamp(h.x + h.vx * dt, HR, CW - HR);
        if (h.jumpQ > 0) { h.jumpQ -= dt; if (h.y <= HR + 0.001) { h.vy = 1.25; h.jumpQ = 0; } }
        h.vy -= 3 * dt;
        h.y += h.vy * dt;
        if (h.y < HR) { h.y = HR; h.vy = 0; }
        h.cd = Math.max(0, h.cd - dt);
      }
      ball.vy -= 1.5 * dt;
      ball.vx *= Math.pow(0.85, dt);
      const prevY = ball.y;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.y < BR) { ball.y = BR; ball.vy = Math.abs(ball.vy) * 0.75; ball.vx *= 0.9; }
      if (ball.y > 1 - BR) { ball.y = 1 - BR; ball.vy = -Math.abs(ball.vy) * 0.6; }
      if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx) * 0.8; }
      if (ball.x > CW - BR) { ball.x = CW - BR; ball.vx = -Math.abs(ball.vx) * 0.8; }
      // Aros: los extremos del aro rebotan; si la bola baja por dentro, canasta.
      for (const [side, rx0] of [['L', 0.03], ['R', CW - 0.03 - RIM_W]]) {
        for (const ex of [rx0, rx0 + RIM_W]) {
          const dx = ball.x - ex, dy = ball.y - RIM_Y, d = Math.hypot(dx, dy);
          if (d < BR + 0.01 && d > 0) {
            ball.x = ex + (dx / d) * (BR + 0.01); ball.y = RIM_Y + (dy / d) * (BR + 0.01);
            const vn = ball.vx * (dx / d) + ball.vy * (dy / d);
            if (vn < 0) { ball.vx -= 1.7 * vn * (dx / d); ball.vy -= 1.7 * vn * (dy / d); }
          }
        }
        if (prevY >= RIM_Y && ball.y < RIM_Y && ball.vy < 0 && ball.x > rx0 + 0.015 && ball.x < rx0 + RIM_W - 0.015) {
          const team = side === 'L' ? 'B' : 'A';
          score[team]++;
          const scorer = heads.find((h) => h.id === touch.last);
          if (scorer && scorer.team === team) baskets[scorer.id] = (baskets[scorer.id] || 0) + 1;
          H.sfx.fanfare();
          H.banner(`🏀 ¡CANASTA de ${esc(team === 'A' ? nameA : nameB)}!`, 1600);
          heads.filter((h) => h.team === team).forEach((h) => H.buzz(h.id, [80, 40, 80]));
          pause = 1.6;
          resetBall(team === 'A' ? 'B' : 'A');
          H.pubUp({ a: score.A, b: score.B });
          return;
        }
      }
      // Cruzar el centro reinicia los toques.
      const side = Math.sign(ball.x - CW / 2);
      if (side !== lastSide && side !== 0) { lastSide = side; touch = { team: null, n: 0, last: touch.last }; }
      for (const h of heads) {
        const dx = ball.x - h.x, dy = ball.y - h.y, d = Math.hypot(dx, dy);
        if (d >= HR + BR || d === 0) continue;
        const nx = dx / d, ny = dy / d;
        ball.x = h.x + nx * (HR + BR);
        ball.y = h.y + ny * (HR + BR);
        const rvx = ball.vx - h.vx, rvy = ball.vy - h.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) { ball.vx -= 1.9 * vn * nx; ball.vy -= 1.9 * vn * ny; }
        ball.vx += h.vx * 0.6;
        ball.vy = Math.max(ball.vy, 0.6 + Math.max(0, h.vy) * 0.6);
        if (h.cd <= 0) {
          h.cd = 0.3;
          H.sfx.hit();
          if (touch.team === h.team) touch.n++; else touch = { team: h.team, n: 1 };
          touch.last = h.id;
          if (touch.n > 3) {
            const other = h.team === 'A' ? 'B' : 'A';
            H.sfx.bad();
            H.banner(`✋ ¡4 toques! Balón para ${esc(other === 'A' ? nameA : nameB)}`, 1500, 'small');
            pause = 1.2;
            resetBall(other);
            return;
          }
        }
      }
      if (t >= LIMIT) running = false;
    };

    H.loop((dt) => {
      if (running) update(dt);
      const W = c.W, Hh = c.H;
      const S = Math.min(W / CW, (Hh - 70) / 1);
      const ox = (W - CW * S) / 2, oy = Hh - 10;
      const X = (x) => ox + x * S, Y = (y) => oy - y * S;
      ctx.fillStyle = '#1b1430';
      ctx.fillRect(0, 0, W, Hh);
      ctx.fillStyle = '#c98a4b';
      ctx.fillRect(ox, Y(0), CW * S, 10);
      ctx.strokeStyle = 'rgba(255,255,255,.15)';
      ctx.setLineDash([10, 10]);
      ctx.beginPath(); ctx.moveTo(X(CW / 2), Y(0)); ctx.lineTo(X(CW / 2), Y(1)); ctx.stroke();
      ctx.setLineDash([]);
      for (const rx0 of [0.03, CW - 0.03 - RIM_W]) {
        const bx = rx0 < 1 ? X(0.02) : X(CW - 0.02);
        ctx.fillStyle = '#eee';
        ctx.fillRect(bx - 4, Y(RIM_Y + 0.25), 8, 0.3 * S);
        ctx.strokeStyle = '#ff7a2e';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(X(rx0), Y(RIM_Y)); ctx.lineTo(X(rx0 + RIM_W), Y(RIM_Y)); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.6)';
        ctx.lineWidth = 2;
        for (let k = 0; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(X(rx0 + (RIM_W * k) / 4), Y(RIM_Y)); ctx.lineTo(X(rx0 + RIM_W / 2 + (RIM_W * (k - 2)) / 8), Y(RIM_Y - 0.1)); ctx.stroke(); }
      }
      for (const h of heads) {
        ctx.fillStyle = TC[h.team];
        ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.ellipse(X(h.x), Y(0) + 4, HR * S, 6, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        drawAvatar(ctx, h.p, X(h.x), Y(h.y), HR * S, { glow: 10 });
      }
      ctx.font = `${Math.round(BR * 2.3 * S)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏀', X(ball.x), Y(ball.y));
      ctx.font = '400 30px Bungee, sans-serif';
      ctx.fillStyle = TC.A;
      ctx.fillText(`${nameA} ${score.A}`, W * 0.28, 78);
      ctx.fillStyle = TC.B;
      ctx.fillText(`${score.B} ${nameB}`, W * 0.72, 78);
      ctx.fillStyle = '#fff';
      ctx.font = '700 24px Rubik, sans-serif';
      ctx.fillText(`⏱ ${Math.max(0, Math.ceil(LIMIT - t))}`, W / 2, 78);
      if (touch.team) {
        ctx.fillStyle = TC[touch.team];
        ctx.fillText(`✋ ${touch.n}/3`, W / 2, 108);
      }
    });

    H.pub({ a: 0, b: 0, nameA, nameB });
    await H.wait(1200);
    await H.countdown();
    running = true;
    await H.waitUntil((LIMIT + 5) * 1000, (done) => { H.every(200, () => { if (!running) done(); }); });
    const win = score.A > score.B ? 'A' : score.B > score.A ? 'B' : null;
    H.banner(win ? `🏆 ${esc(win === 'A' ? nameA : nameB)} ${score.A}-${score.B}` : `Empate ${score.A}-${score.B}`, 2200);
    H.say(win ? `Gana ${win === 'A' ? nameA : nameB}.` : 'Empate. Qué aburrido.');
    await H.wait(2400);
    const pts = {};
    for (const h of heads) pts[h.id] = (win ? (h.team === win ? 100 : 30) : 60) + (baskets[h.id] || 0) * 10;
    const mvp = Object.entries(baskets).sort((a, b) => b[1] - a[1])[0];
    H.end(pts, `${win ? `Gana ${esc(win === 'A' ? nameA : nameB)}` : 'Empate'} · +10 por canasta${mvp ? ` · Máximo anotador: ${esc(H.player(mvp[0]).name)} (${mvp[1]})` : ''}`);
  },

  ctrl(C) {
    C.html(`
      <div class="runc">
        <h3 id="ct">…</h3>
        <button class="act alt" id="cj">🦘 SALTAR</button>
        <p class="small" id="ch">o agita el móvil hacia arriba</p>
        <div class="feet"><button id="cl">◀️</button><button id="cr">▶️</button></div>
      </div>`);
    let dir = 0;
    let lastJump = 0;
    const set = (d) => { dir = d; C.input({ d }); };
    for (const [id, d] of [['#cl', -1], ['#cr', 1]]) {
      const b = C.$(id);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); set(d); b.classList.add('on'); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (dir === d) set(0); b.classList.remove('on'); });
    }
    const jump = () => { if (performance.now() - lastJump < 250) return; lastJump = performance.now(); C.send('jump'); C.vibrate(20); };
    C.tap(C.$('#cj'), jump);
    C.motion((m) => { if (m.mag > 12) jump(); });
    if (!C.sensor.motionSeen) C.$('#ch').textContent = '';
    C.onPriv((s) => { if (s.team) { C.$('#ct').textContent = `Equipo ${s.name}`; C.$('#ct').style.color = s.team === 'A' ? '#ff3b6b' : '#3db8ff'; } });
  },
};
