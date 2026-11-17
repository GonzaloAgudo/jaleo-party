import { drawAvatar, rankPoints, clamp, esc, rand, pick } from '../util.js';

const LIVES = 3;
const LIMIT = 80;
const POWERS = {
  giant: { e: '🍄', n: 'GIGANTE', t: 6 },
  turbo: { e: '⚡', n: 'TURBO', t: 5 },
  anchor: { e: '⚓', n: 'ANCLA', t: 5 },
};

export default {
  id: 'sumo',
  name: 'Sumo sobre Hielo',
  emoji: '🧊',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Una pista de hielo que encoge, agua helada alrededor y cero equilibrio. Inclina el móvil para patinar y embiste para mandar a tus amigos al agua. Tienes 3 vidas y por el hielo aparecen setas gigantes, rayos y anclas. Gana quien más aguante.',
  say: 'Inclinad el móvil para patinar. Tres vidas cada uno. Coged los potenciadores y echad a los demás al agua.',
  how: ['📱 Sujeta el móvil plano e <b>inclínalo</b> para moverte · 💥 <b>EMBESTIDA</b> cada 2,5 s', '❤️ Tienes <b>3 vidas</b>: al caer vuelves al centro unos segundos protegido', '🍄 Gigante · ⚡ Turbo · ⚓ Ancla (no te mueven) · tirar a alguien da puntos'],

  async host(H) {
    const cv = H.canvas();
    const { ctx } = cv;
    const n = H.players.length;
    const BR = 0.075;
    const ps = H.players.map((p, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { p, x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5, vx: 0, vy: 0, lives: LIVES, state: 'on', t: 0, fall: 0, dashT: 0, lastHit: null, hitAt: 0, trail: [], pw: null, pwT: 0, inv: 0 };
    });
    const out = [];
    const kills = {};
    let powers = [];
    let powerT = 6;
    let R = 1;
    let t = 0;
    let running = false;
    let finishing = false;

    const radius = (s) => BR * (s.pw === 'giant' && s.pwT > 0 ? 1.6 : 1);
    const mass = (s) => (s.pw === 'giant' && s.pwT > 0 ? 2.5 : s.pw === 'anchor' && s.pwT > 0 ? 6 : 1);
    const sendState = (s) => H.priv(s.p.id, { lives: s.lives, state: s.state, pw: s.pwT > 0 ? s.pw : null });

    H.on((pid, type) => {
      if (type !== 'dash' || !running) return;
      const s = ps.find((q) => q.p.id === pid);
      if (!s || s.state !== 'on') return;
      const inp = H.input(pid);
      let dx = inp.x || 0, dy = inp.y || 0;
      if (Math.hypot(dx, dy) < 0.15) { dx = s.vx; dy = s.vy; }
      const m = Math.hypot(dx, dy) || 1;
      s.vx += (dx / m) * 1.5;
      s.vy += (dy / m) * 1.5;
      s.dashT = 0.35;
      H.sfx.whoosh();
    });

    const fallOff = (s) => {
      s.state = 'fall';
      s.fall = 1;
      s.lives--;
      s.pw = null;
      s.pwT = 0;
      H.sfx.splash();
      H.buzz(s.p.id, [300, 100, 300]);
      const killer = s.lastHit && performance.now() - s.hitAt < 3500 ? ps.find((q) => q.p.id === s.lastHit) : null;
      if (killer && killer.p.id !== s.p.id) {
        kills[killer.p.id] = (kills[killer.p.id] || 0) + 1;
        H.banner(`${esc(killer.p.name)} ha tirado a ${esc(s.p.name)} 💦`, 1500, 'small');
      } else H.banner(`${esc(s.p.name)} se ha caído solito 🤦`, 1500, 'small');
      s.lastHit = null;
      if (s.lives <= 0) { s.state = 'out'; out.push(s.p.id); }
      else s.t = 2.2;
      sendState(s);
    };
    const respawn = (s) => {
      const a = rand(0, Math.PI * 2);
      s.x = Math.cos(a) * 0.15;
      s.y = Math.sin(a) * 0.15;
      s.vx = s.vy = 0;
      s.state = 'on';
      s.inv = 2;
      sendState(s);
    };

    const update = (dt) => {
      t += dt;
      R = Math.max(0.5, 1 - 0.5 * clamp((t - 10) / 60, 0, 1));
      powerT -= dt;
      if (powerT <= 0 && powers.length < 2) {
        const a = rand(0, Math.PI * 2), d = rand(0, R * 0.6);
        powers.push({ k: pick(Object.keys(POWERS)), x: Math.cos(a) * d, y: Math.sin(a) * d, life: 9 });
        powerT = rand(5, 8);
      }
      powers.forEach((w) => { w.life -= dt; });
      powers = powers.filter((w) => w.life > 0);
      for (const s of ps) {
        if (s.state === 'fall') {
          s.fall = Math.max(0, s.fall - dt * 1.4);
          s.t -= dt;
          if (s.t <= 0 && s.lives > 0) respawn(s);
          continue;
        }
        if (s.state !== 'on') continue;
        s.inv = Math.max(0, s.inv - dt);
        if (s.pwT > 0 && (s.pwT -= dt) <= 0) { s.pw = null; sendState(s); }
        const inp = H.input(s.p.id);
        const acc = s.pw === 'turbo' && s.pwT > 0 ? 4.6 : 2.6;
        s.vx += clamp(inp.x || 0) * acc * dt;
        s.vy += clamp(inp.y || 0) * acc * dt;
        const f = Math.pow(0.35, dt);
        s.vx *= f;
        s.vy *= f;
        const sp = Math.hypot(s.vx, s.vy);
        const cap = s.dashT > 0 ? 3 : s.pw === 'turbo' && s.pwT > 0 ? 2 : 1.3;
        if (sp > cap) { s.vx *= cap / sp; s.vy *= cap / sp; }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.dashT -= dt;
        s.trail.push([s.x, s.y]);
        if (s.trail.length > 10) s.trail.shift();
        for (const w of powers) {
          if (Math.hypot(w.x - s.x, w.y - s.y) < radius(s) + 0.05) {
            w.life = 0;
            s.pw = w.k;
            s.pwT = POWERS[w.k].t;
            H.sfx.coin();
            H.banner(`${POWERS[w.k].e} ${esc(s.p.name)}: ${POWERS[w.k].n}`, 1200, 'small');
            sendState(s);
          }
        }
      }
      const live = ps.filter((s) => s.state === 'on' && s.inv <= 0);
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          const a = live[i], b = live[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const rr = radius(a) + radius(b);
          if (d >= rr || d === 0) continue;
          const nx = dx / d, ny = dy / d;
          const ma = mass(a), mb = mass(b);
          const ov = rr - d;
          a.x -= (nx * ov * mb) / (ma + mb); a.y -= (ny * ov * mb) / (ma + mb);
          b.x += (nx * ov * ma) / (ma + mb); b.y += (ny * ov * ma) / (ma + mb);
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) {
            const jimp = (-(1 + 1.2) * vn) / (1 / ma + 1 / mb);
            a.vx -= (jimp / ma) * nx; a.vy -= (jimp / ma) * ny;
            b.vx += (jimp / mb) * nx; b.vy += (jimp / mb) * ny;
            if (a.dashT > 0) { b.vx += (nx * 0.8) / mb; b.vy += (ny * 0.8) / mb; }
            if (b.dashT > 0) { a.vx -= (nx * 0.8) / ma; a.vy -= (ny * 0.8) / ma; }
            a.lastHit = b.p.id; b.lastHit = a.p.id;
            a.hitAt = b.hitAt = performance.now();
            if (-vn > 0.4) { H.sfx.hit(); H.buzz(a.p.id, 60); H.buzz(b.p.id, 60); }
          }
        }
      }
      if (running) for (const s of ps) if (s.state === 'on' && Math.hypot(s.x, s.y) > R + radius(s) * 0.2) fallOff(s);
      const alive = ps.filter((s) => s.state !== 'out');
      if (running && !finishing && ((n > 1 && alive.length <= 1) || alive.length === 0 || t > LIMIT)) {
        finishing = true;
        running = false;
        if (alive.length === 1) { H.banner(`🏆 ${esc(alive[0].p.name)} reina del hielo`, 2400); H.say(`${alive[0].p.name} es el último en pie.`); }
        else H.banner('⏱ ¡Tiempo!', 2000);
        H.after(2600, () => {
          // Primero quien sigue vivo (más vidas, luego más derribos); después los eliminados, el último en caer primero.
          const live2 = alive.slice().sort((a, b) => b.lives - a.lives || (kills[b.p.id] || 0) - (kills[a.p.id] || 0));
          const groups = [...live2.map((s) => [s.p.id]), ...out.slice().reverse().map((id) => [id])];
          const pts = rankPoints(groups);
          for (const [id, k] of Object.entries(kills)) pts[id] = (pts[id] || 0) + k * 15;
          H.end(pts, Object.keys(kills).length ? '+15 por cada amigo tirado al agua' : '');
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
      ctx.strokeStyle = R < 0.75 ? `rgba(255,60,90,${0.5 + 0.5 * Math.sin(time * 8)})` : 'rgba(255,255,255,.7)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const w of powers) {
        ctx.font = `${Math.round(sc * 0.1 * (1 + Math.sin(time * 6) * 0.08))}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
        ctx.globalAlpha = w.life < 2 ? 0.5 + 0.5 * Math.sin(time * 20) : 1;
        ctx.fillText(POWERS[w.k].e, cx + w.x * sc, cy + w.y * sc);
        ctx.globalAlpha = 1;
      }
      for (const s of ps) {
        if (s.state === 'out' && s.fall <= 0) continue;
        if (s.state === 'fall' && s.fall <= 0) continue;
        const x = cx + s.x * sc, y = cy + s.y * sc;
        if (s.state === 'on' && s.dashT > 0) {
          ctx.strokeStyle = s.p.color;
          ctx.globalAlpha = 0.5;
          ctx.lineWidth = radius(s) * sc;
          ctx.lineCap = 'round';
          ctx.beginPath();
          s.trail.forEach(([tx, ty], k) => (k ? ctx.lineTo(cx + tx * sc, cy + ty * sc) : ctx.moveTo(cx + tx * sc, cy + ty * sc)));
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        const on = s.state === 'on';
        const rad = radius(s) * sc * (on ? 1 : 0.4 + s.fall * 0.6);
        const blink = on && s.inv > 0 && Math.floor(time * 10) % 2;
        drawAvatar(ctx, s.p, x, y, rad, { name: on, alpha: on ? (blink ? 0.35 : 1) : s.fall });
        if (on && s.pwT > 0) {
          ctx.font = `${Math.round(rad * 0.8)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
          ctx.fillText(POWERS[s.pw].e, x + rad * 0.9, y - rad * 0.9);
        }
        if (on) {
          ctx.font = `${Math.max(12, Math.round(rad * 0.45))}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
          ctx.fillText('❤️'.repeat(s.lives), x, y - rad - 12);
        }
      }
      ctx.font = '700 28px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(`⏱ ${Math.max(0, Math.ceil(LIMIT - t))}   ·   🧍 ${ps.filter((s) => s.state !== 'out').length} en pie`, W / 2, 46);
    };

    H.loop((dt, time) => {
      if (running) update(dt);
      draw(time);
    });
    H.privMany(Object.fromEntries(ps.map((s) => [s.p.id, { lives: LIVES, state: 'on' }])));
    H.say('Preparados en el hielo.');
    await H.wait(800);
    await H.countdown();
    running = true;
  },

  ctrl(C) {
    C.html(`
      <div class="sumohud" id="shud">❤️❤️❤️</div>
      <div class="pad" id="pad"><div class="ring"></div><div class="dot" id="dot" style="background:${C.me.color}"></div></div>
      <button class="act" id="dash">💥 EMBESTIDA</button>
      <button class="lnk" id="cal">🎯 Recalibrar (pon el móvil como lo vas a sujetar)</button>
      <div class="overlay hidden" id="dead"><div id="dicon">💀</div><b id="dtitle">Al agua.</b><span id="dsub"></span></div>`);
    const dot = C.$('#dot');
    let touching = false;
    let state = 'on';
    const show = ({ x, y }) => { dot.style.transform = `translate(${x * 80}px, ${y * 80}px)`; };
    const tilt = C.tilt(({ x, y }) => {
      if (touching || state !== 'on') return;
      C.input({ x, y });
      show({ x, y });
    });
    C.stick(C.$('#pad'), (v) => {
      touching = v.touch;
      if (state !== 'on') return;
      C.input({ x: v.x, y: v.y });
      show(v);
    });
    C.$('#cal').onclick = () => { tilt.calibrate(); C.vibrate(40); };
    let ready = 0;
    const btn = C.$('#dash');
    C.tap(btn, () => {
      if (state !== 'on' || Date.now() < ready) return;
      ready = Date.now() + 2500;
      C.send('dash');
      C.vibrate(80);
      btn.classList.add('cool');
      C.after(2500, () => btn.classList.remove('cool'));
    });
    C.onPriv((p) => {
      if (p.lives === undefined) return;
      state = p.state;
      C.$('#shud').textContent = `${'❤️'.repeat(Math.max(0, p.lives))}${'🖤'.repeat(Math.max(0, LIVES - p.lives))}${p.pw ? ` · ${POWERS[p.pw].e} ${POWERS[p.pw].n}` : ''}`;
      const ov = C.$('#dead');
      ov.classList.toggle('hidden', state === 'on');
      if (state === 'fall') { C.$('#dicon').textContent = '💦'; C.$('#dtitle').textContent = '¡Al agua!'; C.$('#dsub').textContent = `Te quedan ${p.lives} vida${p.lives === 1 ? '' : 's'}. Vuelves en nada…`; }
      if (state === 'out') { C.$('#dicon').textContent = '💀'; C.$('#dtitle').textContent = 'Eliminado.'; C.$('#dsub').textContent = 'Ahora a mirar cómo sufren los demás.'; }
    });
  },
};
