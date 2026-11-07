import { rankPoints, esc, pick, rand, randInt, shuffle, avatarHtml, norm, lerp } from '../util.js';

const WORDS = ['RESACA', 'CUBATA', 'CUÑADO', 'CHUPITO', 'TEQUILA', 'KEBAB', 'MOJITO', 'SIESTA', 'GUIRI', 'PACHARÁN', 'SUEGRA', 'PATATA'];

export default {
  id: 'bomba',
  name: 'La Bomba',
  emoji: '💣',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Una bomba con mecha secreta va pasando de mano en mano. Para quitártela de encima tienes que superar una prueba absurda en el móvil y elegir a qué amigo se la endosas. A quien le explote, fuera.',
  say: 'Si tenéis la bomba, superad la prueba y pasádsela a alguien. A quien le explote, eliminado.',
  how: ['💣 Si te llega la bomba, haz la <b>prueba</b> que sale en el móvil', '👉 Luego <b>elige a quién</b> se la pasas (venganza permitida)', '💥 La mecha es secreta. A quien le explote, eliminado'],

  async host(H) {
    const n = H.players.length;
    let alive = H.players.map((p) => p.id);
    const out = [];
    const passes = {};
    let holder = null;
    let k = 0;
    let fuse = 1;
    let lit = 0;
    let live = false;

    const root = H.html(`
      <div class="bomba">
        <div class="bring" id="bring"></div>
        <div class="bcenter"><div class="bomb" id="bomb">💣</div><div class="bholder" id="bh"></div></div>
        <div class="binfo" id="binfo"></div>
      </div>`);
    const ring = root.querySelector('#bring');
    const bomb = root.querySelector('#bomb');
    const bh = root.querySelector('#bh');
    const info = root.querySelector('#binfo');

    const paintRing = () => {
      ring.innerHTML = H.players.map((p, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const dead = !alive.includes(p.id);
        return `<div class="bp ${p.id === holder ? 'hot' : ''} ${dead ? 'dead' : ''}" style="left:${50 + Math.cos(a) * 38}%;top:${55 + Math.sin(a) * 33}%">
          ${avatarHtml(p, 70)}<b>${esc(p.name)}</b>${dead ? '<i>💀</i>' : ''}</div>`;
      }).join('');
    };

    const give = (to, from) => {
      k++;
      holder = to;
      const p = H.player(to);
      const map = {};
      for (const pl of H.players) map[pl.id] = pl.id === to ? { hold: true, k, from: from ? H.player(from).name : null } : { hold: false, k };
      H.privMany(map);
      H.pub({ holder: to, alive });
      H.buzz(to, [100, 50, 100]);
      bh.innerHTML = `${avatarHtml(p, 90)}<div>¡La tiene <b>${esc(p.name)}</b>!</div>`;
      bh.style.setProperty('--c', p.color);
      paintRing();
    };

    H.on((pid, type, d) => {
      if (type !== 'pass' || !live || pid !== holder || d.k !== k) return;
      if (!alive.includes(d.to) || d.to === pid) return;
      passes[pid] = (passes[pid] || 0) + 1;
      H.sfx.whoosh();
      give(d.to, pid);
    });

    let nextTick = 0;
    H.loop((dt, time) => {
      if (!live) return;
      const prog = Math.min(1, (performance.now() - lit) / fuse);
      const interval = lerp(0.8, 0.12, prog * prog);
      if (time > nextTick) {
        nextTick = time + interval;
        (Math.floor(time / interval) % 2 ? H.sfx.tick : H.sfx.tock)();
        bomb.classList.remove('pulse');
        void bomb.offsetWidth;
        bomb.classList.add('pulse');
      }
      bomb.style.filter = `drop-shadow(0 0 ${10 + prog * 60}px rgba(255,${Math.round(180 - prog * 160)},0,.9))`;
    });

    const explosions = n >= 2 ? Math.min(n - 1, 3) : 1;
    for (let e = 0; e < explosions; e++) {
      paintRing();
      info.textContent = `Explosión ${e + 1} de ${explosions}`;
      bh.innerHTML = '';
      bomb.textContent = '💣';
      await H.wait(1500);
      fuse = rand(e === 0 ? 25000 : 18000, e === 0 ? 45000 : 35000);
      lit = performance.now();
      live = true;
      give(pick(alive), null);
      H.say(`Bomba para ${H.player(holder).name}.`);
      await H.wait(fuse);
      live = false;
      const victim = holder;
      const vp = H.player(victim);
      bomb.textContent = '💥';
      root.classList.add('shake');
      H.after(700, () => root.classList.remove('shake'));
      H.sfx.boom();
      H.buzz(victim, [800]);
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { hold: false, k: ++k, boom: p.id === victim }])));
      alive = alive.filter((id) => id !== victim);
      out.push(victim);
      holder = null;
      paintRing();
      bh.innerHTML = `${avatarHtml(vp, 90)}<div><b>${esc(vp.name)}</b> ha volado por los aires</div>`;
      H.say(pick([`Adiós, ${vp.name}.`, `${vp.name} ha reventado. Qué pena. Bueno, no.`, `Descanse en paz, ${vp.name}.`]));
      await H.wait(3500);
    }
    const groups = [alive, ...out.slice().reverse().map((id) => [id])].filter((g) => g.length);
    const top = Object.entries(passes).sort((a, b) => b[1] - a[1])[0];
    H.end(rankPoints(groups), top ? `Más rápido pasando el marrón: ${esc(H.player(top[0]).name)} (${top[1]} pases)` : '');
  },

  ctrl(C) {
    let alive = C.roster.map((p) => p.id);
    let k = -1;
    let task = null;
    let onMot = null;
    let onOri = null;
    C.motion((m) => onMot?.(m));
    C.orient((o) => onOri?.(o));
    const idle = (msg, icon = '😅') => C.html(`<div class="wait"><div class="big">${icon}</div><h2>${msg}</h2></div>`);
    idle('No tienes la bomba. De momento.');
    C.onPub((p) => { if (p.alive) alive = p.alive; });

    const choose = () => {
      const targets = C.roster.filter((p) => alive.includes(p.id) && p.id !== C.me.id);
      if (!targets.length) return idle('No hay nadie a quien pasársela. Reza.', '🙏');
      C.html(`<div class="bt"><h2>¿A quién se la endosas?</h2><div class="targets">${targets.map((p) => `
        <button class="tgt" data-id="${p.id}" style="--c:${p.color}">${avatarHtml(p, 48)}<b>${esc(p.name)}</b></button>`).join('')}</div></div>`);
      C.$$('.tgt').forEach((b) => C.tap(b, () => { C.send('pass', { k, to: b.dataset.id }); C.vibrate(50); idle('¡Pasada! Que sufra otro.', '😮‍💨'); }));
    };

    const tasks = {
      orden() {
        const nums = shuffle([1, 2, 3, 4, 5, 6]);
        let next = 1;
        C.html(`<div class="bt"><h2>💣 Pulsa del 1 al 6</h2><div class="g3">${nums.map((x) => `<button class="nb" data-n="${x}">${x}</button>`).join('')}</div></div>`);
        C.$$('.nb').forEach((b) => C.tap(b, () => {
          if (+b.dataset.n === next) { b.classList.add('ok'); next++; if (next > 6) choose(); }
          else { C.vibrate(80); next = 1; C.$$('.nb').forEach((x) => x.classList.remove('ok')); }
        }));
      },
      mates() {
        const a = randInt(6, 14), b = randInt(3, 9);
        const op = pick(['+', '×', '−']);
        const res = op === '+' ? a + b : op === '×' ? a * b : a - b;
        const opts = shuffle([res, res + pick([1, 2, 10]), res - pick([1, 3, 10])]);
        C.html(`<div class="bt"><h2>💣 ¿Cuánto es ${a} ${op} ${b}?</h2><div class="g1">${opts.map((x) => `<button class="nb" data-v="${x}">${x}</button>`).join('')}</div></div>`);
        C.$$('.nb').forEach((bt) => C.tap(bt, () => {
          if (+bt.dataset.v === res) choose();
          else { C.vibrate(200); bt.disabled = true; bt.textContent = '🤦'; }
        }));
      },
      agita() {
        let f = 0;
        const fb = !C.sensor.motionSeen;
        C.html(`<div class="bt"><h2>💣 ${fb ? '¡Toca sin parar!' : '¡Agita el móvil!'}</h2><div class="prog"><i id="pf"></i></div>${fb ? '<button class="act" id="tp">👆</button>' : ''}</div>`);
        const pf = C.$('#pf');
        const add = (v) => {
          if (task !== 'agita') return;
          f += v;
          pf.style.width = `${Math.min(100, f)}%`;
          if (f >= 100) { task = null; choose(); }
        };
        onMot = (m) => { if (task === 'agita' && m.mag > 6) add(m.mag * m.dt * 6); };
        if (fb) C.tap(C.$('#tp'), () => add(7));
      },
      escribe() {
        const w = pick(WORDS);
        C.html(`<div class="bt"><h2>💣 Escribe: <span class="hl">${w}</span></h2><input id="wi" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>`);
        const wi = C.$('#wi');
        wi.focus();
        wi.oninput = () => { if (norm(wi.value) === norm(w)) { wi.blur(); choose(); } };
      },
      pulsa() {
        let c = 15;
        C.html(`<div class="bt"><h2>💣 Pulsa 15 veces</h2><button class="act" id="pb">15</button></div>`);
        const pb = C.$('#pb');
        C.tap(pb, () => { c--; pb.textContent = c; C.vibrate(10); if (c <= 0) choose(); });
      },
      gira() {
        let flipped = false;
        C.html(`<div class="bt"><h2>💣 Pon el móvil <b>bocabajo</b> y vuelve a girarlo</h2><div class="big" id="gi">🔄</div></div>`);
        onOri = (o) => {
          if (task !== 'gira') return;
          if (!flipped && Math.abs(o.b) > 140) { flipped = true; C.vibrate(60); C.$('#gi').textContent = '👍 ¡Ahora dale la vuelta!'; }
          else if (flipped && Math.abs(o.b) < 50) { task = null; choose(); }
        };
      },
    };

    C.onPriv((s) => {
      if (s.boom) { task = null; return C.html('<div class="wait boom"><div class="big">💥</div><h2>Te ha explotado en la mano.</h2><p>Eliminado. Con honor, eso sí.</p></div>'); }
      if (s.k === k) return;
      k = s.k;
      onMot = onOri = null;
      if (!s.hold) { task = null; return idle(alive.includes(C.me.id) ? 'No tienes la bomba. De momento.' : 'Estás fuera. Mira y disfruta.', alive.includes(C.me.id) ? '😅' : '👻'); }
      C.vibrate([100, 50, 100]);
      const names = ['orden', 'mates', 'escribe', 'pulsa'];
      if (C.sensor.motionSeen) names.push('agita', 'agita');
      if (C.sensor.orientSeen) names.push('gira');
      task = pick(names);
      tasks[task]();
    });
  },
};
