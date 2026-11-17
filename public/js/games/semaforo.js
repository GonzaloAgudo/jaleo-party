import { rankScores, esc, rand, avatarHtml } from '../util.js';

const ROUNDS = 5;

export default {
  id: 'semaforo',
  name: 'Semáforo',
  emoji: '🚦',
  tag: 'vs',
  min: 1,
  desc: 'Salida de carreras: se encienden cinco luces rojas una a una y, cuando se apagan todas, ¡a correr! Toca la pantalla lo antes posible. Si sales antes de que se apaguen, salida nula y penalización.',
  say: 'Cuando se apaguen las cinco luces, tocad la pantalla. Si salís antes, penalización.',
  how: ['🔴 Se encienden 5 luces rojas, una cada segundo', '⚫ Cuando <b>se apagan todas</b>, toca la pantalla', '🚫 Si tocas antes: salida nula (−2)'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const best = {};
    const root = H.html(`
      <div class="semaf">
        <div class="sround" id="sr"></div>
        <div class="lights">${'<div class="lcol"><i></i><i></i></div>'.repeat(5)}</div>
        <div class="sres" id="sres"></div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    const cols = [...root.querySelectorAll('.lcol')];
    let taps = {};
    let cur = null;
    H.on((pid, type, d) => {
      if (type !== 'tap' || !cur || d.r !== cur.r || taps[pid]) return;
      taps[pid] = { t: Number(d.t) || H.now() };
      H.sfx.blip();
    });
    for (let r = 1; r <= ROUNDS; r++) {
      taps = {};
      $('#sr').textContent = `Salida ${r} de ${ROUNDS}`;
      $('#sres').innerHTML = '';
      cols.forEach((c) => c.classList.remove('on'));
      await H.wait(1500);
      const start = H.now() + 800;
      const outAt = start + 5000 + rand(200, 3000);
      cur = { r, outAt };
      H.pub({ r, start, armed: true });
      await H.wait(start - H.now());
      for (let i = 0; i < 5; i++) {
        cols[i].classList.add('on');
        H.sfx.count();
        await H.wait(1000);
      }
      await H.wait(Math.max(0, outAt - H.now()));
      cols.forEach((c) => c.classList.remove('on'));
      await H.waitUntil(2500, (done) => {
        H.every(80, () => { if (H.players.every((p) => taps[p.id] || !H.online(p.id))) done(); });
      });
      cur = null;
      const res = H.players.map((p) => {
        const t = taps[p.id]?.t;
        return { p, rt: t === undefined ? null : t - outAt };
      });
      const valid = res.filter((x) => x.rt !== null && x.rt >= 0).sort((a, b) => a.rt - b.rt);
      valid.forEach((x, i) => {
        score[x.p.id] += [3, 2, 1][i] || 0;
        if (best[x.p.id] === undefined || x.rt < best[x.p.id]) best[x.p.id] = x.rt;
      });
      res.filter((x) => x.rt !== null && x.rt < 0).forEach((x) => { score[x.p.id] -= 2; });
      $('#sres').innerHTML = res.sort((a, b) => (a.rt === null) - (b.rt === null) || (a.rt < 0) - (b.rt < 0) || a.rt - b.rt).map((x) => `
        <div class="cr ${x.rt !== null && x.rt >= 0 && x === valid[0] ? 'ok' : ''}">${avatarHtml(x.p, 36)}<b>${esc(x.p.name)}</b>
        <span>${x.rt === null ? '💤' : x.rt < 0 ? '🚫 nula' : `${(x.rt / 1000).toFixed(3)} s`}</span></div>`).join('');
      H.pub({ r, armed: false, res: Object.fromEntries(res.map((x) => [x.p.id, x.rt === null ? null : Math.round(x.rt)])) });
      if (valid[0]) H.say(`${valid[0].p.name}, ${(valid[0].rt / 1000).toFixed(2).replace('.', ',')} segundos.`);
      await H.wait(3500);
    }
    const fast = Object.entries(best).sort((a, b) => a[1] - b[1])[0];
    H.end(rankScores(score), fast ? `Salida más rápida: ${esc(H.player(fast[0]).name)} con ${(fast[1] / 1000).toFixed(3)} s` : '');
  },

  ctrl(C) {
    C.html('<div class="tapzone" id="tz"><div class="big" id="ti">🚦</div><h2 id="tt">Mira el semáforo</h2><p id="tp">Toca cuando se apaguen las luces</p></div>');
    const tz = C.$('#tz'), ti = C.$('#ti'), tt = C.$('#tt'), tp = C.$('#tp');
    let r = 0;
    let armed = false;
    let tapped = false;
    C.tap(tz, () => {
      if (!armed || tapped) return;
      tapped = true;
      C.send('tap', { r, t: C.now() });
      C.vibrate(60);
      ti.textContent = '🏎️';
      tt.textContent = '¡Salida!';
      tz.classList.add('done');
    });
    C.onPub((p) => {
      if (p.r !== r) { r = p.r; tapped = false; tz.classList.remove('done'); ti.textContent = '🚦'; tt.textContent = 'Atento…'; tp.textContent = 'Toca cuando se apaguen las luces'; }
      armed = !!p.armed;
      if (p.res) {
        const v = p.res[C.me.id];
        ti.textContent = v === null ? '💤' : v < 0 ? '🚫' : '⏱️';
        tt.textContent = v === null ? 'Ni has salido' : v < 0 ? 'Salida nula' : `${(v / 1000).toFixed(3)} s`;
        tp.textContent = '';
      }
    });
  },
};
