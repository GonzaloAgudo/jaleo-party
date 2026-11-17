import { drawAvatar, rankScores, esc, rand, clamp } from '../util.js';

// zone: ancho de la zona verde (0-1) · speed: vueltas de la aguja por segundo · hits: aciertos seguidos necesarios.
const FISH = [
  { id: 'bota', e: '👢', n: 'una bota vieja', pts: 1, zone: 0.32, speed: 0.6, hits: 1, w: 10 },
  { id: 'calzon', e: '🩲', n: 'unos calzoncillos (de alguien)', pts: 2, zone: 0.3, speed: 0.7, hits: 1, w: 7 },
  { id: 'sardina', e: '🐟', n: 'una sardina', pts: 3, zone: 0.26, speed: 0.8, hits: 1, w: 12 },
  { id: 'birra', e: '🍺', n: 'una birra, aún fría', pts: 4, zone: 0.24, speed: 0.85, hits: 1, w: 6 },
  { id: 'dorada', e: '🐠', n: 'una dorada', pts: 5, zone: 0.22, speed: 0.9, hits: 2, w: 9 },
  { id: 'pulpo', e: '🐙', n: 'un pulpo', pts: 7, zone: 0.18, speed: 1.05, hits: 2, w: 6 },
  { id: 'movil', e: '📱', n: 'un móvil perdido', pts: 6, zone: 0.22, speed: 1, hits: 2, w: 4 },
  { id: 'ex', e: '💔', n: 'a tu ex (devuélvelo)', pts: -3, zone: 0.34, speed: 0.7, hits: 1, w: 4 },
  { id: 'tiburon', e: '🦈', n: '¡UN TIBURÓN!', pts: 12, zone: 0.13, speed: 1.25, hits: 3, w: 2.5 },
  { id: 'sirena', e: '🧜', n: 'una sirena con resaca', pts: 15, zone: 0.1, speed: 1.4, hits: 3, w: 1.2 },
];
const LIMIT = 60;

