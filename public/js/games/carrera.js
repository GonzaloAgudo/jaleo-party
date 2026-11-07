import { drawAvatar, rankPoints, esc } from '../util.js';

const HURDLES = [22, 42, 62, 82];
const LIMIT = 45;

export default {
  id: 'carrera',
  name: '100 Metros Vallas',
  emoji: '🏃',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Atletismo de sofá: machaca los botones alternando pies y, cuando llegue una valla, da un tirón al móvil hacia arriba para saltar. Si no saltas, te comes la valla con los dientes.',
  say: 'Alternad izquierda y derecha para correr, y sacudid el móvil hacia arriba para saltar las vallas.',
  how: ['🦶 Pulsa <b>IZQ / DER alternando</b> (repetir pie no cuenta)', '🦘 En cada valla: <b>tirón del móvil hacia arriba</b> o botón SALTAR', '🌬️ En el aire no aceleras: no saltes porque sí'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const rs = H.players.map((p) => ({ p, pos: 0, v: 0, stun: 0, air: 0, cd: 0, last: 0, knocked: {}, done: null }));
    let t = 0;
    let running = false;
    let finishing = false;
    let place = 0;
    let pubT = 0;

    H.on((pid, type) => {
      if (type !== 'jump' || !running) return;
      const r = rs.find((q) => q.p.id === pid);
      if (!r || r.done || r.air > 0 || r.stun > 0 || r.cd > 0) return;
      r.air = 0.7;
      r.cd = 1.0;
    });

    const update = (dt) => {
      t += dt;
      for (const r of rs) {
        const inp = H.input(r.p.id);
        const steps = Number(inp.s) || 0;
        const delta = Math.max(0, steps - r.last);
        r.last = Math.max(r.last, steps);
        r.cd -= dt;
        if (r.done) { r.v *= 0.95; r.pos += r.v * dt; continue; }
        if (r.stun > 0) { r.stun -= dt; r.v = 0; continue; }
        if (r.air > 0) r.air -= dt;
        else r.v += delta * 2.1;
        r.v -= r.v * 1.4 * dt;
        r.v = Math.min(r.v, 13);
        const prev = r.pos;
        r.pos += r.v * dt;
        for (const h of HURDLES) {
          if (prev < h && r.pos >= h && !r.knocked[h]) {
            if (r.air > 0) { r.knocked[h] = 'ok'; H.sfx.blip(); }
            else {
              r.knocked[h] = 'down';
              r.pos = h - 0.4;
              r.v = 0;
              r.stun = 1.2;
              H.sfx.hit();
              H.buzz(r.p.id, [200, 60, 200]);
            }
          }
        }
        if (r.pos >= 100) {
          r.done = ++place;
          r.time = t;
          H.sfx.coin();
          if (place === 1) { H.banner(`🥇 ${esc(r.p.name)}`, 1500); H.say(`${r.p.name} gana la carrera.`); }
        }
      }
      pubT -= dt;
      if (pubT <= 0) {
        pubT = 0.2;
        H.pubUp({ pos: Object.fromEntries(rs.map((r) => [r.p.id, Math.round(r.pos * 10) / 10])) });
      }
      if (!finishing && (rs.every((r) => r.done) || t > LIMIT)) {
        finishing = true;
        running = false;
        H.pubUp({ go: false });
        if (t > LIMIT) H.banner('⏱ ¡Tiempo!', 1500);
        H.after(2200, () => {
          const order = rs.slice().sort((a, b) => (a.done || 99) - (b.done || 99) || b.pos - a.pos);
          const falls = rs.reduce((m, r) => (Object.values(r.knocked).filter((k) => k === 'down').length > m[1] ? [r, Object.values(r.knocked).filter((k) => k === 'down').length] : m), [null, 0]);
          H.end(rankPoints(order.map((r) => [r.p.id])), falls[0] ? `Vallas comidas: ${esc(falls[0].p.name)} se ha tragado ${falls[1]} 🦷` : 'Nadie ha tocado una valla. Sospechoso.');
        });
      }
    };

    const draw = (time) => {
      const W = c.W, Hh = c.H;
      ctx.fillStyle = '#1e7a3a';
      ctx.fillRect(0, 0, W, Hh);
      const n = rs.length;
      const lh = Math.min(110, (Hh - 130) / n);
      const top = Math.max(90, (Hh - lh * n) / 2);
      const x0 = 150, x1 = W - 90;
      const X = (pos) => x0 + (pos / 100) * (x1 - x0);
      ctx.fillStyle = '#b8432f';
      ctx.fillRect(0, top, W, lh * n);
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo(0, top + i * lh);
        ctx.lineTo(W, top + i * lh);
        ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff';
          ctx.fillRect(X(100) + j * 10, top + (i * lh * n) / 10, 10, (lh * n) / 10);
        }
      }
      rs.forEach((r, i) => {
        const y = top + i * lh + lh / 2;
        for (const h of HURDLES) {
          const k = r.knocked[h];
          ctx.save();
          ctx.translate(X(h), y + lh * 0.3);
          if (k === 'down') ctx.rotate(1.2);
          ctx.fillStyle = '#fff';
          ctx.fillRect(-3, -lh * 0.55, 6, lh * 0.55);
          ctx.fillStyle = '#111';
          ctx.fillRect(-3, -lh * 0.55, 6, lh * 0.12);
          ctx.restore();
        }
        const jump = r.air > 0 ? Math.sin((1 - r.air / 0.7) * Math.PI) * lh * 0.55 : 0;
        const bob = r.v > 1 && r.air <= 0 ? Math.abs(Math.sin(r.pos * 2.2)) * 6 : 0;
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath();
        ctx.ellipse(X(r.pos), y + lh * 0.32, lh * 0.25, 5, 0, 0, 7);
        ctx.fill();
        drawAvatar(ctx, r.p, X(r.pos), y - jump - bob, lh * 0.3, { glow: 8 });
        if (r.stun > 0) {
          ctx.font = `${lh * 0.3}px sans-serif`;
          ctx.fillText('💫', X(r.pos) + Math.cos(time * 8) * 16, y - lh * 0.38);
        }
        ctx.fillStyle = '#fff';
        ctx.font = `700 ${Math.max(14, lh * 0.22)}px Rubik, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(r.p.name, 12, y);
        if (r.done) {
          ctx.textAlign = 'right';
          ctx.fillText(`${r.done}º · ${r.time.toFixed(2)} s`, W - 100, y);
        }
      });
      ctx.fillStyle = '#fff';
      ctx.font = '700 30px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(running ? `⏱ ${t.toFixed(1)} s` : '100 METROS VALLAS', W / 2, 50);
    };

    H.loop((dt, time) => {
      if (running) update(dt);
      draw(time);
    });
    H.pub({ go: false });
    await H.wait(800);
    await H.countdown();
    running = true;
    H.pubUp({ go: true });
  },

  ctrl(C) {
    C.html(`
      <div class="run">
        <div class="rwarn" id="warn">⚠️ ¡VALLA! ¡SALTA!</div>
        <div class="rprog"><i id="rp"></i>${HURDLES.map((h) => `<b style="left:${h}%"></b>`).join('')}</div>
        <button class="act alt" id="jump">🦘 SALTAR</button>
        <p class="small" id="jhint">o da un tirón al móvil hacia arriba</p>
        <div class="feet"><button id="fL">🦶<br>IZQ</button><button id="fR">🦶<br>DER</button></div>
      </div>`);
    let steps = 0;
    let last = '';
    let go = false;
    let lastJump = 0;
    const warn = C.$('#warn'), rp = C.$('#rp');
    if (!C.sensor.motionSeen) C.$('#jhint').textContent = '';
    const jump = () => {
      if (!go || performance.now() - lastJump < 900) return;
      lastJump = performance.now();
      C.send('jump');
      C.vibrate(40);
    };
    const step = (side, b) => {
      if (!go) return;
      if (side === last) { C.vibrate(60); b.classList.add('bad'); C.after(150, () => b.classList.remove('bad')); return; }
      last = side;
      steps++;
      C.input({ s: steps });
    };
    C.tap(C.$('#fL'), (e) => step('L', e.currentTarget));
    C.tap(C.$('#fR'), (e) => step('R', e.currentTarget));
    C.tap(C.$('#jump'), jump);
    C.motion((m) => { if (m.mag > 15) jump(); });
    C.onPub((p) => {
      go = !!p.go;
      const pos = p.pos?.[C.me.id] ?? 0;
      rp.style.width = `${Math.min(100, pos)}%`;
      const near = HURDLES.some((h) => h - pos > 0 && h - pos < 5);
      warn.classList.toggle('on', go && near);
    });
  },
};
