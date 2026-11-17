import { rankScores, esc, pick, rand, shuffle, avatarHtml } from '../util.js';

const PEOPLE = ['🧔', '👩', '👨‍🦲', '🧓', '👱', '👩‍🦰', '🧑‍🦱', '👵'];
const SPECIAL = ['🤡', '🧛', '🥷', '🤠'];
const ROUNDS = [
  { q: '¿Cuánta gente ha ENTRADO?', exits: false, n: [9, 13], gap: 0.55 },
  { q: '¿Cuántos quedan DENTRO?', exits: true, n: [10, 14], gap: 0.5 },
  { q: '¿Cuántos {s} han entrado?', exits: false, n: [14, 18], gap: 0.38, special: true },
  { q: '¿Cuántos quedan DENTRO?', exits: true, n: [14, 18], gap: 0.33 },
];

export default {
  id: 'portero',
  name: 'El Portero',
  emoji: '🚪',
  tag: 'vs',
  min: 1,
  desc: 'Eres el portero de la discoteca y se te ha roto el contador. Mira quién entra y quién sale y luego di cuántos hay. Cada vez entra más gente, más rápido y más rara. Acertar exacto da más puntos.',
  say: 'Contad la gente que entra y sale de la discoteca. Al final, decid el número en el móvil.',
  how: ['👀 Cuenta la gente que <b>entra</b> (y la que <b>sale</b>, si te lo piden)', '🔢 Puedes ir contando con <b>+1</b> mientras miras, y al final envías', '🎯 Exacto: +3 · a uno: +2 · a dos: +1'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    let walkers = [];
    let question = '';
    let answers = {};
    let open = false;
    let round = 0;
    H.on((pid, type, d) => {
      if (type !== 'count' || !open || d.r !== round || answers[pid] !== undefined) return;
      answers[pid] = Math.max(0, Math.min(99, Math.round(Number(d.n) || 0)));
      H.sfx.blip();
    });
    H.loop((dt, time) => {
      const W = c.W, Hh = c.H;
      ctx.fillStyle = '#120b1f';
      ctx.fillRect(0, 0, W, Hh);
      const ground = Hh * 0.72;
      ctx.fillStyle = '#2a1d3d';
      ctx.fillRect(W / 2 - 160, ground - 300, 320, 300);
      ctx.fillStyle = '#05030a';
      ctx.fillRect(W / 2 - 60, ground - 170, 120, 170);
      ctx.fillStyle = `rgba(255,${60 + Math.sin(time * 5) * 40},180,1)`;
      ctx.font = '400 34px Bungee, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#ff3cb4';
      ctx.shadowBlur = 24;
      ctx.fillText('DISCO JALEO', W / 2, ground - 240);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#3b2b1a';
      ctx.fillRect(0, ground, W, Hh - ground);
      for (const w of walkers) {
        w.x += w.v * dt;
        const done = w.v > 0 ? w.x >= w.to : w.x <= w.to;
        if (done) w.gone = true;
        if (w.gone || w.x < -60 || w.x > W + 60) continue;
        ctx.font = '64px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
        ctx.fillText(w.e, w.x, ground - 34 - Math.abs(Math.sin(time * 9 + w.ph)) * 10);
      }
      walkers = walkers.filter((w) => !w.gone);
      ctx.font = '700 34px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(question, W / 2, 60);
    });
    for (round = 1; round <= ROUNDS.length; round++) {
      const R = ROUNDS[round - 1];
      const special = R.special ? pick(SPECIAL) : null;
      question = R.q.replace('{s}', special || '');
      answers = {};
      H.pub({ r: round, ph: 'watch', q: question });
      H.banner(`Ronda ${round}`, 1200);
      H.say(question.replace(/[¿?]/g, ''));
      await H.wait(2200);
      const n = Math.round(rand(R.n[0], R.n[1]));
      let inside = 0, entered = 0, specials = 0;
      const W = c.W;
      for (let k = 0; k < n; k++) {
        const exit = R.exits && inside > 2 && Math.random() < 0.35;
        if (exit) {
          inside--;
          walkers.push({ e: pick(PEOPLE), x: W / 2, to: W + 80, v: rand(380, 560), ph: rand(0, 6) });
        } else {
          const isSpecial = special && Math.random() < 0.4;
          const e = isSpecial ? special : pick(R.special ? [...PEOPLE, ...SPECIAL.filter((s) => s !== special)] : PEOPLE);
          if (isSpecial) specials++;
          inside++;
          entered++;
          walkers.push({ e, x: -60, to: W / 2, v: rand(380, 620), ph: rand(0, 6) });
        }
        await H.wait(rand(R.gap * 600, R.gap * 1400));
      }
      await H.wait(2200);
      const truth = special ? specials : R.exits ? inside : entered;
      open = true;
      H.pub({ r: round, ph: 'answer', q: question });
      question = '🔢 ¡Marca tu número en el móvil!';
      await H.waitUntil(15000, (done) => {
        const iv = H.every(150, () => { if (H.players.every((p) => answers[p.id] !== undefined || !H.online(p.id))) { clearInterval(iv); done(); } });
      });
      open = false;
      question = `Eran ${truth}`;
      H.pub({ r: round, ph: 'reveal', truth });
      const res = H.players.map((p) => ({ p, a: answers[p.id], d: answers[p.id] === undefined ? 99 : Math.abs(answers[p.id] - truth) }));
      for (const x of res) score[x.p.id] += x.d === 0 ? 3 : x.d === 1 ? 2 : x.d === 2 ? 1 : 0;
      const box = H.html(`<div class="cntres">${shuffle(res).sort((a, b) => a.d - b.d).map((x) => `
        <div class="cr ${x.d === 0 ? 'ok' : x.d <= 2 ? 'near' : ''}">${avatarHtml(x.p, 40)}<b>${esc(x.p.name)}</b><span>${x.a ?? '—'}</span></div>`).join('')}</div>`);
      H.sfx[res.some((x) => x.d === 0) ? 'good' : 'bad']();
      H.say(`Eran ${truth}.`);
      await H.wait(4500);
      box.remove();
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    C.html(`
      <div class="cntc">
        <h3 id="cq">Mira la tele 👀</h3>
        <div class="cnum" id="cn">0</div>
        <div class="cbtns"><button data-d="-5">−5</button><button data-d="-1">−1</button><button data-d="1">+1</button><button data-d="5">+5</button></div>
        <button class="act" id="cgo" disabled>Enviar</button>
      </div>`);
    let n = 0;
    let r = 0;
    let open = false;
    let editable = false;
    const cn = C.$('#cn'), go = C.$('#cgo');
    C.$$('.cbtns button').forEach((b) => C.tap(b, () => {
      if (!editable) return;
      n = Math.max(0, Math.min(99, n + Number(b.dataset.d)));
      cn.textContent = n;
      C.vibrate(10);
    }));
    C.tap(go, () => {
      if (!open) return;
      open = false;
      editable = false;
      go.disabled = true;
      go.textContent = '✅ Enviado';
      C.send('count', { r, n });
      C.vibrate(40);
    });
    C.onPub((p) => {
      if (p.r !== r) { r = p.r; n = 0; cn.textContent = '0'; }
      C.$('#cq').textContent = p.ph === 'reveal' ? `Eran ${p.truth} · tú: ${n}` : p.q || 'Mira la tele 👀';
      if (p.ph === 'answer' && go.textContent !== '✅ Enviado') { open = true; editable = true; go.disabled = false; }
      if (p.ph === 'watch') { open = false; editable = true; go.disabled = true; go.textContent = 'Enviar'; }
      if (p.ph === 'reveal') editable = false;
    });
  },
};