export default {
  id: 'pesca',
  name: 'La Pesca',
  emoji: '🎣',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Concurso de pesca exprés en un pantano sospechoso. Lanza, y en cuanto pique aparece una barra con una aguja que va y viene: toca justo cuando esté en la zona verde. Los bichos gordos tienen la zona más pequeña, la aguja más rápida y piden varios aciertos seguidos.',
  say: 'Lanzad la caña y, cuando pique, tocad justo cuando la aguja esté en la zona verde.',
  how: ['🎣 Toca <b>LANZAR</b> (o da un tirón al móvil)', '🟩 Cuando pique, toca cuando la <b>aguja esté en verde</b>', '🦈 Los gordos piden varios aciertos seguidos · si fallas, se escapa'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const bag = Object.fromEntries(H.players.map((p) => [p.id, []]));
    const st = Object.fromEntries(H.players.map((p) => [p.id, { s: 'idle', k: 0, dist: 0, biteT: 0, fish: null, fly: null }]));
    let t = 0;
    let running = false;

    const setSt = (id, s, extra = {}) => {
      const x = st[id];
      x.s = s;
      x.k++;
      H.priv(id, { st: s, k: x.k, ...extra });
    };
    const pickFish = (dist) => {
      const pool = FISH.filter((f) => f.hits < 3 || dist > 0.45);
      const weights = pool.map((f) => f.w * (1 + dist * f.hits));
      let x = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < pool.length; i++) { x -= weights[i]; if (x <= 0) return pool[i]; }
      return pool[0];
    };

    H.on((pid, type, d) => {
      const s = st[pid];
      if (!s || !running || d.k !== s.k) return;
      if (type === 'cast' && s.s === 'idle') {
        s.dist = clamp(Number(d.p) || 0.5, 0.15, 1);
        s.biteT = t + rand(0.8, 2.4);
        setSt(pid, 'wait');
        H.sfx.whoosh();
      } else if (type === 'land' && s.s === 'fight') {
        const f = s.fish;
        score[pid] += f.pts;
        bag[pid].push(f.e);
        s.fly = { e: f.e, life: 1.4 };
        H.sfx[f.pts >= 10 ? 'fanfare' : f.pts < 0 ? 'bad' : 'coin']();
        if (f.pts >= 10) { H.banner(`${esc(H.player(pid).name)} ha pescado ${f.e} ${f.n}`, 1800, 'small'); H.say(`${H.player(pid).name} ha pescado ${f.n.replace(/[¡!]/g, '')}.`); }
        setSt(pid, 'idle', { msg: `${f.e} ¡${f.n}! (${f.pts > 0 ? '+' : ''}${f.pts})` });
      } else if (type === 'lost' && s.s === 'fight') {
        H.sfx.bad();
        setSt(pid, 'idle', { msg: `💨 Se ha escapado ${s.fish.n}.` });
      }
    });

    H.loop((dt, time) => {
      if (running) {
        t += dt;
        for (const [id, s] of Object.entries(st)) {
          if (s.s === 'wait' && t >= s.biteT) {
            s.fish = pickFish(s.dist);
            const f = s.fish;
            setSt(id, 'fight', { zone: f.zone, speed: f.speed, hits: f.hits, big: f.hits });
            H.buzz(id, [200, 80, 200]);
          }
        }
        if (t >= LIMIT) {
          running = false;
          H.pub({ over: true });
          H.after(1500, () => {
            const best = Object.entries(bag).map(([id, b]) => [id, b.length]).sort((a, b) => b[1] - a[1])[0];
            H.end(rankScores(score), best && best[1] ? `Más capturas: ${esc(H.player(best[0]).name)} (${bag[best[0]].join('')})` : 'Nadie ha pescado nada. Vaya pantano.');
          });
        }
      }
      const W = c.W, Hh = c.H;
      const sky = Hh * 0.22;
      ctx.fillStyle = '#ffcf8a';
      ctx.fillRect(0, 0, W, sky);
      const g = ctx.createLinearGradient(0, sky, 0, Hh);
      g.addColorStop(0, '#1d6e6a');
      g.addColorStop(1, '#0b2c3a');
      ctx.fillStyle = g;
      ctx.fillRect(0, sky, W, Hh - sky);
      ctx.strokeStyle = 'rgba(255,255,255,.08)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 12; k++) {
        ctx.beginPath();
        const yy = sky + 20 + k * ((Hh - sky) / 12);
        for (let x = 0; x <= W; x += 30) ctx.lineTo(x, yy + Math.sin(x / 50 + time * 2 + k) * 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(0, Hh - 70, W, 70);
      const n = H.players.length;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      H.players.forEach((p, i) => {
        const s = st[p.id];
        const x = (W / (n + 1)) * (i + 1);
        const shoreY = Hh - 90;
        const by = shoreY - s.dist * (Hh - sky - 180) - 40;
        if (s.s === 'wait' || s.s === 'fight') {
          const fight = s.s === 'fight';
          const bob = fight ? Math.sin(time * 30) * 9 : Math.sin(time * 3 + i) * 3;
          ctx.strokeStyle = fight ? '#ffd500' : 'rgba(255,255,255,.7)';
          ctx.lineWidth = fight ? 4 : 2;
          ctx.beginPath(); ctx.moveTo(x, shoreY); ctx.quadraticCurveTo(x + 40, (shoreY + by) / 2, x, by + bob); ctx.stroke();
          ctx.fillStyle = '#ff3b3b';
          ctx.beginPath(); ctx.arc(x, by + bob, 10, 0, 7); ctx.fill();
          if (fight) {
            ctx.strokeStyle = 'rgba(255,255,255,.6)';
            for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(x, by, ((time * 60 + k * 15) % 45), 0, 7); ctx.stroke(); }
            ctx.font = '700 24px Bungee, sans-serif';
            ctx.fillStyle = '#ffd500';
            ctx.fillText('¡PICA!', x, by - 32);
          }
        }
        if (s.fly) {
          s.fly.life -= dt;
          ctx.font = `${60 + (1.4 - s.fly.life) * 40}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
          ctx.fillText(s.fly.e, x, shoreY - 40 - (1.4 - s.fly.life) * 120);
          if (s.fly.life <= 0) s.fly = null;
        }
        drawAvatar(ctx, p, x, Hh - 40, 24, { glow: 6 });
        ctx.font = '700 18px Rubik, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(`${p.name} · ${score[p.id]}`, x, Hh - 8);
        ctx.font = '22px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
        ctx.fillText(bag[p.id].slice(-6).join(''), x, Hh - 84);
      });
      ctx.fillStyle = '#3a2410';
      ctx.font = '700 28px Rubik, sans-serif';
      ctx.fillText(running ? `⏱ ${Math.max(0, Math.ceil(LIMIT - t))}` : '🎣 LA PESCA', W / 2, 52);
    });

    H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { st: 'off', k: 0 }])));
    await H.wait(800);
    await H.countdown();
    running = true;
    H.players.forEach((p) => setSt(p.id, 'idle'));
  },

  ctrl(C) {
    C.html(`
      <div class="fish">
        <div class="big" id="fi">🎣</div>
        <h2 id="ft">Espera…</h2>
        <p id="fm"></p>
        <div class="fbar hidden" id="tbar"><i class="tzone" id="tz"></i><b class="tneedle" id="tn"></b></div>
        <div class="thits" id="th"></div>
        <button class="act" id="fb" disabled>🎣 LANZAR</button>
      </div>`);
    const fi = C.$('#fi'), ft = C.$('#ft'), fm = C.$('#fm'), fb = C.$('#fb');
    const bar = C.$('#tbar'), zoneEl = C.$('#tz'), needle = C.$('#tn'), hitsEl = C.$('#th');
    let st = 'off';
    let k = 0;
    let fight = null;
    let raf = 0;
    // La aguja se mueve en el propio móvil: así el retraso de la red no influye.
    const loop = (ts) => {
      if (!fight) return;
      const ph = ((ts - fight.t0) / 1000) * fight.speed;
      fight.pos = 1 - Math.abs((ph % 2) - 1);
      needle.style.left = `${fight.pos * 100}%`;
      if (ts - fight.t0 > 6000 + fight.need * 1500) { finish(false); return; }
      raf = requestAnimationFrame(loop);
    };
    C.onCleanup(() => cancelAnimationFrame(raf));
    const placeZone = () => {
      fight.z0 = rand(0.05, 0.95 - fight.zone);
      zoneEl.style.left = `${fight.z0 * 100}%`;
      zoneEl.style.width = `${fight.zone * 100}%`;
      hitsEl.textContent = '🟢'.repeat(fight.got) + '⚪'.repeat(fight.need - fight.got);
    };
    const finish = (ok) => {
      cancelAnimationFrame(raf);
      const kk = k;
      fight = null;
      bar.classList.add('hidden');
      hitsEl.textContent = '';
      st = 'sent';
      C.send(ok ? 'land' : 'lost', { k: kk });
      C.vibrate(ok ? [60, 40, 60] : 300);
    };
    const press = () => {
      if (st === 'idle') { st = 'casting'; C.send('cast', { k, p: +rand(0.25, 1).toFixed(2) }); C.vibrate(40); fb.disabled = true; return; }
      if (st !== 'fight' || !fight) return;
      const p = fight.pos;
      if (p >= fight.z0 && p <= fight.z0 + fight.zone) {
        fight.got++;
        C.vibrate(40);
        if (fight.got >= fight.need) return finish(true);
        fight.speed *= 1.2;
        placeZone();
      } else finish(false);
    };
    C.tap(fb, press);
    C.motion((m) => { if (st === 'idle' && m.mag > 13) press(); });
    C.onPriv((s) => {
      if (s.k === undefined || s.k === k) return;
      k = s.k;
      st = s.st;
      fb.disabled = false;
      if (st === 'off') { ft.textContent = 'Prepárate…'; fb.disabled = true; }
      else if (st === 'idle') { fi.textContent = '🎣'; ft.textContent = '¡Lanza!'; fm.textContent = s.msg || ''; fb.textContent = '🎣 LANZAR'; }
      else if (st === 'wait') { fi.textContent = '🤫'; ft.textContent = 'Esperando…'; fm.textContent = ''; fb.disabled = true; }
      else if (st === 'fight') {
        fi.textContent = '❗';
        ft.textContent = s.hits > 2 ? '¡¡ALGO GORDO!!' : '¡PICA!';
        fm.textContent = 'Toca cuando la aguja esté en verde';
        fb.textContent = '🎯 ¡YA!';
        fight = { zone: s.zone, speed: s.speed, need: s.hits, got: 0, t0: performance.now(), pos: 0 };
        bar.classList.remove('hidden');
        placeZone();
        C.vibrate([150, 60, 150]);
        raf = requestAnimationFrame(loop);
      }
    });
    C.onPub((p) => { if (p.over) { st = 'over'; fight = null; bar.classList.add('hidden'); fb.disabled = true; fi.textContent = '🏁'; ft.textContent = 'Fin de la pesca'; } });
  },
};
