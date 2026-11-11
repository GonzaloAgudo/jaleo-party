import { drawAvatar, rankScores, esc, pick } from '../util.js';

const ROUNDS = 6;
const K = 0.11; // velocidad a la que crece el multiplicador
const multAt = (ms) => Math.exp(K * Math.max(0, ms) / 1000);

export default {
  id: 'avaricia',
  name: 'La Avaricia',
  emoji: '🚀',
  tag: 'vs',
  min: 1,
  desc: 'Todos apostáis 100 a un cohete que sube y sube multiplicando la apuesta… hasta que explota. Salta en paracaídas a tiempo para cobrar. Quien se quede dentro, lo pierde todo. Habrá una ronda a ciegas y una de doble o nada.',
  say: 'Saltad del cohete antes de que explote. Cuanto más aguantéis, más ganáis.',
  how: ['🚀 El cohete multiplica tu apuesta mientras sube', '🪂 Pulsa <b>¡ME PLANTO!</b> para cobrar lo que lleves', '💥 Si explota contigo dentro: 0 · ronda a ciegas y ronda doble'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const blindRound = 3 + Math.floor(Math.random() * 2);
    let rd = null;

    H.on((pid, type, d) => {
      if (type !== 'cash' || !rd || d.r !== rd.r || rd.cash[pid] || rd.crashed) return;
      const t = Math.min(Number(d.t) || H.now(), H.now() + 300);
      const ms = t - rd.start;
      if (ms < 0 || ms >= rd.crashMs) return;
      const m = multAt(ms);
      const won = Math.round(rd.bet * m);
      rd.cash[pid] = { m, won };
      score[pid] += won;
      H.sfx.coin();
      H.priv(pid, { r: rd.r, won, m: +m.toFixed(2) });
    });

    H.loop((dt, time) => {
      const W = c.W, Hh = c.H;
      const g = ctx.createLinearGradient(0, 0, 0, Hh);
      g.addColorStop(0, '#05030f');
      g.addColorStop(1, '#2a1150');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, Hh);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      for (let i = 0; i < 60; i++) ctx.fillRect((i * 137.5) % W, ((i * 89.3 + time * 20 * (1 + (i % 3))) % Hh), 2, 2);
      if (!rd) return;
      const now = H.now();
      const ms = Math.min(rd.crashed ? rd.crashMs : now - rd.start, rd.crashMs);
      const m = multAt(ms);
      const x0 = 90, y0 = Hh - 80, x1 = W - 260, y1 = 140;
      const maxT = Math.max(10000, ms * 1.15);
      const maxM = Math.max(2, m * 1.2);
      const X = (t) => x0 + (t / maxT) * (x1 - x0);
      const Y = (mm) => y0 - ((mm - 1) / (maxM - 1)) * (y0 - y1);
      if (!rd.blind || rd.crashed) {
        ctx.strokeStyle = 'rgba(255,255,255,.12)';
        ctx.lineWidth = 1;
        ctx.font = '600 16px Rubik, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.textAlign = 'right';
        for (let k = 1; k <= maxM; k += maxM > 8 ? 2 : 1) {
          ctx.beginPath(); ctx.moveTo(x0, Y(k)); ctx.lineTo(x1, Y(k)); ctx.stroke();
          ctx.fillText(`${k}x`, x0 - 10, Y(k) + 5);
        }
        ctx.strokeStyle = rd.crashed ? '#ff3b6b' : '#2ee59d';
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let t = 0; t <= ms; t += 100) (t ? ctx.lineTo(X(t), Y(multAt(t))) : ctx.moveTo(X(0), Y(1)));
        ctx.lineTo(X(ms), Y(m));
        ctx.stroke();
      }
      const rx = rd.blind && !rd.crashed ? W / 2 - 100 : X(ms);
      const ry = rd.blind && !rd.crashed ? Hh / 2 + Math.sin(time * 3) * 20 : Y(m);
      ctx.font = '72px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rd.crashed ? '💥' : '🚀', rx, ry);
      ctx.font = '400 90px Bungee, sans-serif';
      ctx.fillStyle = rd.crashed ? '#ff3b6b' : '#fff';
      ctx.fillText(rd.blind && !rd.crashed ? '¿?¿?' : `${m.toFixed(2)}x`, W / 2, 80);
      const ids = Object.keys(rd.cash);
      H.players.forEach((p, i) => {
        const cs = rd.cash[p.id];
        const px = W - 200, py = 150 + i * 62;
        drawAvatar(ctx, p, px, py, 22, { glow: 6, alpha: cs ? 1 : rd.crashed ? 0.35 : 0.8 });
        ctx.textAlign = 'left';
        ctx.font = '700 20px Rubik, sans-serif';
        ctx.fillStyle = cs ? '#2ee59d' : rd.crashed ? '#ff3b6b' : '#fff';
        ctx.fillText(cs ? `${p.name} 🪂 ${cs.m.toFixed(2)}x +${cs.won}` : rd.crashed ? `${p.name} 💀` : `${p.name}…`, px + 32, py);
      });
      ctx.textAlign = 'left';
      ctx.font = '700 22px Rubik, sans-serif';
      ctx.fillStyle = '#ffb000';
      ctx.fillText(`Ronda ${rd.r}/${ROUNDS} · apuesta ${rd.bet}${rd.blind ? ' · 🙈 A CIEGAS' : ''}${rd.bet > 100 ? ' · 🔥 DOBLE O NADA' : ''}`, 30, Hh - 30);
      void ids;
    });

    for (let r = 1; r <= ROUNDS; r++) {
      const blind = r === blindRound;
      const bet = r === ROUNDS ? 200 : 100;
      const u = Math.random();
      const crashM = Math.min(25, Math.max(1, 0.96 / (1 - u)));
      const crashMs = (Math.log(crashM) / K) * 1000;
      if (blind) { H.banner('🙈 Ronda a ciegas', 1800); H.say('Ronda a ciegas. Nadie verá el multiplicador.'); }
      else if (bet > 100) { H.banner('🔥 Doble o nada', 1800); H.say('Última ronda. Se apuesta el doble.'); }
      else H.banner(`Ronda ${r}`, 1200);
      await H.wait(blind || bet > 100 ? 2000 : 1300);
      const start = H.now() + 1500;
      rd = { r, start, crashMs, bet, blind, cash: {}, crashed: false };
      H.pub({ r, start, blind, bet });
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { r }])));
      await H.wait(start - H.now());
      H.sfx.go();
      await H.waitUntil(crashMs + 200, (done) => {
        const iv = H.every(100, () => {
          if (H.now() >= start + crashMs) { clearInterval(iv); done(); }
        });
      });
      rd.crashed = true;
      H.sfx.boom();
      const losers = H.players.filter((p) => !rd.cash[p.id]);
      losers.forEach((p) => H.buzz(p.id, [400]));
      H.pub({ r, start, blind, bet, crash: +crashM.toFixed(2) });
      if (crashM < 1.2) H.say('¡Ha explotado nada más salir! Ja.');
      else if (losers.length === H.players.length) H.say(pick(['Todos dentro. Qué avariciosos.', 'Nadie ha saltado. Sois unos ludópatas.']));
      else if (losers.length) H.say(`${losers.map((p) => p.name).join(', ')}, por avariciosos.`);
      await H.wait(3800);
    }
    rd = null;
    const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    H.end(rankScores(score), best ? `Más rico: ${esc(H.player(best[0]).name)} con ${best[1]} fichas` : '');
  },

  ctrl(C) {
    C.html(`
      <div class="ava">
        <div class="avm" id="avm">—</div>
        <button class="cashbtn" id="avb" disabled>🪂<br>¡ME PLANTO!</button>
        <p id="avs">Espera al despegue…</p>
      </div>`);
    const avm = C.$('#avm'), avb = C.$('#avb'), avs = C.$('#avs');
    let pub = {};
    let cashed = false;
    let r = 0;
    C.every(50, () => {
      if (!pub.start || pub.crash || cashed) return;
      const ms = C.now() - pub.start;
      if (ms < 0) { avm.textContent = 'Despegando…'; avb.disabled = true; return; }
      avb.disabled = false;
      avm.textContent = pub.blind ? '🙈 ¿?¿?' : `${multAt(ms).toFixed(2)}x`;
      if (!pub.blind) avb.innerHTML = `🪂<br>¡ME PLANTO!<small>+${Math.round(pub.bet * multAt(ms))}</small>`;
    });
    C.tap(avb, () => {
      if (cashed || avb.disabled) return;
      cashed = true;
      avb.disabled = true;
      C.send('cash', { r, t: C.now() });
      C.vibrate(60);
      avs.textContent = '🪂 Saltando…';
    });
    C.onPub((p) => {
      if (p.r !== r) { r = p.r; cashed = false; avb.innerHTML = '🪂<br>¡ME PLANTO!'; avs.textContent = `Apuesta: ${p.bet}${p.blind ? ' · a ciegas' : ''}`; }
      pub = p;
      if (p.crash) {
        avb.disabled = true;
        avm.textContent = `💥 ${p.crash.toFixed(2)}x`;
        if (!cashed) { avs.textContent = 'Te has quedado dentro. 0 fichas.'; C.vibrate(300); }
      }
    });
    C.onPriv((s) => { if (s.won && s.r === r) avs.innerHTML = `🪂 Cobrado a <b>${s.m}x</b>: +${s.won}`; });
  },
};
