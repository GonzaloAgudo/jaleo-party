import { drawAvatar, rankScores, esc, rand, clamp, pick } from '../util.js';

const FISH = [
  { id: 'bota', e: '👢', n: 'una bota vieja', pts: 1, diff: 0.5, w: 12 },
  { id: 'calzon', e: '🩲', n: 'unos calzoncillos (de alguien)', pts: 2, diff: 0.6, w: 8 },
  { id: 'sardina', e: '🐟', n: 'una sardina', pts: 3, diff: 0.7, w: 14 },
  { id: 'birra', e: '🍺', n: 'una birra, aún fría', pts: 4, diff: 0.6, w: 6 },
  { id: 'dorada', e: '🐠', n: 'una dorada', pts: 5, diff: 1, w: 10 },
  { id: 'pulpo', e: '🐙', n: 'un pulpo', pts: 7, diff: 1.3, w: 6 },
  { id: 'movil', e: '📱', n: 'un móvil perdido', pts: 8, diff: 0.8, w: 4 },
  { id: 'ex', e: '💔', n: 'a tu ex (devuélvelo)', pts: -3, diff: 0.7, w: 4 },
  { id: 'tiburon', e: '🦈', n: '¡UN TIBURÓN!', pts: 12, diff: 1.8, w: 3, far: 0.55 },
  { id: 'sirena', e: '🧜', n: 'una sirena con resaca', pts: 15, diff: 2, w: 1.2, far: 0.7 },
];
const F = Object.fromEntries(FISH.map((f) => [f.id, f]));
const LIMIT = 80;

