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
  desc: 'Carretera secundaria, de noche y sin carné. El móvil es tu volante: inclínalo para esquivar conos, vacas y coches patrulla, y pilla todas las birras que puedas. Tres golpes y a la grúa. Cada uno tiene su carretera con los mismos obstáculos: aquí no hay excusas.',
  say: 'Inclinad el móvil como un volante. Esquivad todo y coged las cervezas. Tres golpes y fuera.',
  how: ['🏎️ Sujeta el móvil en horizontal y <b>gíralo como un volante</b>', '🍺 Coge birras: +1 · 📸 radar: te quita una', '💥 Tres golpes y a la grúa · el aceite te hace patinar'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const n = H.players.length;
    // Cada jugador conduce por su propia carretera; los obstáculos son los mismos y salen a la vez en todas.
    const cars = H.players.map((p) => ({ p, x: 0.5, vx: 0, lives: 3, inv: 0, spin: 0, beers: 0, out: null }));
    let obs = [];
    let t = 0;
    let scroll = 0;
    let spawnT = 1;
    let running = false;
    let finishing = false;
    const outOrder = [];
    const CAR_W = 0.16;
    const CAR_Y = 0.82;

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
      const speed = 0.32 + t * 0.011;
      if (running) {
        t += dt;
        scroll += speed * dt;
        spawnT -= dt;
        if (spawnT <= 0) {
          const o = pick(OBST);
          obs.push({ ...o, x: rand(0.12, 0.88), y: -0.1, vx: o.moves ? rand(-0.3, 0.3) : 0, done: new Set() });
          spawnT = Math.max(0.32, 1.0 - t * 0.012);
        }
        for (const o of obs) {
          o.y += speed * dt;
          o.x += o.vx * dt;
          if (o.x < 0.1 || o.x > 0.9) o.vx *= -1;
        }
        obs = obs.filter((o) => o.y < 1.15);
        for (const car of cars) {
          if (car.out !== null) continue;
          const inp = H.input(car.p.id);
          let steer = clamp(Number(inp.x) || 0);
          if (car.spin > 0) { car.spin -= dt; steer = Math.sin(time * 14); }
          car.vx += (steer * 1.5 - car.vx) * Math.min(1, dt * 8);
          car.x = clamp(car.x + car.vx * dt, 0.1, 0.9);
          car.inv = Math.max(0, car.inv - dt);
          for (const o of obs) {
            if (o.done.has(car.p.id)) continue;
            if (Math.abs(o.x - car.x) < (o.w * 2.2 + CAR_W) / 2 && Math.abs(o.y - CAR_Y) < 0.06) {
              o.done.add(car.p.id);
              if (o.kind === 'beer') { car.beers++; H.sfx.coin(); H.priv(car.p.id, { lives: car.lives, beers: car.beers }); }
              else if (o.kind === 'radar') { if (car.beers > 0) car.beers--; H.sfx.bad(); H.priv(car.p.id, { lives: car.lives, beers: car.beers }); }
              else if (o.kind === 'oil') { car.spin = 1.1; H.sfx.whoosh(); H.buzz(car.p.id, 300); }
              else hurt(car);
            }
          }
        }
        const alive = cars.filter((k) => k.out === null);
        if (!finishing && (alive.length === 0 || t >= LIMIT)) {
          finishing = true;
          running = false;
          H.pub({ over: true });
          H.banner(t >= LIMIT ? '🏁 ¡Meta!' : '🚨 Todos a la grúa', 2000);
          H.after(2200, () => {
            const survivors = cars.filter((k) => k.out === null).sort((a, b) => b.beers - a.beers || b.lives - a.lives);
            const dead = outOrder.slice().reverse().map((id) => cars.find((k) => k.p.id === id));
            const pts = rankPoints([...survivors, ...dead].map((k) => [k.p.id]));
            for (const k of cars) pts[k.p.id] += k.beers * 3;
            const top = cars.slice().sort((a, b) => b.beers - a.beers)[0];
            H.end(pts, `Supervivientes primero (por birras) · +3 por birra · Más borrachuzo: ${esc(top.p.name)} (${top.beers} 🍺)`);
          });
        }
      }
      ctx.fillStyle = '#16301a';
      ctx.fillRect(0, 0, W, Hh);
      const gap = 14;
      const rw = Math.min(460, (W - gap * (n + 1)) / n);
      const x0 = (W - (rw * n + gap * (n - 1))) / 2;
      const top = 70;
      const rh = Hh - top - 10;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      cars.forEach((car, i) => {
        const rx = x0 + i * (rw + gap);
        const X = (x) => rx + x * rw;
        const Y = (y) => top + y * rh;
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, top, rw, rh);
        ctx.clip();
        ctx.fillStyle = car.out !== null ? '#3a2b2b' : '#2b2b33';
        ctx.fillRect(rx, top, rw, rh);
        ctx.fillStyle = '#e8e8e8';
        ctx.fillRect(rx, top, 5, rh);
        ctx.fillRect(rx + rw - 5, top, 5, rh);
        ctx.fillStyle = '#ffd500';
        for (let k = -1; k < 12; k++) {
          const y = top + (k / 10 + (scroll % 0.2)) * rh;
          ctx.fillRect(rx + rw / 2 - 3, y, 6, rh * 0.05);
        }
        for (const o of obs) {
          if (o.done.has(car.p.id) && (o.kind === 'beer' || o.kind === 'radar')) continue;
          ctx.font = `${Math.round(Math.min(rw * 0.22, 60))}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
          ctx.fillText(o.e, X(o.x), Y(o.y));
        }
        const cw = CAR_W * rw, ch = cw * 1.7;
        ctx.save();
        ctx.translate(X(car.x), Y(CAR_Y));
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
        if (car.out !== null) {
          ctx.font = '700 26px Bungee, sans-serif';
          ctx.fillStyle = '#ff3b6b';
          ctx.fillText('🚨 GRÚA', rx + rw / 2, top + rh / 2);
        }
        ctx.restore();
        ctx.font = '700 17px Rubik, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(`${car.p.name} ${'❤️'.repeat(Math.max(0, car.lives))} 🍺${car.beers}`, rx + rw / 2, top - 14);
      });
      ctx.font = '700 26px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(running ? `⏱ ${Math.max(0, Math.ceil(LIMIT - t))}` : '🏎️ AUTOS LOCOS', W / 2, 26);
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
