import { drawAvatar, rankScores, esc, pick, rand, clamp, lerp } from '../util.js';

const LABELS = ['tu ex', 'Hacienda', 'el casero', 'tu jefe', 'el cuñado', 'el del gym', 'tu suegra', 'el de Movistar', 'un influencer', 'el revisor', 'un ultra', 'tu yo de mañana', 'el del pádel', 'un tarotista', 'tu exjefe', 'el del 4ºB'];
const LIMIT = 75;

export default {
  id: 'zombis',
  name: 'Apocalipsis en el Bar',
  emoji: '🧟',
  tag: 'coop',
  min: 1,
  sensors: true,
  desc: 'Una horda de zombis (y gente peor: tu ex, Hacienda, tu cuñado…) quiere entrar en el bar. Usad el móvil como una pistola: apuntad a la tele, disparad tocando la pantalla y agitad para recargar. Juntos o muertos.',
  say: 'Apuntad con el móvil a la tele y tocad para disparar. Agitad para recargar. Que no entren en el bar.',
  how: ['🎯 Sujeta el móvil como un mando, <b>apuntando a la tele</b>', '👆 <b>Toca la pantalla</b> para disparar (8 balas)', '🫨 <b>Agita</b> para recargar · 🎯 «Calibrar» si la mira se va'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const n = H.players.length;
    const kills = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const aims = Object.fromEntries(H.players.map((p) => [p.id, { x: 0, y: 0, flash: 0 }]));
    let zs = [];
    let fx = [];
    let hp = 12;
    const MAXHP = 12;
    let t = 0;
    let spawnT = 1;
    let running = false;
    let finishing = false;
    let shake = 0;
    const base = () => ({ x: c.W / 2, y: c.H - 70 });
    const toScreen = (x, y) => ({ x: c.W / 2 + clamp(x, -1.1, 1.1) * c.W * 0.5, y: c.H / 2 + clamp(y, -1.1, 1.1) * c.H * 0.5 });

    const spawn = () => {
      const roll = Math.random();
      const type = t > 15 && roll < 0.12 ? 'tank' : roll < 0.35 ? 'runner' : 'normal';
      const side = Math.random();
      let x, y;
      if (side < 0.5) { x = rand(40, c.W - 40); y = -40; } else { x = side < 0.75 ? -40 : c.W + 40; y = rand(40, c.H * 0.55); }
      const S = c.H;
      const def = { normal: { hp: 1, r: 0.05 * S, sp: 0.075 * S }, runner: { hp: 1, r: 0.04 * S, sp: 0.15 * S }, tank: { hp: 4, r: 0.08 * S, sp: 0.045 * S } }[type];
      zs.push({ x, y, type, hp: def.hp, max: def.hp, r: def.r, sp: def.sp * rand(0.85, 1.15), wob: rand(0, 6), label: Math.random() < 0.5 ? pick(LABELS) : '', hit: 0 });
    };

    H.on((pid, type, d) => {
      if (type !== 'shot' || !running) return;
      const s = toScreen(Number(d.x) || 0, Number(d.y) || 0);
      aims[pid].flash = 0.15;
      H.sfx.bang();
      let best = null;
      let bd = 1e9;
      for (const z of zs) {
        const dd = Math.hypot(z.x - s.x, z.y - s.y);
        if (dd < z.r + 14 && dd < bd) { best = z; bd = dd; }
      }
      if (best) {
        best.hp--;
        best.hit = 0.15;
        if (best.hp <= 0) {
          kills[pid]++;
          zs = zs.filter((z) => z !== best);
          for (let k = 0; k < 14; k++) fx.push({ x: best.x, y: best.y, vx: rand(-220, 220), vy: rand(-260, 60), life: 0.7, col: '#6bd36b' });
          H.sfx.hit();
          if (best.label && Math.random() < 0.35) H.banner(`${esc(H.player(pid).name)} se ha cargado a ${esc(best.label)}`, 1200, 'small');
        }
      }
    });

    const update = (dt) => {
      t += dt;
      spawnT -= dt;
      if (spawnT <= 0) {
        spawn();
        spawnT = Math.max(0.3, 1.8 - t * 0.017) / (0.5 + 0.3 * n);
      }
      const b = base();
      for (const z of zs) {
        const dx = b.x - z.x, dy = b.y - z.y;
        const d = Math.hypot(dx, dy);
        z.wob += dt * 6;
        z.x += (dx / d) * z.sp * dt + Math.sin(z.wob) * 0.4;
        z.y += (dy / d) * z.sp * dt;
        z.hit -= dt;
        if (d < 80) {
          z.dead = true;
          hp -= z.type === 'tank' ? 3 : 1;
          shake = 0.4;
          H.sfx.hit();
          H.players.forEach((p) => H.buzz(p.id, 120));
        }
      }
      zs = zs.filter((z) => !z.dead);
      for (const [id, a] of Object.entries(aims)) {
        const inp = H.input(id);
        a.x = lerp(a.x, Number(inp.x) || 0, 0.35);
        a.y = lerp(a.y, Number(inp.y) || 0, 0.35);
        a.flash -= dt;
      }
      if (!finishing && (hp <= 0 || t >= LIMIT)) {
        finishing = true;
        running = false;
        const won = hp > 0;
        H.pub({ over: true, won });
        if (won) { H.banner('🍻 ¡El bar sigue abierto!', 2500); H.say('Habéis sobrevivido. Ronda gratis para todos.'); H.sfx.fanfare(); }
        else { H.banner('🧟 Han entrado en el bar', 2500); H.say('Os han comido. Literalmente.'); H.sfx.sad(); }
        H.after(2800, () => {
          const kp = rankScores(kills);
          const pts = {};
          for (const p of H.players) pts[p.id] = (won ? 60 : 10) + Math.round((kp[p.id] || 0) * 0.4);
          const top = Object.entries(kills).sort((a, b) => b[1] - a[1])[0];
          H.end(pts, `${won ? 'Sobrevivís: +60 a todos' : 'Derrota: +10 de consolación'} · Más bajas: ${esc(H.player(top[0]).name)} (${top[1]} 🧟)`);
        });
      }
    };

    const draw = (time) => {
      const W = c.W, Hh = c.H;
      ctx.save();
      if (shake > 0) { shake -= 1 / 60; ctx.translate(rand(-8, 8), rand(-8, 8)); }
      const g = ctx.createLinearGradient(0, 0, 0, Hh);
      g.addColorStop(0, '#0b0f1e');
      g.addColorStop(1, '#23202e');
      ctx.fillStyle = g;
      ctx.fillRect(-10, -10, W + 20, Hh + 20);
      ctx.fillStyle = '#f4f1c9';
      ctx.shadowColor = '#f4f1c9';
      ctx.shadowBlur = 40;
      ctx.beginPath();
      ctx.arc(W - 120, 90, 40, 0, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      const b = base();
      ctx.fillStyle = '#3b2a3f';
      ctx.fillRect(b.x - 110, b.y - 50, 220, 90);
      ctx.fillStyle = `rgba(255,60,140,${0.7 + 0.3 * Math.sin(time * 6)})`;
      ctx.font = '700 26px Bungee, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#ff3c8c';
      ctx.shadowBlur = 20;
      ctx.fillText('BAR JALEO', b.x, b.y - 20);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#222';
      ctx.fillRect(b.x - 100, b.y + 14, 200, 14);
      ctx.fillStyle = hp > 6 ? '#2ee59d' : hp > 3 ? '#ffb000' : '#ff3b6b';
      ctx.fillRect(b.x - 100, b.y + 14, 200 * Math.max(0, hp / MAXHP), 14);
      for (const z of zs) {
        ctx.font = `${z.r * 2}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
        ctx.globalAlpha = z.hit > 0 ? 0.5 : 1;
        ctx.fillText(z.type === 'tank' ? '🧟‍♂️' : z.type === 'runner' ? '🧟‍♀️' : '🧟', z.x, z.y);
        ctx.globalAlpha = 1;
        if (z.max > 1) {
          ctx.fillStyle = '#400';
          ctx.fillRect(z.x - z.r, z.y - z.r - 12, z.r * 2, 6);
          ctx.fillStyle = '#f33';
          ctx.fillRect(z.x - z.r, z.y - z.r - 12, (z.r * 2 * z.hp) / z.max, 6);
        }
        if (z.label) {
          ctx.font = '700 15px Rubik, sans-serif';
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 3;
          ctx.strokeText(z.label, z.x, z.y - z.r - 22);
          ctx.fillText(z.label, z.x, z.y - z.r - 22);
        }
      }
      for (const f of fx) {
        f.vy += 600 / 60;
        f.x += f.vx / 60;
        f.y += f.vy / 60;
        f.life -= 1 / 60;
        ctx.fillStyle = f.col;
        ctx.fillRect(f.x, f.y, 6, 6);
      }
      fx = fx.filter((f) => f.life > 0);
      for (const p of H.players) {
        const a = aims[p.id];
        const s = toScreen(a.x, a.y);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 22, 0, 7);
        ctx.moveTo(s.x - 32, s.y); ctx.lineTo(s.x - 12, s.y);
        ctx.moveTo(s.x + 12, s.y); ctx.lineTo(s.x + 32, s.y);
        ctx.moveTo(s.x, s.y - 32); ctx.lineTo(s.x, s.y - 12);
        ctx.moveTo(s.x, s.y + 12); ctx.lineTo(s.x, s.y + 32);
        ctx.stroke();
        ctx.shadowBlur = 0;
        if (a.flash > 0) {
          ctx.fillStyle = 'rgba(255,240,150,.9)';
          ctx.beginPath();
          ctx.arc(s.x, s.y, 16, 0, 7);
          ctx.fill();
        }
        drawAvatar(ctx, p, s.x + 28, s.y + 28, 11, { glow: 0 });
      }
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = '700 28px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⏱ ${Math.max(0, Math.ceil(LIMIT - t))}   ·   🧟 ${Object.values(kills).reduce((a, b) => a + b, 0)} abatidos`, W / 2, 46);
    };

    H.loop((dt, time) => {
      if (running) update(dt);
      else for (const [id, a] of Object.entries(aims)) { const inp = H.input(id); a.x = lerp(a.x, Number(inp.x) || 0, 0.35); a.y = lerp(a.y, Number(inp.y) || 0, 0.35); }
      draw(time);
    });
    H.pub({ over: false });
    H.banner('🎯 Apuntad al centro y pulsad CALIBRAR', 3500, 'small');
    await H.wait(4500);
    await H.countdown();
    running = true;
  },

  ctrl(C) {
    const gyro = C.sensor.orientSeen;
    C.html(`
      <div class="zctl">
        <div class="ammo" id="ammo"></div>
        <div class="ztap" id="ztap">${gyro ? 'TOCA PARA<br>DISPARAR' : 'ARRASTRA PARA APUNTAR<br>TOCA PARA DISPARAR'}</div>
        <div class="zbtns">${gyro ? '<button id="cal">🎯 Calibrar</button>' : ''}<button id="rel">🔄 Recargar</button></div>
        <p class="small">${gyro ? 'Apunta a la tele · agita para recargar' : 'Sin giroscopio: modo ratón'}</p>
      </div>`);
    const MAX = 8;
    let ammo = MAX;
    let reloading = false;
    let x = 0, y = 0;
    let a0 = null, b0 = null;
    const ammoEl = C.$('#ammo');
    const paint = () => {
      ammoEl.innerHTML = reloading ? '🔄 Recargando…' : ammo ? '🔸'.repeat(ammo) : '<b>¡SIN BALAS! Agita</b>';
    };
    paint();
    const reload = () => {
      if (reloading || ammo === MAX) return;
      reloading = true;
      paint();
      C.vibrate([30, 50, 30]);
      C.after(500, () => { ammo = MAX; reloading = false; paint(); });
    };
    const shoot = () => {
      if (reloading) return;
      if (!ammo) { C.vibrate(150); return; }
      ammo--;
      paint();
      C.send('shot', { x: +x.toFixed(3), y: +y.toFixed(3) });
      C.vibrate(25);
    };
    if (gyro) {
      C.orient((o) => {
        if (a0 === null) { a0 = o.a; b0 = o.b; }
        let da = o.a - a0;
        if (da > 180) da -= 360;
        if (da < -180) da += 360;
        x = clamp(-da / 22, -1.1, 1.1);
        y = clamp(-(o.b - b0) / 14, -1.1, 1.1);
        C.input({ x: +x.toFixed(3), y: +y.toFixed(3) });
      });
      C.tap(C.$('#ztap'), shoot);
      C.$('#cal').onclick = () => { a0 = null; C.vibrate(40); };
    } else {
      const pad = C.$('#ztap');
      let start = null;
      let last = null;
      let moved = 0;
      pad.addEventListener('pointerdown', (e) => { start = last = { x: e.clientX, y: e.clientY }; moved = 0; try { pad.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } });
      pad.addEventListener('pointermove', (e) => {
        if (!last) return;
        x = clamp(x + (e.clientX - last.x) / 140, -1.1, 1.1);
        y = clamp(y + (e.clientY - last.y) / 140, -1.1, 1.1);
        moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y);
        last = { x: e.clientX, y: e.clientY };
        C.input({ x: +x.toFixed(3), y: +y.toFixed(3) });
      });
      pad.addEventListener('pointerup', () => { if (start && moved < 12) shoot(); start = last = null; });
    }
    C.motion((m) => { if (m.mag > 14 && ammo < MAX) reload(); });
    C.$('#rel').onclick = reload;
    C.onPub((p) => {
      if (p.over) C.html(`<div class="wait"><div class="big">${p.won ? '🍻' : '🧟'}</div><h2>${p.won ? '¡Bar salvado!' : 'Os han comido'}</h2></div>`);
    });
  },
};
