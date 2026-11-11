import { rankScores, esc, avatarHtml } from '../util.js';

const ROUNDS = [
  { target: 10, visible: 3 },
  { target: 7, visible: 2 },
  { target: 15, visible: 3 },
  { target: 12, visible: 0 },
];

export default {
  id: 'reloj',
  name: 'Reloj Interno',
  emoji: '⏱️',
  tag: 'vs',
  min: 1,
  desc: 'Arranca un cronómetro y a los pocos segundos se apaga. Tú sigues contando de cabeza y pulsas cuando creas que ha llegado al número exacto. El que más se acerque gana. Contar en voz alta para despistar a los demás está permitido.',
  say: 'Parad el cronómetro en el segundo exacto. Se apaga enseguida, así que contad de cabeza.',
  how: ['⏱️ El crono se ve unos segundos y luego <b>desaparece</b>', '✋ Pulsa <b>¡PARA!</b> cuando creas que llega al número', '🎯 El más cercano gana la ronda · 4 rondas (la última, a ciegas del todo)'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const root = H.html('<div class="reloj"><div class="rtarget" id="rt"></div><div class="rclock" id="rc">0.00</div><div class="rres" id="rr"></div></div>');
    const $ = (s) => root.querySelector(s);
    let stops = {};
    let cur = null;
    H.on((pid, type, d) => {
      if (type !== 'stop' || !cur || d.r !== cur.r || stops[pid] !== undefined) return;
      stops[pid] = Math.max(0, (Number(d.t) || H.now()) - cur.start);
      H.sfx.blip();
    });
    for (let i = 0; i < ROUNDS.length; i++) {
      const R = ROUNDS[i];
      stops = {};
      $('#rr').innerHTML = '';
      $('#rt').innerHTML = `Ronda ${i + 1} · Para en <b>${R.target}</b> segundos${R.visible ? '' : ' · 🙈 a ciegas'}`;
      $('#rc').textContent = R.visible ? '0.00' : '🙈';
      H.say(`Parad en ${R.target} segundos.`);
      await H.wait(2500);
      await H.countdown();
      const start = H.now();
      cur = { r: i + 1, start };
      H.pub({ r: i + 1, start, go: true });
      const limit = (R.target + 6) * 1000;
      await H.waitUntil(limit, (done) => {
        const iv = H.every(30, () => {
          const el = (H.now() - start) / 1000;
          $('#rc').textContent = el < R.visible ? el.toFixed(2) : '???';
          $('#rc').classList.toggle('hidden-t', el >= R.visible);
          if (H.players.every((p) => stops[p.id] !== undefined || !H.online(p.id))) { clearInterval(iv); done(); }
        });
      });
      cur = null;
      H.pub({ r: i + 1, go: false });
      const res = H.players.map((p) => ({ p, t: stops[p.id], d: stops[p.id] === undefined ? 1e9 : Math.abs(stops[p.id] - R.target * 1000) }))
        .sort((a, b) => a.d - b.d);
      res.forEach((x, k) => { if (x.t !== undefined) score[x.p.id] += [3, 2, 1][k] || 0; });
      $('#rc').textContent = `${R.target}.00`;
      $('#rc').classList.remove('hidden-t');
      $('#rr').innerHTML = res.map((x, k) => `
        <div class="cr ${k === 0 ? 'ok' : ''}">${avatarHtml(x.p, 40)}<b>${esc(x.p.name)}</b>
        <span>${x.t === undefined ? '—' : (x.t / 1000).toFixed(2)}</span><i>${x.t === undefined ? 'ni ha pulsado' : `${x.t > R.target * 1000 ? '+' : '−'}${(x.d / 1000).toFixed(2)}`}</i></div>`).join('');
      H.pub({ r: i + 1, go: false, res: Object.fromEntries(res.map((x) => [x.p.id, x.t ?? null])) });
      if (res[0]?.t !== undefined && res[0].d < 50) { H.sfx.fanfare(); H.say(`¡${res[0].p.name} lo ha clavado!`); }
      else H.sfx.good();
      await H.wait(5000);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    C.html('<div class="ava"><div class="avm" id="rm">Espera…</div><button class="cashbtn" id="rs" disabled>✋<br>¡PARA!</button><p id="rp"></p></div>');
    const rm = C.$('#rm'), rs = C.$('#rs'), rp = C.$('#rp');
    let r = 0;
    let stopped = false;
    C.tap(rs, () => {
      if (stopped || rs.disabled) return;
      stopped = true;
      rs.disabled = true;
      C.send('stop', { r, t: C.now() });
      C.vibrate(60);
      rm.textContent = '✋ Parado';
    });
    C.onPub((p) => {
      if (p.r !== r) { r = p.r; stopped = false; rp.textContent = ''; }
      if (p.go && !stopped) { rs.disabled = false; rm.textContent = 'Cuenta… 🤫'; }
      if (!p.go) rs.disabled = true;
      if (p.res) {
        const t = p.res[C.me.id];
        rm.textContent = t == null ? '😴' : `${(t / 1000).toFixed(2)} s`;
        rp.textContent = t == null ? 'No has pulsado' : 'Tu tiempo';
      }
    });
  },
};
