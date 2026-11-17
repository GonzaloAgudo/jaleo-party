import { rankPoints, esc, randInt, avatarHtml } from '../util.js';

const MAX_ROUNDS = 10;

export default {
  id: 'trile',
  name: 'El Trile',
  emoji: '🥤',
  tag: 'vs',
  min: 1,
  desc: 'El trilero esconde la bolita bajo un vaso y los mezcla a toda velocidad. Elige en tu móvil dónde está. Si fallas, a la calle. Cada ronda más vasos y más rápido. El último que quede con los ojos abiertos gana.',
  say: 'Seguid la bolita. Cuando paren los vasos, elegid en el móvil. Si falláis, eliminados.',
  how: ['👀 Sigue el vaso que tiene la <b>bolita</b>', '👆 Cuando paren, <b>elige el vaso</b> en el móvil', '💀 Si fallas, fuera · cada ronda más vasos y más rápido'],

  async host(H) {
    let alive = H.players.map((p) => p.id);
    const out = [];
    const root = H.html('<div class="trile"><div class="cq" id="tq"></div><div class="table" id="tb"></div><div class="tres" id="tr"></div></div>');
    const $ = (s) => root.querySelector(s);
    let picks = {};
    let open = false;
    let r = 0;
    H.on((pid, type, d) => {
      if (type !== 'pick' || !open || d.r !== r || picks[pid] !== undefined || !alive.includes(pid)) return;
      picks[pid] = d.i;
      H.sfx.blip();
    });
    for (r = 1; r <= MAX_ROUNDS; r++) {
      const k = r <= 3 ? 3 : r <= 6 ? 4 : 5;
      const swaps = 4 + r * 2;
      const dur = Math.max(170, 520 - r * 40);
      picks = {};
      $('#tr').innerHTML = '';
      $('#tq').textContent = `Ronda ${r} · ${k} vasos`;
      const tb = $('#tb');
      const W = Math.min(innerWidth * 0.9, k * 210);
      const slotX = (i) => (W / k) * i + W / k / 2;
      tb.style.width = `${W}px`;
      // slots[cup] = posición actual; el vaso 0 es el que tiene la bolita.
      const slots = [...Array(k).keys()];
      const ballCup = 0;
      const start = randInt(0, k - 1);
      [slots[0], slots[start]] = [slots[start], slots[0]];
      tb.innerHTML = slots.map((s, cup) => `<div class="cup" id="cup${cup}" style="left:${slotX(s)}px"><span>🥤</span>${cup === ballCup ? '<b class="ball">⚪</b>' : ''}</div>`).join('');
      const cupEl = (cup) => $(`#cup${cup}`);
      H.pub({ r, k, ph: 'watch', alive });
      await H.wait(600);
      cupEl(ballCup).classList.add('lift');
      H.say(r === 1 ? 'Aquí está la bolita.' : 'Atentos.');
      await H.wait(1400);
      cupEl(ballCup).classList.remove('lift');
      await H.wait(700);
      for (let s = 0; s < swaps; s++) {
        const a = randInt(0, k - 1);
        let b = randInt(0, k - 2);
        if (b >= a) b++;
        const ca = slots.indexOf(a), cb = slots.indexOf(b);
        slots[ca] = b;
        slots[cb] = a;
        for (const [cup, dir] of [[ca, -1], [cb, 1]]) {
          const e = cupEl(cup);
          e.style.transition = `left ${dur}ms ease-in-out, transform ${dur}ms ease-in-out`;
          e.style.left = `${slotX(slots[cup])}px`;
          e.style.transform = `translateY(${dir * 30}px)`;
        }
        H.sfx.whoosh();
        await H.wait(dur);
        cupEl(ca).style.transform = cupEl(cb).style.transform = '';
        await H.wait(40);
      }
      open = true;
      H.pub({ r, k, ph: 'pick', alive });
      $('#tq').textContent = '¿Dónde está la bolita? Elige en el móvil';
      await H.waitUntil(12000, (done) => {
        H.every(150, () => { if (alive.every((id) => picks[id] !== undefined || !H.online(id))) done(); });
      });
      open = false;
      const right = slots[ballCup];
      for (let cup = 0; cup < k; cup++) cupEl(cup).classList.add('lift');
      const winners = alive.filter((id) => picks[id] === right);
      const losers = alive.filter((id) => picks[id] !== right);
      $('#tr').innerHTML = alive.map((id) => { const p = H.player(id); return `<span class="schip ${picks[id] === right ? 'ok' : 'bad'}">${avatarHtml(p, 30)}<b>${esc(p.name)}</b><i>${picks[id] === undefined ? '💤' : `vaso ${picks[id] + 1}`}</i></span>`; }).join('');
      H.pub({ r, k, ph: 'reveal', right, alive });
      if (winners.length && losers.length) {
        H.sfx.bad();
        losers.forEach((id) => { out.push(id); H.buzz(id, 400); });
        alive = winners;
        H.say(losers.length === 1 ? `${H.player(losers[0]).name}, fuera.` : 'Unos cuantos menos.');
      } else if (!winners.length) { H.say('Nadie. El trilero gana otra vez. Nadie se va.'); H.sfx.sad(); }
      else H.sfx.good();
      await H.wait(3500);
      if (H.players.length > 1 && alive.length <= 1) break;
    }
    H.pub({ ph: 'over' });
    if (alive.length === 1 && H.players.length > 1) { H.banner(`👁️ ${esc(H.player(alive[0]).name)}: ojo de halcón`, 2000); await H.wait(2000); }
    H.end(rankPoints([alive, ...out.slice().reverse().map((id) => [id])].filter((g) => g.length)));
  },

  ctrl(C) {
    C.html('<div class="trilec"><h3 id="th">Mira la tele 👀</h3><div class="cups" id="cs"></div></div>');
    const th = C.$('#th'), cs = C.$('#cs');
    let r = 0;
    let chose = false;
    C.onPub((p) => {
      if (!p.ph) return;
      const inGame = (p.alive || []).includes(C.me.id);
      if (p.r !== r) { r = p.r; chose = false; }
      if (p.ph === 'watch') { th.textContent = inGame ? '👀 Sigue la bolita…' : '👻 Estás fuera. Mira y sufre.'; cs.innerHTML = ''; }
      if (p.ph === 'pick' && inGame && !chose) {
        th.textContent = '¿Dónde está?';
        cs.innerHTML = Array.from({ length: p.k }, (_, i) => `<button data-i="${i}">🥤<b>${i + 1}</b></button>`).join('');
        C.$$('#cs button').forEach((b) => C.tap(b, () => {
          if (chose) return;
          chose = true;
          b.classList.add('picked');
          C.send('pick', { r, i: +b.dataset.i });
          C.vibrate(30);
          th.textContent = '🤞 Elegido';
        }));
      }
      if (p.ph === 'reveal') {
        const b = cs.querySelector(`[data-i="${p.right}"]`);
        if (b) b.classList.add('right');
        th.textContent = inGame ? `Estaba en el ${p.right + 1}` : th.textContent;
      }
      if (p.ph === 'over') th.textContent = '🏁 Fin';
    });
  },
};
