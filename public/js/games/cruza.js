import { drawAvatar, rankPoints, esc, rand, pick, clamp } from '../util.js';

const COLS = 11;
const LIMIT = 70;
const VEH = ['🚗', '🚕', '🚙', '🚌', '🛻', '🚓', '🏎️'];

export default {
  id: 'cruza',
  name: 'Cruza la Calle',
  emoji: '🐔',
  tag: 'vs',
  min: 1,
  desc: 'Es la hora de cierre y hay que llegar a casa cruzando carreteras y vías de tren sin que te atropellen. La pantalla sube sola: si te quedas atrás, te pierdes. Gana el último en pie o, si se acaba el tiempo, el que más lejos haya llegado.',
  say: 'Avanzad con las flechas sin que os atropellen. La pantalla sube sola: no os quedéis atrás.',
  how: ['⬆️ Usa las <b>flechas</b> para moverte casilla a casilla', '🚗 Coches y 🚆 trenes te matan · 🌳 los árboles no se atraviesan', '📜 La pantalla sube sola: no te quedes atrás'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const n = H.players.length;
    const rows = [];
    const genRow = (y) => {
      if (y < 3) return { t: 'grass', trees: [] };
      const prev = rows[y - 1];
      const r = Math.random();
      if (prev && prev.t !== 'grass' && r < 0.35) return { t: 'grass', trees: [...Array(COLS).keys()].filter(() => Math.random() < 0.15) };
      if (r < 0.12) return { t: 'rail', next: rand(2, 5), train: null, warn: 0 };
      const dir = Math.random() < 0.5 ? 1 : -1;
      const speed = rand(1.6, 3.2) + Math.min(2.5, y * 0.03);
      const cars = [];
      const gap = rand(3, 5.5);
      for (let x = rand(0, gap); x < COLS + 6; x += gap + rand(0, 2)) cars.push({ x: x - 3, len: Math.random() < 0.25 ? 2 : 1, e: pick(VEH) });
      return { t: 'road', dir, speed, cars };
    };
    const row = (y) => { while (rows.length <= y) rows.push(genRow(rows.length)); return rows[y]; };
    const ps = H.players.map((p, i) => ({ p, x: Math.round((COLS - n) / 2) + i, y: 1, best: 1, dead: null, hop: 0 }));
    let cam = 0;
    let t = 0;
    let running = false;
    let finishing = false;
    const order = [];

    const kill = (s, why) => {
      if (s.dead) return;
      s.dead = t;
      order.push(s.p.id);
      H.sfx[why === 'train' ? 'boom' : 'hit']();
      H.buzz(s.p.id, 400);
      H.priv(s.p.id, { dead: true });
      H.banner(`${why === 'cam' ? '😴' : '💥'} ${esc(s.p.name)} ${why === 'cam' ? 'se ha quedado atrás' : 'ha sido atropellado'}`, 1300, 'small');
    };
    const hitsCar = (s) => {
      const r = row(s.y);
      if (r.t === 'road') return r.cars.some((car) => s.x + 0.75 > car.x && s.x + 0.25 < car.x + car.len);
      if (r.t === 'rail' && r.train) return s.x + 0.75 > r.train.x && s.x + 0.25 < r.train.x + 8;
      return false;
    };

    H.on((pid, type, d) => {
      if (type !== 'move' || !running) return;
      const s = ps.find((q) => q.p.id === pid);
      if (!s || s.dead) return;
      const [dx, dy] = { u: [0, 1], d: [0, -1], l: [-1, 0], r: [1, 0] }[d.k] || [0, 0];
      const nx = clamp(s.x + dx, 0, COLS - 1), ny = Math.max(0, s.y + dy);
      const nr = row(ny);
      if (nr.t === 'grass' && nr.trees.includes(nx)) return;
      s.x = nx;
      s.y = ny;
      s.hop = 0.15;
      if (s.y > s.best) s.best = s.y;
      if (hitsCar(s)) kill(s, row(s.y).t === 'rail' ? 'train' : 'car');
    });

    const update = (dt) => {
      t += dt;
      const leader = Math.max(...ps.filter((s) => !s.dead).map((s) => s.y), 0);
      cam = Math.max(cam + (0.35 + t * 0.012) * dt, leader - 9);
      for (let y = Math.floor(cam); y < cam + 16; y++) {
        const r = row(y);
        if (r.t === 'road') {
          for (const car of r.cars) {
            car.x += r.dir * r.speed * dt;
            if (r.dir > 0 && car.x > COLS + 3) car.x -= COLS + 9;
            if (r.dir < 0 && car.x < -4) car.x += COLS + 9;
          }
        } else if (r.t === 'rail') {
          if (r.train) {
            r.train.x += 26 * dt;
            if (r.train.x > COLS + 2) { r.train = null; r.next = rand(3, 6); }
          } else {
            r.next -= dt;
            r.warn = r.next < 1.2 ? 1 : 0;
            if (r.next <= 0) r.train = { x: -10 };
          }
        }
      }
      for (const s of ps) {
        if (s.dead) continue;
        s.hop = Math.max(0, s.hop - dt);
        if (hitsCar(s)) kill(s, row(s.y).t === 'rail' ? 'train' : 'car');
        else if (s.y < cam - 0.3) kill(s, 'cam');
      }
      const alive = ps.filter((s) => !s.dead);
      if (!finishing && ((n > 1 && alive.length <= 1) || alive.length === 0 || t >= LIMIT)) {
        finishing = true;
        running = false;
        H.pub({ over: true });
        if (alive.length === 1 && n > 1) { H.banner(`🏠 ${esc(alive[0].p.name)} llega a casa`, 2200); H.say(`${alive[0].p.name} llega a casa sano y salvo.`); }
        else if (t >= LIMIT) H.banner('⏱ ¡Tiempo!', 2000);
        H.after(2400, () => {
          const live = alive.sort((a, b) => b.best - a.best).map((s) => [s.p.id]);
          H.end(rankPoints([...live, ...order.slice().reverse().map((id) => [id])]), `Más lejos: ${esc(ps.slice().sort((a, b) => b.best - a.best)[0].p.name)} (${Math.max(...ps.map((s) => s.best))} filas)`);
        });
      }
    };

    H.loop((dt, time) => {
      if (running) update(dt);
      const W = c.W, Hh = c.H;
      const cell = Math.min(W / COLS, Hh / 13);
      const x0 = (W - cell * COLS) / 2;
      const Y = (y) => Hh - (y - cam + 1) * cell;
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, W, Hh);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let y = Math.floor(cam) - 1; y < cam + 15; y++) {
        if (y < 0) continue;
        const r = row(y);
        const yy = Y(y);
        ctx.fillStyle = r.t === 'grass' ? (y % 2 ? '#4caf50' : '#43a047') : r.t === 'road' ? '#3a3a42' : '#5d4632';
        ctx.fillRect(x0, yy - cell, cell * COLS, cell);
        ctx.font = `${Math.round(cell * 0.8)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
        if (r.t === 'grass') for (const tx of r.trees) ctx.fillText('🌳', x0 + (tx + 0.5) * cell, yy - cell / 2);
        if (r.t === 'road') {
          for (const car of r.cars) {
            ctx.save();
            ctx.translate(x0 + (car.x + car.len / 2) * cell, yy - cell / 2);
            if (r.dir > 0) ctx.scale(-1, 1);
            ctx.font = `${Math.round(cell * 0.85 * (car.len > 1 ? 1.3 : 1))}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
            ctx.fillText(car.e, 0, 0);
            ctx.restore();
          }
        }
        if (r.t === 'rail') {
          ctx.fillStyle = '#999';
          ctx.fillRect(x0, yy - cell * 0.35, cell * COLS, 4);
          ctx.fillRect(x0, yy - cell * 0.65, cell * COLS, 4);
          if (r.warn && !r.train && Math.floor(time * 6) % 2) { ctx.fillText('🚨', x0 - cell * 0.5, yy - cell / 2); ctx.fillText('🚨', x0 + cell * (COLS + 0.5), yy - cell / 2); }
          if (r.train) for (let k = 0; k < 8; k++) ctx.fillText(k ? '🚃' : '🚆', x0 + (r.train.x + 8 - k - 0.5) * cell, yy - cell / 2);
        }
      }
      for (const s of ps) {
        if (s.dead && t - s.dead > 1.2) continue;
        drawAvatar(ctx, s.p, x0 + (s.x + 0.5) * cell, Y(s.y) - cell / 2 - Math.sin((s.hop / 0.15) * Math.PI) * cell * 0.25, cell * 0.38, { glow: 4, alpha: s.dead ? 0.4 : 1 });
      }
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(0, 0, W, 54);
      ctx.font = '700 24px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(running ? `⏱ ${Math.max(0, Math.ceil(LIMIT - t))} · 🏆 ${ps.slice().sort((a, b) => b.best - a.best)[0].p.name} (${Math.max(...ps.map((s) => s.best))})` : '🐔 CRUZA LA CALLE', W / 2, 28);
    });

    H.pub({ over: false });
    await H.wait(1000);
    await H.countdown();
    running = true;
  },

  ctrl(C) {
    C.html(`
      <div class="dpad">
        <button data-k="u" class="du">⬆️</button>
        <button data-k="l" class="dl">⬅️</button><button data-k="r" class="dr">➡️</button>
        <button data-k="d" class="dd">⬇️</button>
        <div class="overlay hidden" id="cd"><div>💥</div><b>Te han atropellado.</b><span>Mira cómo cruzan los demás.</span></div>
      </div>`);
    C.$$('.dpad button').forEach((b) => C.tap(b, () => { C.send('move', { k: b.dataset.k }); C.vibrate(12); }));
    C.onPriv((s) => { if (s.dead) C.$('#cd').classList.remove('hidden'); });
  },
};
