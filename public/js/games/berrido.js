import { drawAvatar, rankScores, esc, clamp, lerp } from '../util.js';

const DUR = 35;
const center = (u) => 0.5 + 0.27 * Math.sin(u * 0.9) + 0.12 * Math.sin(u * 2.3 + 1);
const gapAt = (t) => lerp(0.44, 0.22, clamp(t / DUR, 0, 1));

export default {
  id: 'berrido',
  name: 'El Berrido',
  emoji: '🗣️',
  tag: 'vs',
  min: 1,
  mic: true,
  desc: 'Tu cohete sube cuanto más fuerte gritas al móvil y baja cuando te callas. Hay que mantenerlo dentro de un túnel que sube y baja sin parar. Los vecinos os van a odiar. Gana quien más tiempo aguante dentro.',
  say: 'Gritad al móvil para subir el cohete y bajad la voz para que baje. Mantenedlo dentro del túnel.',
  how: ['🎤 <b>Grita</b> al micro para subir · cállate para bajar', '🚀 Mantén tu cohete <b>dentro del túnel</b>', '🤫 Al principio, silencio total para calibrar los micros'],

  async host(H) {
    const c = H.canvas();
    const { ctx } = c;
    const inside = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const lv = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const trail = Object.fromEntries(H.players.map((p) => [p.id, []]));
    let t = 0;
    let running = false;
    let pubT = 0;
    const SPEED = 1.1;

    H.loop((dt, time) => {
      const W = c.W, Hh = c.H;
      if (running) {
        t += dt;
        const u = t * SPEED;
        const cc = center(u), g = gapAt(t);
        for (const p of H.players) {
          lv[p.id] = lerp(lv[p.id], clamp(Number(H.input(p.id).l) || 0, 0, 1), 0.3);
          if (Math.abs(lv[p.id] - cc) < g / 2) inside[p.id] += dt;
          trail[p.id].push(lv[p.id]);
          if (trail[p.id].length > 90) trail[p.id].shift();
        }
        pubT -= dt;
        if (pubT <= 0) { pubT = 0.2; H.pubUp({ c: +cc.toFixed(3), g: +g.toFixed(3) }); }
        if (t >= DUR) {
          running = false;
          H.pub({ ph: 'over' });
          H.after(1500, () => {
            const best = Object.entries(inside).sort((a, b) => b[1] - a[1])[0];
            H.end(rankScores(Object.fromEntries(Object.entries(inside).map(([id, v]) => [id, Math.round(v * 10)]))),
              `Pulmón de oro: ${esc(H.player(best[0]).name)} (${Math.round((best[1] / DUR) * 100)}% dentro del túnel)`);
          });
        }
      }
      ctx.fillStyle = '#0d0820';
      ctx.fillRect(0, 0, W, Hh);
      const n = H.players.length;
      const top = 80;
      const lh = (Hh - top - 20) / n;
      const rx = 140;
      const pxPerU = 150;
      const u0 = t * SPEED;
      const g = gapAt(t);
      H.players.forEach((p, i) => {
        const y0 = top + i * lh;
        const Y = (v) => y0 + lh - 6 - v * (lh - 12);
        ctx.fillStyle = i % 2 ? '#150d2e' : '#1a1036';
        ctx.fillRect(0, y0, W, lh);
        ctx.beginPath();
        for (let sx = 0; sx <= W; sx += 8) {
          const uu = u0 + (sx - rx) / pxPerU;
          const tt = uu / SPEED;
          const gg = gapAt(Math.max(t, tt));
          ctx.lineTo(sx, Y(Math.min(1, center(uu) + gg / 2)));
        }
        for (let sx = W; sx >= 0; sx -= 8) {
          const uu = u0 + (sx - rx) / pxPerU;
          const gg = gapAt(Math.max(t, uu / SPEED));
          ctx.lineTo(sx, Y(Math.max(0, center(uu) - gg / 2)));
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(46,229,157,.18)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(46,229,157,.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        const tr = trail[p.id];
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 4;
        ctx.beginPath();
        tr.forEach((v, k) => { const sx = rx - (tr.length - k) * 1.5; k ? ctx.lineTo(sx, Y(v)) : ctx.moveTo(sx, Y(v)); });
        ctx.stroke();
        ctx.globalAlpha = 1;
        const ok = Math.abs(lv[p.id] - center(u0)) < g / 2;
        drawAvatar(ctx, p, rx, Y(lv[p.id]), Math.min(22, lh * 0.3), { glow: ok ? 24 : 0 });
        if (running && !ok) {
          ctx.font = '22px "Segoe UI Emoji","Apple Color Emoji",sans-serif';
          ctx.fillText('💥', rx + 26, Y(lv[p.id]) - 10);
        }
        ctx.font = '700 16px Rubik, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`${p.name} · ${inside[p.id].toFixed(1)} s`, 10, y0 + 6);
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
      });
      ctx.font = '700 28px Rubik, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(running ? `🗣️ ¡GRITAD! · ⏱ ${Math.max(0, Math.ceil(DUR - t))}` : t > 0 ? '🏁' : '🤫 SILENCIO… calibrando', W / 2, 44);
    });

    H.pub({ ph: 'cal' });
    H.say('Silencio absoluto. Estoy calibrando los micros.');
    await H.wait(4500);
    await H.countdown();
    running = true;
    H.pub({ ph: 'go', c: center(0), g: gapAt(0) });
  },

  ctrl(C) {
    C.html(`
      <div class="ber">
        <h2 id="bt">🤫 Silencio…</h2>
        <div class="bmeter"><div class="bband" id="bband"></div><div class="blevel" id="blev"></div></div>
        <button class="act alt hidden" id="bmic">🎤 Activar micrófono</button>
        <button class="act hidden" id="bhold">🚀 MANTÉN PULSADO</button>
        <p class="small" id="bs"></p>
      </div>`);
    const bt = C.$('#bt'), band = C.$('#bband'), lev = C.$('#blev'), bs = C.$('#bs');
    const micB = C.$('#bmic'), hold = C.$('#bhold');
    let ph = '';
    let floor = null;
    const samples = [];
    let level = 0;
    let holding = false;
    const refresh = () => {
      micB.classList.toggle('hidden', C.hasMic());
      hold.classList.toggle('hidden', C.hasMic() || ph !== 'go');
      if (!C.hasMic()) bs.textContent = 'Sin micrófono: mantén pulsado el botón para subir.';
    };
    micB.onclick = async () => { await C.askMic(); refresh(); };
    hold.addEventListener('pointerdown', (e) => { e.preventDefault(); holding = true; });
    hold.addEventListener('pointerup', () => { holding = false; });
    hold.addEventListener('pointercancel', () => { holding = false; });
    C.mic((db) => {
      if (ph === 'cal' || floor === null) {
        samples.push(db);
        const s = samples.slice().sort((a, b) => a - b);
        floor = s[Math.floor(s.length / 2)];
      }
      if (ph !== 'go') return;
      const target = clamp((db - floor - 8) / 32, 0, 1);
      level = lerp(level, target, 0.35);
    });
    C.every(50, () => {
      if (ph === 'go' && !C.hasMic()) level = clamp(level + (holding ? 0.07 : -0.05), 0, 1);
      lev.style.bottom = `${level * 100}%`;
      if (ph === 'go') C.input({ l: +level.toFixed(3) });
    });
    C.onPub((p) => {
      if (p.ph && p.ph !== ph) {
        ph = p.ph;
        if (ph === 'cal') { bt.textContent = '🤫 ¡Silencio! Calibrando'; samples.length = 0; floor = null; }
        if (ph === 'go') { bt.textContent = '🗣️ ¡GRITA!'; C.vibrate(100); }
        if (ph === 'over') { bt.textContent = '🏁 Fin. Ya puedes respirar.'; level = 0; }
        refresh();
      }
      if (p.c !== undefined) {
        band.style.bottom = `${(p.c - p.g / 2) * 100}%`;
        band.style.height = `${p.g * 100}%`;
        const inside = Math.abs(level - p.c) < p.g / 2;
        bt.textContent = ph !== 'go' ? bt.textContent : inside ? '✅ ¡Así!' : level < p.c ? '⬆️ ¡MÁS FUERTE!' : '⬇️ ¡Más bajo!';
      }
    });
    refresh();
  },
};
