import { rankPoints, esc, rand, shuffle, clamp, avatarHtml } from '../util.js';

const MIN_POUR = 1.2; // % mínimo que hay que echar en cada turno
const TURN_MS = 9000;

export default {
  id: 'gota',
  name: 'La Última Gota',
  emoji: '🥃',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Un vaso lleno hasta arriba y una botella que pasa de mano en mano. Por turnos, inclina el móvil como si fuera la botella y echa al menos un chorrito. El líquido aguanta por encima del borde un poquito… pero nadie sabe cuánto. Al que le rebose, fuera.',
  say: 'Por turnos, inclinad el móvil para echar un poco en el vaso. Al que se le derrame, eliminado.',
  how: ['🥃 Cuando te toque, <b>inclina el móvil</b> como una botella para verter', '💧 Tienes que echar <b>al menos un chorrito</b> y luego pulsar LISTO', '😬 Por encima del borde aguanta un poco… hasta que no'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    let alive = H.players.map((p) => p.id);
    const out = [];
    let level = 80;
    let overflow = 105;
    let turn = null;
    let k = 0;
    let poured = 0;
    let lastA = 0;
    let drops = [];
    let spill = 0;
    let glassN = 0;
    let doneTurn = null;

    H.on((pid, type, d) => {
      if (type === 'done' && pid === turn && d.k === k && poured >= MIN_POUR) doneTurn?.();
    });

    H.loop((dt, time) => {
      if (turn) {
        const inp = H.input(turn);
        if (inp.k === k) {
          const a = Number(inp.a) || 0;
          const d = Math.max(0, a - lastA);
          lastA = Math.max(lastA, a);
          if (d > 0) {
            poured += d;
            level += d;
            for (let i = 0; i < Math.min(6, d * 20); i++) drops.push({ x: rand(-6, 6), y: 0, v: rand(200, 320) });
          }
        }
      }
      const W = c.W, Hh = c.H;
      const g = ctx.createLinearGradient(0, 0, 0, Hh);
      g.addColorStop(0, '#2a1608');
      g.addColorStop(1, '#120904');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, Hh);
      ctx.fillStyle = '#5a3416';
      ctx.fillRect(0, Hh * 0.82, W, Hh * 0.18);
      const gw = Math.min(260, W * 0.22), gh = Math.min(380, Hh * 0.52);
      const gx = W / 2 - gw / 2, gy = Hh * 0.82 - gh;
      const lvlY = gy + gh - (gh * clamp(level, 0, 100)) / 100;
      ctx.fillStyle = 'rgba(214,140,40,.9)';
      ctx.fillRect(gx + 6, lvlY, gw - 12, gy + gh - lvlY - 6);
      if (level > 100) {
        // Menisco: el líquido abomba por encima del borde.
        const bulge = Math.min(40, (level - 100) * 6);
        ctx.beginPath();
        ctx.moveTo(gx + 2, gy);
        ctx.quadraticCurveTo(W / 2, gy - bulge * 1.8, gx + gw - 2, gy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.fillRect(gx + 10, lvlY, gw - 20, 4);
      ctx.strokeStyle = 'rgba(220,240,255,.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.lineTo(gx + gw, gy);
      ctx.stroke();
      if (spill > 0) {
        spill -= dt;
        ctx.fillStyle = 'rgba(214,140,40,.85)';
        ctx.fillRect(gx - 14, gy, 14, gh * (1.2 - spill));
        ctx.fillRect(gx + gw, gy, 14, gh * (1.2 - spill));
        ctx.beginPath();
        ctx.ellipse(W / 2, Hh * 0.84, gw * (1.6 - spill), 18, 0, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(214,140,40,.9)';
      for (const d of drops) {
        d.y += d.v * dt;
        ctx.beginPath();
        ctx.arc(W / 2 + d.x, gy - 80 + d.y, 5, 0, 7);
        ctx.fill();
      }
      drops = drops.filter((d) => gy - 80 + d.y < lvlY);
      ctx.font = '90px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (turn) {
        ctx.save();
        ctx.translate(W / 2 + 46, gy - 120);
        ctx.rotate(-2.2 + Math.sin(time * 3) * 0.05);
        ctx.fillText('🍾', 0, 0);
        ctx.restore();
      }
      ctx.font = '700 26px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(`Vaso ${glassN}`, W / 2, 40);
      const ps = H.players;
      ps.forEach((p, i) => {
        const x = (W / (ps.length + 1)) * (i + 1);
        const dead = !alive.includes(p.id);
        ctx.globalAlpha = dead ? 0.3 : 1;
        ctx.font = '700 18px Rubik, sans-serif';
        ctx.fillStyle = p.id === turn ? '#ffd500' : '#fff';
        ctx.fillText(`${p.id === turn ? '👉 ' : ''}${p.name}${dead ? ' 💀' : ''}`, x, Hh - 30);
        ctx.globalAlpha = 1;
      });
    });

    const glasses = H.players.length >= 2 ? Math.min(H.players.length - 1, 3) : 1;
    for (glassN = 1; glassN <= glasses; glassN++) {
      level = rand(80, 88);
      overflow = 100 + rand(1.5, 8);
      spill = 0;
      H.banner(`🥃 Vaso ${glassN}`, 1300);
      H.say(glassN === 1 ? 'Primer vaso. Con cuidado.' : 'Vaso nuevo. Seguimos.');
      await H.wait(1600);
      let order = shuffle(alive);
      let idx = 0;
      let spilled = null;
      while (!spilled) {
        if (idx >= order.length) { order = shuffle(alive); idx = 0; }
        turn = order[idx++];
        if (!H.online(turn) && alive.length > 1) continue;
        k++;
        poured = 0;
        lastA = 0;
        const p = H.player(turn);
        H.pub({ turn, k });
        H.buzz(turn, [100, 60, 100]);
        H.say(`${p.name}.`, { interrupt: true });
        await H.waitUntil(TURN_MS, (done) => {
          doneTurn = done;
          H.every(100, () => { if (level >= overflow) done(); });
        });
        doneTurn = null;
        if (level < overflow && poured < MIN_POUR) {
          const extra = MIN_POUR - poured;
          level += extra;
          H.banner(`${esc(p.name)} no ha echado nada: chorrito obligatorio 💧`, 1500, 'small');
          await H.wait(600);
        }
        if (level >= overflow) spilled = turn;
      }
      turn = null;
      H.pub({ turn: null, k: ++k, spilled });
      spill = 1.2;
      H.sfx.splash();
      H.buzz(spilled, [500]);
      const sp = H.player(spilled);
      H.banner(`💦 ¡A ${esc(sp.name)} se le ha derramado!`, 2200);
      H.say(`${sp.name}, lo has derramado todo. Fuera.`);
      if (H.players.length >= 2) { alive = alive.filter((id) => id !== spilled); out.push(spilled); }
      await H.wait(3200);
    }
    H.pub({ turn: null, over: true });
    const groups = [alive, ...out.slice().reverse().map((id) => [id])].filter((g) => g.length);
    H.end(rankPoints(groups));
  },

  ctrl(C) {
    C.html(`
      <div class="gota">
        <div class="big" id="gi">🥃</div>
        <h2 id="gt">Espera tu turno…</h2>
        <p id="gs"></p>
        <div class="prog hidden" id="gp"><i id="gpf"></i></div>
        <button class="act alt hidden" id="gpour">💧 MANTÉN PARA VERTER</button>
        <button class="act hidden" id="gdone" disabled>✅ LISTO</button>
      </div>`);
    const gi = C.$('#gi'), gt = C.$('#gt'), gs = C.$('#gs'), gp = C.$('#gp'), gpf = C.$('#gpf');
    const pourB = C.$('#gpour'), doneB = C.$('#gdone');
    let k = 0;
    let mine = false;
    let amount = 0;
    let holding = false;
    let tiltX = 0;
    const tilt = C.tilt(({ x }) => { tiltX = x; }, 35);
    pourB.addEventListener('pointerdown', (e) => { e.preventDefault(); holding = true; });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) pourB.addEventListener(ev, () => { holding = false; });
    C.every(50, () => {
      if (!mine) return;
      // Cuanto más inclinas, más rápido cae: por encima de 0,3 empieza a salir.
      const flow = C.sensor.orientSeen ? Math.max(0, Math.abs(tiltX) - 0.3) / 0.7 : holding ? 0.35 : 0;
      if (flow > 0) {
        amount += flow * 4.5 * 0.05;
        gi.textContent = '🍾';
        C.vibrate(15);
      } else gi.textContent = '🥃';
      gpf.style.width = `${Math.min(100, (amount / MIN_POUR) * 100)}%`;
      doneB.disabled = amount < MIN_POUR;
      C.input({ a: +amount.toFixed(3), k });
    });
    C.tap(doneB, () => { if (mine && amount >= MIN_POUR) { C.send('done', { k }); mine = false; gt.textContent = '🤞 Hecho. A ver qué pasa…'; doneB.disabled = true; } });
    C.onPub((p) => {
      if (p.k === k && !p.over) return;
      k = p.k;
      mine = p.turn === C.me.id;
      amount = 0;
      gi.textContent = '🥃';
      pourB.classList.toggle('hidden', !mine || C.sensor.orientSeen);
      doneB.classList.toggle('hidden', !mine);
      gp.classList.toggle('hidden', !mine);
      if (mine) {
        tilt.calibrate();
        gt.textContent = '¡TE TOCA!';
        gs.textContent = C.sensor.orientSeen ? 'Inclina el móvil hacia un lado para verter. Despacito…' : 'Mantén el botón para verter';
        C.vibrate([100, 60, 100]);
      } else if (p.spilled) {
        gt.textContent = p.spilled === C.me.id ? '💦 Se te ha derramado' : `💦 ¡A ${C.player(p.spilled).name} se le ha caído!`;
        gs.textContent = '';
      } else if (p.over) {
        gt.textContent = '🏁 Fin';
        gs.textContent = '';
      } else {
        gt.textContent = p.turn ? `Turno de ${C.player(p.turn).name}` : 'Espera…';
        gs.textContent = 'Que no se le caiga… o sí 😈';
      }
    });
  },
};
