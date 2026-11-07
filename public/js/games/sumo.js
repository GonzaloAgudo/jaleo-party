import { drawAvatar, rankPoints, clamp, esc, rand } from '../util.js';

export default {
  id: 'sumo',
  name: 'Sumo sobre Hielo',
  emoji: '🧊',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Una pista de hielo que encoge, agua helada alrededor y cero equilibrio. Inclina el móvil para patinar y embiste para mandar a tus amigos al agua. El último en pie gana.',
  say: 'Inclinad el móvil para patinar. El último que quede en la pista gana.',
  how: ['📱 Sujeta el móvil plano e <b>inclínalo</b> para moverte', '💥 <b>EMBESTIDA</b>: acelerón brutal (cada 3 s)', '🧊 La pista encoge. Tirar a alguien da puntos extra'],

  async host(H) {
    const cv = H.canvas();
    const { ctx } = cv;
    const n = H.players.length;
    const BR = 0.075;
    const ps = H.players.map((p, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { p, x: Math.cos(a) * 0.55, y: Math.sin(a) * 0.55, vx: 0, vy: 0, alive: true, fall: 0, dashT: 0, lastHit: null, hitAt: 0, trail: [] };
    });
    const cracks = Array.from({ length: 14 }, () => ({ a: rand(0, 6.3), l: rand(0.2, 0.7), b: rand(-0.4, 0.4) }));
    const out = [];
    const kills = {};
    let R = 1;
    let t = 0;
    let running = false;
    let finishing = false;
    const LIMIT = 70;

    H.on((pid, type) => {
      if (type !== 'dash' || !running) return;
      const s = ps.find((q) => q.p.id === pid);
      if (!s || !s.alive) return;
      const inp = H.input(pid);
      let dx = inp.x || 0, dy = inp.y || 0;
      if (Math.hypot(dx, dy) < 0.15) { dx = s.vx; dy = s.vy; }
      const m = Math.hypot(dx, dy) || 1;
      s.vx += (dx / m) * 1.5;
      s.vy += (dy / m) * 1.5;
      s.dashT = 0.35;
      H.sfx.whoosh();
    });

    const eliminate = (s) => {
      s.alive = false;
      s.fall = 1;
      out.push(s.p.id);
      H.sfx.splash();
      H.priv(s.p.id, { dead: true });
      H.buzz(s.p.id, [300, 100, 300]);
      const killer = s.lastHit && performance.now() - s.hitAt < 3500 ? ps.find((q) => q.p.id === s.lastHit) : null;
      if (killer && killer.p.id !== s.p.id) {
        kills[killer.p.id] = (kills[killer.p.id] || 0) + 1;
        H.banner(`${esc(killer.p.name)} ha tirado a ${esc(s.p.name)} 💦`, 1600, 'small');
      } else {
        H.banner(`${esc(s.p.name)} se ha caído solito 🤦`, 1600, 'small');
      }
    };

    const update = (dt) => {
      t += dt;
      R = Math.max(0.36, 1 - 0.64 * clamp((t - 6) / 45, 0, 1));
      for (const s of ps) {
        if (!s.alive) { s.fall = Math.max(0, s.fall - dt * 1.4); continue; }
        const inp = H.input(s.p.id);
        s.vx += clamp(inp.x || 0) * 2.8 * dt;
        s.vy += clamp(inp.y || 0) * 2.8 * dt;
        const f = Math.pow(0.5, dt);
        s.vx *= f;
        s.vy *= f;
        const sp = Math.hypot(s.vx, s.vy);
        const cap = s.dashT > 0 ? 3 : 1.4;
        if (sp > cap) { s.vx *= cap / sp; s.vy *= cap / sp; }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.dashT -= dt;
        s.trail.push([s.x, s.y]);
        if (s.trail.length > 10) s.trail.shift();
      }
      for (let i = 0; i < ps.length; i++) {
        for (let j = i + 1; j < ps.length; j++) {
          const a = ps[i], b = ps[j];
          if (!a.alive || !b.alive) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d >= BR * 2 || d === 0) continue;
          const nx = dx / d, ny = dy / d;
          const ov = BR * 2 - d;
          a.x -= nx * ov / 2; a.y -= ny * ov / 2;
          b.x += nx * ov / 2; b.y += ny * ov / 2;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) {
            const jimp = (-(1 + 1.25) * vn) / 2;
            a.vx -= jimp * nx; a.vy -= jimp * ny;
            b.vx += jimp * nx; b.vy += jimp * ny;
            if (a.dashT > 0) { b.vx += nx * 0.9; b.vy += ny * 0.9; }
            if (b.dashT > 0) { a.vx -= nx * 0.9; a.vy -= ny * 0.9; }
            a.lastHit = b.p.id; b.lastHit = a.p.id;
            a.hitAt = b.hitAt = performance.now();
            if (-vn > 0.4) {
              H.sfx.hit();
              H.buzz(a.p.id, 60);
              H.buzz(b.p.id, 60);
            }
          }
        }
      }
      if (running) for (const s of ps) if (s.alive && Math.hypot(s.x, s.y) > R + BR * 0.2) eliminate(s);
      const alive = ps.filter((s) => s.alive);
      if (running && !finishing && ((n > 1 && alive.length <= 1) || alive.length === 0 || t > LIMIT)) {
        finishing = true;
        running = false;
        if (alive.length === 1) { H.banner(`🏆 ${esc(alive[0].p.name)} reina del hielo`, 2400); H.say(`${alive[0].p.name} es el último en pie.`); }
        else if (t > LIMIT) H.banner('⏱ ¡Tiempo!', 2000);
        H.after(2600, () => {
          const groups = [alive.map((s) => s.p.id), ...out.slice().reverse().map((id) => [id])].filter((g) => g.length);
          const pts = rankPoints(groups);
          for (const [id, k] of Object.entries(kills)) pts[id] = (pts[id] || 0) + k * 20;
          H.end(pts, Object.keys(kills).length ? '+20 por cada amigo tirado al agua' : '');
        });
      }
    };

    const draw = (time) => {
      const W = cv.W, Hh = cv.H;
      const cx = W / 2, cy = Hh / 2 + 20;
      const sc = Math.min(W, Hh) * 0.4;
      const g = ctx.createLinearGradient(0, 0, 0, Hh);
      g.addColorStop(0, '#04162e');
      g.addColorStop(1, '#0a3a5c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, Hh);
      ctx.strokeStyle = 'rgba(120,200,255,.12)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 14; k++) {
        ctx.beginPath();
        const yy = (k / 14) * Hh;
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, yy + Math.sin(x / 60 + time * 1.5 + k) * 6);
        ctx.stroke();
      }
      const rr = R * sc;
      ctx.save();
      ctx.shadowColor = '#7fd8ff';
      ctx.shadowBlur = 40;
      const ig = ctx.createRadialGradient(cx - rr * 0.3, cy - rr * 0.3, rr * 0.1, cx, cy, rr);
      ig.addColorStop(0, '#f2fbff');
      ig.addColorStop(1, '#8fcbef');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = R < 0.7 ? `rgba(255,60,90,${0.5 + 0.5 * Math.sin(time * 8)})` : 'rgba(255,255,255,.7)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(70,130,170,.35)';
      ctx.lineWidth = 1.5;
      for (const c of cracks) {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(c.a) * rr * 0.15, cy + Math.sin(c.a) * rr * 0.15);
        ctx.lineTo(cx + Math.cos(c.a + c.b) * rr * c.l, cy + Math.sin(c.a + c.b) * rr * c.l);
        ctx.lineTo(cx + Math.cos(c.a) * rr * 0.98, cy + Math.sin(c.a) * rr * 0.98);
        ctx.stroke();
      }
      for (const s of ps) {
        if (!s.alive && s.fall <= 0) continue;
        const x = cx + s.x * sc, y = cy + s.y * sc;
        if (s.alive && s.dashT > 0) {
          ctx.strokeStyle = s.p.color;
          ctx.globalAlpha = 0.5;
          ctx.lineWidth = BR * sc;
          ctx.lineCap = 'round';
          ctx.beginPath();
          s.trail.forEach(([tx, ty], k) => (k ? ctx.lineTo(cx + tx * sc, cy + ty * sc) : ctx.moveTo(cx + tx * sc, cy + ty * sc)));
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        const rad = BR * sc * (s.alive ? 1 : 0.4 + s.fall * 0.6);
        drawAvatar(ctx, s.p, x, y, rad, { name: s.alive, alpha: s.alive ? 1 : s.fall });
      }
      const alive = ps.filter((s) => s.alive).length;
      ctx.font = '700 28px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText(`⏱ ${Math.max(0, Math.ceil(LIMIT - t))}   ·   🧍 ${alive} en pie`, W / 2, 46);
    };

    H.loop((dt, time) => {
      if (running) update(dt);
      draw(time);
    });
    H.say('Preparados en el hielo.');
    await H.wait(800);
    await H.countdown();
    running = true;
  },

  ctrl(C) {
    C.html(`
      <div class="pad" id="pad"><div class="ring"></div><div class="dot" id="dot" style="background:${C.me.color}"></div></div>
      <button class="act" id="dash">💥 EMBESTIDA</button>
      <button class="lnk" id="cal">🎯 Recalibrar (pon el móvil como lo vas a sujetar)</button>
      <div class="overlay hidden" id="dead"><div>💀</div><b>Al agua.</b><span>Ahora a mirar cómo sufren los demás.</span></div>`);
    const dot = C.$('#dot');
    let touching = false;
    let dead = false;
    const show = ({ x, y }) => { dot.style.transform = `translate(${x * 80}px, ${y * 80}px)`; };
    const tilt = C.tilt(({ x, y }) => {
      if (touching || dead) return;
      C.input({ x, y });
      show({ x, y });
    });
    C.stick(C.$('#pad'), (v) => {
      touching = v.touch;
      if (dead) return;
      C.input({ x: v.x, y: v.y });
      show(v);
    });
    C.$('#cal').onclick = () => { tilt.calibrate(); C.vibrate(40); };
    let ready = 0;
    const btn = C.$('#dash');
    C.tap(btn, () => {
      if (dead || Date.now() < ready) return;
      ready = Date.now() + 3000;
      C.send('dash');
      C.vibrate(80);
      btn.classList.add('cool');
      C.after(3000, () => btn.classList.remove('cool'));
    });
    C.onPriv((p) => {
      if (p.dead && !dead) {
        dead = true;
        C.$('#dead').classList.remove('hidden');
      }
    });
  },
};
