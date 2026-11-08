import { rankPoints, esc, rand, pick, clamp } from '../util.js';

const LIMIT = 60;
const OBST = [
  { e: '🚧', w: 0.07, kind: 'hit', p: 4 },
  { e: '🚓', w: 0.08, kind: 'hit', p: 2, moves: true },
  { e: '🛢️', w: 0.07, kind: 'oil', p: 2 },
  { e: '🐄', w: 0.08, kind: 'hit', p: 1 },
  { e: '🍺', w: 0.06, kind: 'beer', p: 4 },
  { e: '📸', w: 0.06, kind: 'radar', p: 1 },
];

export default {
  id: 'autos',
  name: 'Autos Locos',
  emoji: '🏎️',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Carretera secundaria, de noche y sin carné. El móvil es tu volante: inclínalo para esquivar conos, vacas y coches patrulla, y pilla todas las birras que puedas. Tres golpes y a la grúa. Se puede embestir a los demás, claro.',
  say: 'Inclinad el móvil como un volante. Esquivad todo y coged las cervezas. Tres golpes y fuera.',
  how: ['🏎️ Sujeta el móvil en horizontal y <b>gíralo como un volante</b>', '🍺 Coge birras: +1 · 📸 radar: te quita una', '💥 Tres golpes y a la grúa · el aceite te hace patinar'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const cars = H.players.map((p, i) => ({ p, x: (i + 1) / (H.players.length + 1), vx: 0, lives: 3, inv: 0, spin: 0, beers: 0, out: null, dist: 0 }));
    let obs = [];
    let t = 0;
    let scroll = 0;
    let spawnT = 1;
    let running = false;
    let finishing = false;
    const outOrder = [];
    const CAR_W = 0.06;

    const hurt = (car) => {
      if (car.inv > 0) return;
      car.lives--;
      car.inv = 1.6;
      H.sfx.hit();
      H.buzz(car.p.id, [250, 80, 250]);
      if (car.lives <= 0) {
        car.out = t;
        outOrder.push(car.p.id);
        H.sfx.boom();
        H.banner(`🚨 ${esc(car.p.name)} a la grúa`, 1500, 'small');
      }
      H.priv(car.p.id, { lives: car.lives, beers: car.beers });
    };

    H.loop((dt, time) => {
      const W = c.W, Hh = c.H;
      const rx0 = W * 0.18, rw = W * 0.64;
      const RX = (x) => rx0 + x * rw;
      const speed = 0.35 + t * 0.012;
      if (running) {
        t += dt;
        scroll += speed * dt;
        spawnT -= dt;
        if (spawnT <= 0) {
          const o = pick(OBST);
          obs.push({ ...o, x: rand(0.05, 0.95), y: -0.1, vx: o.moves ? rand(-0.25, 0.25) : 0, hitBy: new Set() });
          spawnT = Math.max(0.22, 0.9 - t * 0.011) / (0.7 + 0.15 * H.players.length);
        }
        for (const o of obs) {
          o.y += speed * dt;
          o.x += o.vx * dt;
          if (o.x < 0.03 || o.x > 0.97) o.vx *= -1;
        }
        obs = obs.filter((o) => o.y < 1.15 && !o.gone);
        const carY = 0.8;
        for (const car of cars) {
          if (car.out !== null) continue;
          car.dist += speed * dt;
          const inp = H.input(car.p.id);
          let steer = clamp(Number(inp.x) || 0);
          if (car.spin > 0) { car.spin -= dt; steer = Math.sin(time * 14); }
          car.vx += (steer * 1.6 - car.vx) * Math.min(1, dt * 8);
          car.x = clamp(car.x + car.vx * dt, 0.03, 0.97);
          car.inv = Math.max(0, car.inv - dt);
          for (const o of obs) {
            if (o.gone || o.hitBy.has(car.p.id)) continue;
            if (Math.abs(o.x - car.x) < (o.w + CAR_W) / 2 && Math.abs(o.y - carY) < 0.07) {
              o.hitBy.add(car.p.id);
              if (o.kind === 'beer') { car.beers++; o.gone = true; H.sfx.coin(); H.priv(car.p.id, { lives: car.lives, beers: car.beers }); }
              else if (o.kind === 'radar') { if (car.beers > 0) car.beers--; o.gone = true; H.sfx.bad(); H.priv(car.p.id, { lives: car.lives, beers: car.beers, flash: Date.now() }); }
              else if (o.kind === 'oil') { car.spin = 1.2; H.sfx.whoosh(); H.buzz(car.p.id, 300); }
              else hurt(car);
            }
          }
        }
        const alive = cars.filter((k) => k.out === null);
        for (let i = 0; i < alive.length; i++) {
          for (let j = i + 1; j < alive.length; j++) {
            const a = alive[i], b = alive[j];
            const d = b.x - a.x;
            if (Math.abs(d) < CAR_W) {
              const push = (CAR_W - Math.abs(d)) / 2 * Math.sign(d || 1);
              a.x -= push; b.x += push;
              const rel = a.vx - b.vx;
              a.vx -= rel * 0.9; b.vx += rel * 0.9;
              if (Math.abs(rel) > 0.6) H.sfx.hit();
            }
          }
        }
        if (!finishing && (alive.length === 0 || (H.players.length > 1 && alive.length === 0) || t >= LIMIT)) {
          finishing = true;
          running = false;
          H.pub({ over: true });
          H.banner(t >= LIMIT ? '🏁 ¡Meta!' : '🚨 Todos a la grúa', 2000);
          H.after(2200, () => {
            const survivors = cars.filter((k) => k.out === null).sort((a, b) => b.beers - a.beers);
            const dead = outOrder.slice().reverse().map((id) => cars.find((k) => k.p.id === id));
            const groups = [...survivors, ...dead].map((k) => [k.p.id]);
            const pts = rankPoints(groups);
            for (const k of cars) pts[k.p.id] += k.beers * 3;
            const top = cars.slice().sort((a, b) => b.beers - a.beers)[0];
            H.end(pts, `Supervivientes primero (por birras) · +3 por birra · Más borrachuzo: ${esc(top.p.name)} (${top.beers} 🍺)`);
          });
        }
      }
      ctx.fillStyle = '#16301a';
      ctx.fillRect(0, 0, W, Hh);
      ctx.fillStyle = '#2b2b33';
      ctx.fillRect(rx0, 0, rw, Hh);
      ctx.fillStyle = '#e8e8e8';
      ctx.fillRect(rx0 - 8, 0, 8, Hh);
      ctx.fillRect(rx0 + rw, 0, 8, Hh);
      ctx.fillStyle = '#ffd500';
      for (let k = -1; k < 12; k++) {
        const y = ((k / 10 + (scroll % 0.2)) * Hh);
        ctx.fillRect(RX(1 / 3) - 3, y, 6, Hh * 0.05);
        ctx.fillRect(RX(2 / 3) - 3, y, 6, Hh * 0.05);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const o of obs) {
        ctx.font = `${Math.round(o.w * rw * 1.25)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
        ctx.fillText(o.e, RX(o.x), o.y * Hh);
      }
      for (const car of cars) {
        const x = RX(car.x), y = 0.8 * Hh;
        const cw = CAR_W * rw, ch = cw * 1.7;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(car.spin > 0 ? time * 12 : car.vx * 0.25);
        ctx.globalAlpha = car.out !== null ? 0.3 : car.inv > 0 && Math.floor(time * 12) % 2 ? 0.35 : 1;
        ctx.fillStyle = car.p.color;
        ctx.shadowColor = car.p.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 10);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.fillRect(-cw * 0.35, -ch * 0.28, cw * 0.7, ch * 0.22);
        ctx.font = `${Math.round(cw * 0.6)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
        ctx.fillText(car.p.avatar, 0, ch * 0.12);
        ctx.restore();
        ctx.font = '700 15px Rubik, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(car.out !== null ? `${car.p.name} 🚨` : `${car.p.name} ${'❤️'.repeat(car.lives)} 🍺${car.beers}`, x, y + ch * 0.75);
      }
      ctx.font = '700 28px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(running ? `⏱ ${Math.max(0, Math.ceil(LIMIT - t))}` : '🏎️ AUTOS LOCOS', W / 2, 46);
    });

    H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { lives: 3, beers: 0 }])));
    H.pub({ over: false });
    await H.wait(1500);
    await H.countdown();
    running = true;
  },

  ctrl(C) {
    C.html(`
      <div class="wheelc">
        <div class="wstat" id="ws">❤️❤️❤️ · 🍺 0</div>
        <div class="wheel" id="wheel"><div class="whub">${C.me.avatar}</div></div>
        <div class="wpad" id="wpad">◀ arrastra aquí si no tienes sensores ▶</div>
        <button class="lnk" id="cal">🎯 Recalibrar (sujeta el móvil recto)</button>
      </div>`);
    const wheel = C.$('#wheel');
    let touching = false;
    const show = (x) => { wheel.style.transform = `rotate(${x * 90}deg)`; };
    const tilt = C.tilt(({ x }) => {
      if (touching) return;
      C.input({ x: +x.toFixed(2) });
      show(x);
    }, 30);
    C.stick(C.$('#wpad'), (v) => { touching = v.touch; C.input({ x: +v.x.toFixed(2) }); show(v.x); });
    C.$('#cal').onclick = () => { tilt.calibrate(); C.vibrate(40); };
    C.onPriv((s) => {
      if (s.lives === undefined) return;
      C.$('#ws').textContent = s.lives > 0 ? `${'❤️'.repeat(s.lives)}${'🖤'.repeat(3 - s.lives)} · 🍺 ${s.beers}` : `🚨 A la grúa · 🍺 ${s.beers}`;
      if (s.lives <= 0) C.root.classList.add('dead');
    });
    C.onPub((p) => { if (p.over) C.$('#ws').textContent += ' · 🏁'; });
  },
};