export default {
  id: 'pesca',
  name: 'La Pesca',
  emoji: '🎣',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Concurso de pesca en un pantano sospechoso. Lanza la caña con un tirón del móvil, espera a que piquen y engancha de golpe. Luego recoge girando la muñeca, pero suelta cuando el pez tire o se romperá el sedal. Cuanto más lejos lances, más gordo el bicho.',
  say: 'Lanzad la caña con un tirón, enganchad cuando pique y recoged girando el móvil. Si el pez tira, no recojáis.',
  how: ['🎣 <b>Tirón hacia delante</b> para lanzar (más fuerte = más lejos)', '❗ Cuando vibre y ponga <b>¡PICA!</b>: tirón hacia arriba', '🌀 Recoge <b>girando el móvil</b> en círculos · si pone <b>¡TIRA!</b>, para'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const bag = Object.fromEntries(H.players.map((p) => [p.id, []]));
    const st = Object.fromEntries(H.players.map((p) => [p.id, { s: 'idle', k: 0, dist: 0, biteT: null, fish: null, fly: null }]));
    let t = 0;
    let running = false;

    const toIdle = (id, msg) => {
      const s = st[id];
      s.s = 'idle';
      s.k++;
      H.priv(id, { st: 'idle', k: s.k, msg: msg || '' });
    };
    const pickFish = (dist) => {
      const pool = FISH.filter((f) => !f.far || dist >= f.far);
      const weights = pool.map((f) => f.w * (1 + dist * f.diff * 1.5));
      let x = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < pool.length; i++) { x -= weights[i]; if (x <= 0) return pool[i]; }
      return pool[0];
    };

    H.on((pid, type, d) => {
      const s = st[pid];
      if (!s || !running) return;
      if (type === 'cast' && s.s === 'idle') {
        s.s = 'wait';
        s.dist = clamp(Number(d.p) || 0.5, 0.15, 1);
        s.biteT = t + rand(2.5, 7);
        s.k++;
        H.priv(pid, { st: 'wait', k: s.k });
        H.sfx.whoosh();
      } else if (type === 'hook' && s.s === 'bite' && d.k === s.k) {
        s.s = 'reel';
        s.fish = pickFish(s.dist);
        s.k++;
        H.priv(pid, { st: 'reel', k: s.k, diff: s.fish.diff });
        H.sfx.blip();
      } else if (type === 'land' && s.s === 'reel' && d.k === s.k) {
        const f = s.fish;
        score[pid] += f.pts;
        bag[pid].push(f.e);
        s.fly = { e: f.e, life: 1.4 };
        H.sfx[f.pts >= 10 ? 'fanfare' : f.pts < 0 ? 'bad' : 'coin']();
        H.banner(`${esc(H.player(pid).name)} ha pescado ${f.e} ${f.n} (${f.pts > 0 ? '+' : ''}${f.pts})`, 1800, 'small');
        if (f.pts >= 10) H.say(`${H.player(pid).name} ha pescado ${f.n.replace(/[¡!]/g, '')}.`);
        toIdle(pid, `${f.e} ¡${f.n}! (${f.pts > 0 ? '+' : ''}${f.pts})`);
      } else if (type === 'snap' && s.s === 'reel' && d.k === s.k) {
        H.sfx.bad();
        toIdle(pid, '💔 Se ha roto el sedal. Era ' + s.fish.n + '.');
      }
    });

    H.loop((dt, time) => {
      if (running) {
        t += dt;
        for (const [id, s] of Object.entries(st)) {
          if (s.s === 'wait' && t >= s.biteT) {
            s.s = 'bite';
            s.k++;
            s.biteEnd = t + 2.3;
            H.priv(id, { st: 'bite', k: s.k });
            H.buzz(id, [200, 80, 200, 80, 200]);
          } else if (s.s === 'bite' && t >= s.biteEnd) {
            toIdle(id, '🐟 Se ha escapado. Hay que ser más rápido.');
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
      H.players.forEach((p, i) => {
        const s = st[p.id];
        const x = (W / (n + 1)) * (i + 1);
        const shoreY = Hh - 90;
        const by = shoreY - s.dist * (Hh - sky - 180) - 40;
        if (s.s !== 'idle') {
          let bob = Math.sin(time * 3 + i) * 3;
          if (s.s === 'bite') bob = Math.sin(time * 30) * 10;
          if (s.s === 'reel') {
            const inp = H.input(p.id);
            bob = Math.sin(time * 20) * 4;
            const prog = clamp((Number(inp.p) || 0) / 100, 0, 1);
            const tension = clamp((Number(inp.t) || 0) / 100, 0, 1);
            const ry = by + (shoreY - by) * prog;
            ctx.strokeStyle = `rgb(255,${Math.round(255 - tension * 200)},${Math.round(255 - tension * 200)})`;
            ctx.lineWidth = 2 + tension * 3;
            ctx.beginPath(); ctx.moveTo(x, shoreY); ctx.lineTo(x, ry); ctx.stroke();
            ctx.font = '40px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('❓', x + bob, ry);
          } else {
            ctx.strokeStyle = 'rgba(255,255,255,.7)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(x, shoreY); ctx.quadraticCurveTo(x + 40, (shoreY + by) / 2, x, by + bob); ctx.stroke();
            ctx.fillStyle = '#ff3b3b';
            ctx.beginPath(); ctx.arc(x, by + bob, 10, 0, 7); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(x, by + bob - 5, 6, Math.PI, 0); ctx.fill();
            if (s.s === 'bite') {
              ctx.strokeStyle = 'rgba(255,255,255,.6)';
              for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(x, by, ((time * 60 + k * 15) % 45), 0, 7); ctx.stroke(); }
              ctx.font = '700 28px Bungee, sans-serif';
              ctx.fillStyle = '#ffd500';
              ctx.textAlign = 'center';
              ctx.fillText('¡PICA!', x, by - 30);
            }
          }
        }
        if (s.fly) {
          s.fly.life -= dt;
          ctx.font = `${60 + (1.4 - s.fly.life) * 40}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(s.fly.e, x, shoreY - 40 - (1.4 - s.fly.life) * 120);
          if (s.fly.life <= 0) s.fly = null;
        }
        drawAvatar(ctx, p, x, Hh - 40, 24, { glow: 6 });
        ctx.font = '700 18px Rubik, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(`${p.name} · ${score[p.id]}`, x, Hh - 4);
        ctx.font = '22px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
        ctx.fillText(bag[p.id].slice(-6).join(''), x, Hh - 80);
      });
      ctx.fillStyle = '#3a2410';
      ctx.font = '700 28px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(running ? `⏱ ${Math.max(0, Math.ceil(LIMIT - t))}` : '🎣 LA PESCA', W / 2, 52);
    });

    H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { st: 'off', k: 0 }])));
    await H.wait(800);
    await H.countdown();
    running = true;
    H.players.forEach((p) => toIdle(p.id));
  },

  ctrl(C) {
    C.html(`
      <div class="fish">
        <div class="big" id="fi">🎣</div>
        <h2 id="ft">Espera…</h2>
        <p id="fm"></p>
        <div class="fbars hidden" id="fbars">
          <label>Recogido</label><div class="prog"><i id="fp"></i></div>
          <label>Tensión del sedal</label><div class="prog tens"><i id="fq"></i></div>
        </div>
        <button class="act hidden" id="fb">🎣 LANZAR</button>
      </div>`);
    const fi = C.$('#fi'), ft = C.$('#ft'), fm = C.$('#fm'), fb = C.$('#fb'), bars = C.$('#fbars');
    let st = 'off';
    let k = 0;
    let castPeak = 0;
    let castT = null;
    let prog = 0, tens = 0, need = 100, pullUntil = 0, nextPull = 0;
    const sensors = () => C.sensor.motionSeen;
    const show = (icon, title, msg = '', btn = '') => {
      fi.textContent = icon;
      ft.textContent = title;
      fm.textContent = msg;
      fb.classList.toggle('hidden', !btn);
      fb.textContent = btn;
      bars.classList.toggle('hidden', st !== 'reel');
    };
    const cast = (power) => { if (st !== 'idle') return; st = 'casting'; C.send('cast', { k, p: +power.toFixed(2) }); C.vibrate(60); };
    const hook = () => { if (st !== 'bite') return; st = 'hooking'; C.send('hook', { k }); C.vibrate(80); };
    const reel = (amount) => {
      if (st !== 'reel') return;
      const pulling = performance.now() < pullUntil;
      if (pulling) tens += amount * 3.5;
      else prog += amount;
      C.$('#fp').style.width = `${Math.min(100, (prog / need) * 100)}%`;
      if (prog >= need) { st = 'done'; C.send('land', { k }); C.vibrate([60, 40, 60]); }
      else if (tens >= 100) { st = 'done'; C.send('snap', { k }); C.vibrate(400); }
    };
    C.every(100, () => {
      if (st !== 'reel') return;
      const now = performance.now();
      if (now > nextPull && now > pullUntil) {
        pullUntil = now + rand(700, 1500);
        nextPull = pullUntil + rand(1200, 2800);
      }
      const pulling = now < pullUntil;
      tens = Math.max(0, tens - (pulling ? 0 : 3));
      C.$('#fq').style.width = `${Math.min(100, tens)}%`;
      ft.textContent = pulling ? '🐟 ¡TIRA! ¡NO RECOJAS!' : '🌀 ¡RECOGE!';
      ft.className = pulling ? 'pull' : '';
      if (pulling) C.vibrate(60);
      C.input({ p: Math.round((prog / need) * 100), t: Math.round(tens) });
    });
    C.motion((m) => {
      if (st === 'idle' && m.mag > 11) {
        if (castT === null) { castT = performance.now(); castPeak = m.mag; C.after(250, () => { cast(clamp((castPeak - 10) / 22, 0.15, 1)); castT = null; }); }
        else castPeak = Math.max(castPeak, m.mag);
      } else if (st === 'bite' && m.mag > 11) hook();
      else if (st === 'reel') reel((m.rot / 22) * m.dt + Math.max(0, m.mag - 4) * m.dt * 0.4);
    });
    C.tap(fb, () => {
      if (st === 'idle') cast(rand(0.3, 0.9));
      else if (st === 'bite') hook();
      else if (st === 'reel') reel(5);
    });
    C.onPriv((s) => {
      if (s.k === undefined || s.k === k && s.st === st) return;
      k = s.k;
      st = s.st;
      if (st === 'off') show('🎣', 'Prepárate…');
      else if (st === 'idle') show('🎣', '¡Lanza la caña!', s.msg || (sensors() ? 'Tirón del móvil hacia delante, como una caña' : ''), sensors() ? '' : '🎣 LANZAR');
      else if (st === 'wait') show('🤫', 'Esperando a que piquen…', 'Quieto. Que no se asusten.');
      else if (st === 'bite') { show('❗', '¡¡PICA!!', sensors() ? '¡Tirón hacia arriba YA!' : '', sensors() ? '' : '❗ ENGANCHAR'); C.vibrate([200, 80, 200]); }
      else if (st === 'reel') {
        prog = 0; tens = 0; need = 100 * (s.diff || 1);
        pullUntil = 0; nextPull = performance.now() + rand(800, 1600);
        show('🌀', '🌀 ¡RECOGE!', sensors() ? 'Gira el móvil en círculos como un carrete' : '', sensors() ? '' : '🌀 RECOGER');
        bars.classList.remove('hidden');
      }
    });
    C.onPub((p) => { if (p.over) { st = 'over'; show('🏁', 'Fin de la pesca', ''); } });
  },
};
