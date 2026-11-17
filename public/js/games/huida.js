import { drawAvatar, rankPoints, esc, rand, pick, clamp } from '../util.js';

// Mundo en «unidades de pantalla»: el alto visible mide 1. El suelo es una tira de columnas de 0,1 de ancho.
const TILE = 0.1;
const LIMIT = 75;
const PW = 0.05, PH = 0.07;

export default {
  id: 'huida',
  name: 'La Huida',
  emoji: '🏃‍♂️',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Os persigue el camarero con la cuenta. La pantalla avanza sola, cada vez más rápido: corre, salta los huecos y sube a los bloques. Si el borde de la pantalla te pilla o te caes a un agujero, estás muerto. El último en pie gana.',
  say: 'Corred con los botones y saltad agitando el móvil. Que no os pille el borde de la pantalla.',
  how: ['◀️ ▶️ Mantén pulsado para correr', '🦘 <b>Agita el móvil hacia arriba</b> para saltar (o botón SALTAR)', '💀 Si te pilla el borde izquierdo o caes a un hueco, fuera'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const n = H.players.length;
    // Terreno: alturas de suelo por columna (0 = hueco).
    const ground = [];
    const genTo = (col) => {
      while (ground.length <= col) {
        const i = ground.length;
        if (i < 22) { ground.push(0.15); continue; }
        const prev = ground[i - 1];
        const r = Math.random();
        const hard = Math.min(1, i / 300);
        if (prev > 0 && r < 0.12 + hard * 0.08) {
          const gap = Math.random() < 0.3 + hard * 0.3 ? 2 : 1;
          for (let g = 0; g < gap; g++) ground.push(0);
          ground.push(pick([0.15, 0.2]));
        } else if (r < 0.32) {
          const h = clamp((prev || 0.15) + pick([-0.1, 0.1, 0.1]), 0.1, 0.4);
          const len = 2 + Math.floor(Math.random() * 4);
          for (let g = 0; g < len; g++) ground.push(h);
        } else ground.push(prev || 0.15);
      }
    };
    const top = (x) => { const col = Math.floor(x / TILE); genTo(col + 2); return col < 0 ? 0.15 : ground[col]; };
    const ps = H.players.map((p, i) => ({ p, x: 0.75 + i * 0.06, y: 0.3, vy: 0, on: false, dead: null, jumpQ: 0, face: 1 }));
    let camX = 0;
    let t = 0;
    let running = false;
    let finishing = false;
    const order = [];

    H.on((pid, type) => {
      if (type !== 'jump' || !running) return;
      const s = ps.find((q) => q.p.id === pid);
      if (s && !s.dead) s.jumpQ = 0.15;
    });

    const solidAt = (x, y) => y < top(x) - 0.005;
    const update = (dt) => {
      t += dt;
      const speed = 0.2 + t * 0.006;
      const viewW = c.W / c.H;
      // La cámara avanza sola, pero si alguien va muy adelantado le sigue para que vea lo que viene.
      const lead = Math.max(...ps.filter((q) => !q.dead).map((q) => q.x), 0);
      camX = Math.max(camX + (t > 2 ? speed * dt : 0), lead - viewW * 0.55);
      for (const s of ps) {
        if (s.dead) continue;
        const inp = H.input(s.p.id);
        const dir = clamp(Number(inp.d) || 0, -1, 1);
        if (dir) s.face = dir;
        const vx = dir * 0.55;
        // Eje X: si chocas con una columna más alta, no pasas.
        const nx = s.x + vx * dt;
        const edge = vx > 0 ? nx + PW / 2 : nx - PW / 2;
        if (!solidAt(edge, s.y + 0.01)) s.x = nx;
        s.x = Math.min(s.x, camX + viewW - 0.05);
        // Eje Y: gravedad, salto y aterrizaje.
        if (s.jumpQ > 0) {
          s.jumpQ -= dt;
          if (s.on) { s.vy = 1.35; s.on = false; s.jumpQ = 0; H.sfx.blip(); }
        }
        s.vy -= 3.4 * dt;
        let ny = s.y + s.vy * dt;
        const floor = Math.max(top(s.x - PW / 2 + 0.005), top(s.x + PW / 2 - 0.005));
        if (s.vy <= 0 && ny <= floor && s.y >= floor - 0.03) { ny = floor; s.vy = 0; s.on = floor > 0; }
        else s.on = false;
        s.y = ny;
        if (s.y < -0.2 || s.x < camX - 0.01) {
          s.dead = t;
          order.push(s.p.id);
          H.sfx.bad();
          H.buzz(s.p.id, 400);
          H.priv(s.p.id, { dead: true });
          H.banner(`💀 ${esc(s.p.name)} ${s.y < -0.2 ? 'se ha caído' : 'se ha quedado atrás'}`, 1300, 'small');
        }
      }
      const alive = ps.filter((s) => !s.dead);
      if (!finishing && ((n > 1 && alive.length <= 1) || alive.length === 0 || t >= LIMIT)) {
        finishing = true;
        running = false;
        H.pub({ over: true });
        if (alive.length === 1 && n > 1) { H.banner(`🏆 ${esc(alive[0].p.name)} se ha librado de pagar`, 2400); H.say(`${alive[0].p.name} se escapa sin pagar.`); }
        else if (t >= LIMIT) H.banner('⏱ ¡Tiempo!', 2000);
        H.after(2500, () => {
          const groups = [alive.sort((a, b) => b.x - a.x).map((s) => s.p.id), ...order.slice().reverse().map((id) => [id])].filter((g) => g.length);
          // Entre supervivientes, el que más lejos ha llegado va primero.
          const flat = groups[0] && groups[0].length > 1 ? [...groups[0].map((id) => [id]), ...groups.slice(1)] : groups;
          H.end(rankPoints(flat));
        });
      }
    };

    H.loop((dt, time) => {
      if (running) update(dt);
      const W = c.W, Hh = c.H;
      const S = Hh;
      const X = (x) => (x - camX) * S;
      const Y = (y) => Hh - y * S;
      const sky = ctx.createLinearGradient(0, 0, 0, Hh);
      sky.addColorStop(0, '#2b6cd6');
      sky.addColorStop(1, '#8fd3ff');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, Hh);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      for (let k = 0; k < 6; k++) {
        const cx = ((k * 420 - camX * S * 0.3) % (W + 400) + W + 400) % (W + 400) - 200;
        ctx.beginPath(); ctx.ellipse(cx, 80 + (k % 3) * 50, 70, 24, 0, 0, 7); ctx.fill();
      }
      const c0 = Math.floor(camX / TILE) - 1;
      const c1 = c0 + Math.ceil(W / S / TILE) + 3;
      genTo(c1);
      for (let col = Math.max(0, c0); col <= c1; col++) {
        const h = ground[col];
        if (!h) continue;
        const x = X(col * TILE);
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(x, Y(h), TILE * S + 1, h * S);
        ctx.fillStyle = '#3fbf4f';
        ctx.fillRect(x, Y(h), TILE * S + 1, 10);
      }
      ctx.fillStyle = 'rgba(255,40,40,.25)';
      ctx.fillRect(0, 0, 14, Hh);
      for (const s of ps) {
        if (s.dead && t - s.dead > 1) continue;
        drawAvatar(ctx, s.p, X(s.x), Y(s.y + PH / 2), PH * S * 0.55, { glow: 6, alpha: s.dead ? 0.4 : 1 });
      }
      ctx.font = '700 26px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(running ? `⏱ ${Math.max(0, Math.ceil(LIMIT - t))} · 🏃 ${ps.filter((s) => !s.dead).length} vivos` : '🏃 LA HUIDA', W / 2, 40);
      ctx.font = '60px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
      ctx.fillText('🤵', 40, Hh * 0.5 + Math.sin(time * 8) * 6);
    });

    H.pub({ over: false });
    await H.wait(1200);
    await H.countdown();
    running = true;
  },

  ctrl(C) {
    C.html(`
      <div class="runc">
        <button class="act alt" id="rj">🦘 SALTAR</button>
        <p class="small" id="rh">o agita el móvil hacia arriba</p>
        <div class="feet"><button id="rl">◀️</button><button id="rr">▶️</button></div>
        <div class="overlay hidden" id="rd"><div>💀</div><b>Te ha pillado el camarero.</b><span>Ahora te toca pagar la cuenta.</span></div>
      </div>`);
    let dir = 0;
    let lastJump = 0;
    const set = (d) => { dir = d; C.input({ d }); };
    for (const [id, d] of [['#rl', -1], ['#rr', 1]]) {
      const b = C.$(id);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); set(d); b.classList.add('on'); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (dir === d) set(0); b.classList.remove('on'); });
    }
    const jump = () => {
      if (performance.now() - lastJump < 250) return;
      lastJump = performance.now();
      C.send('jump');
      C.vibrate(20);
    };
    C.tap(C.$('#rj'), jump);
    C.motion((m) => { if (m.mag > 12) jump(); });
    if (!C.sensor.motionSeen) C.$('#rh').textContent = '';
    C.onPriv((s) => { if (s.dead) C.$('#rd').classList.remove('hidden'); });
  },
};
