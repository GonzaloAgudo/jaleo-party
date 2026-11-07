import { rankScores, esc, pick, rand, avatarHtml } from '../util.js';

const DECOYS = ['¡FUENGIROLA!', '¡FUET!', '¡FUERA!', '¡FUEGA!', '¡FRESCO!', '¡LUEGO!', '¡JUEGO!', '¡FLAN!', '¡FEO!', '¡FUEGO NO!', '¡HUEVO!', '¡FOLLÓN!', '¡FUENLABRADA!'];
const ROUNDS = 5;

export default {
  id: 'duelo',
  name: 'Duelo al Amanecer',
  emoji: '🤠',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Pueblo polvoriento, música de silbido y mucho ego. Cuando la pantalla grite «¡FUEGO!», desenfunda el móvil de un tirón. Quien se adelante, muere de vergüenza.',
  say: 'Móvil en la cadera, apuntando al suelo. Cuando oigáis fuego, desenfundad de un tirón. Ojo con las trampas.',
  how: ['🤠 Móvil en la mano, <b>colgando junto a la cadera</b>, sin moverte', '🔫 Al ver <b>«¡FUEGO!»</b>: desenfunda con un tirón rápido hacia la tele', '💀 Si te mueves antes (o con «¡FUET!»), disparo en falso: −1'],

  async host(H) {
    const n = H.players.length;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    let best = null;
    const root = H.html(`
      <div class="duelo">
        <div class="sun"></div><div class="hills"></div>
        <div class="dround" id="dround"></div>
        <div class="dword" id="dword"></div>
        <div class="dinfo" id="dinfo"></div>
        <div class="cowboys">${H.players.map((p) => `
          <div class="cb" id="cb-${p.id}">
            <div class="hat">🤠</div>${avatarHtml(p, 76)}
            <div class="cbn">${esc(p.name)}</div><div class="rt"></div><div class="cbs">0 pts</div>
          </div>`).join('')}</div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    const word = $('#dword'), info = $('#dinfo');
    const setCb = (id, cls, txt) => {
      const c = $(`#cb-${id}`);
      c.className = `cb ${cls}`;
      c.querySelector('.rt').textContent = txt;
    };

    let fireAt = null;
    let draws = {};
    let roundOpen = false;
    H.on((pid, type, d) => {
      if (type !== 'draw' || !roundOpen || draws[pid]) return;
      const t = d.t || H.now();
      if (fireAt == null || t < fireAt) {
        draws[pid] = { early: true };
        score[pid] -= 1;
        setCb(pid, 'dead', '💀 en falso');
        H.sfx.bang();
        H.buzz(pid, [400]);
        const p = H.player(pid);
        H.banner(`${esc(p.name)} se ha disparado en el pie 🦶💥`, 1500, 'small');
      } else {
        draws[pid] = { rt: t - fireAt };
        setCb(pid, 'shot', `${((t - fireAt) / 1000).toFixed(3)} s`);
        H.sfx.bang();
      }
    });

    for (let round = 1; round <= ROUNDS; round++) {
      draws = {};
      fireAt = null;
      roundOpen = false;
      H.players.forEach((p) => setCb(p.id, '', ''));
      $('#dround').textContent = `Ronda ${round} de ${ROUNDS}`;
      word.className = 'dword';
      word.textContent = '';
      info.textContent = '¡A la cartuchera! Móvil abajo, junto a la cadera.';
      H.pub({ ph: 'holster', round });
      H.say(round === 1 ? 'Enfundad.' : pick(['Enfundad otra vez.', 'Otra ronda. Enfundad.', 'Volvemos. A la cartuchera.']));
      await H.wait(3500);
      info.textContent = 'Quietos…';
      roundOpen = true;
      H.pub({ ph: 'armed', round });
      H.say(pick(['Preparados.', 'Que nadie se mueva.', 'Tranquilos.', 'Respirad.']), { rate: 0.8 });
      await H.wait(rand(2200, 4200));
      const decoys = pick([0, 1, 1, 2, 2]);
      for (let k = 0; k < decoys; k++) {
        const w = pick(DECOYS);
        word.textContent = w;
        word.className = 'dword fake show';
        H.say(w.replace(/[¡!]/g, ''), { rate: 1.3, interrupt: true });
        H.sfx.blip();
        await H.wait(rand(1700, 3000));
        word.className = 'dword';
        await H.wait(rand(500, 1400));
      }
      const at = H.now() + 400;
      H.pub({ ph: 'call', round, at });
      await H.wait(at - H.now());
      fireAt = at;
      word.textContent = '¡FUEGO!';
      word.className = 'dword real show';
      H.sfx.go();
      H.say('¡Fuego!', { rate: 1.4, interrupt: true });
      await H.waitUntil(3500, (done) => {
        const iv = H.every(100, () => {
          if (H.players.every((p) => draws[p.id] || !H.online(p.id))) { clearInterval(iv); done(); }
        });
      });
      roundOpen = false;
      const valid = Object.entries(draws).filter(([, v]) => !v.early).sort((a, b) => a[1].rt - b[1].rt);
      const prizes = n >= 3 ? [3, 2, 1] : [2, 1];
      valid.forEach(([id], i) => { if (prizes[i]) score[id] += prizes[i]; });
      H.players.forEach((p) => { if (!draws[p.id]) setCb(p.id, 'slow', '🐢 ni se ha enterado'); });
      if (valid.length) {
        const [wid, w] = valid[0];
        $(`#cb-${wid}`).classList.add('win');
        if (!best || w.rt < best.rt) best = { id: wid, rt: w.rt };
        info.innerHTML = `🏆 ${esc(H.player(wid).name)} el más rápido del Oeste: ${(w.rt / 1000).toFixed(3)} s`;
      } else {
        info.textContent = 'Nadie ha disparado bien. Qué vergüenza de pueblo.';
      }
      H.players.forEach((p) => { $(`#cb-${p.id} .cbs`).textContent = `${score[p.id]} pts`; });
      H.pub({ ph: 'result', round, me: Object.fromEntries(Object.entries(draws).map(([id, v]) => [id, v.early ? -1 : Math.round(v.rt)])) });
      await H.wait(4000);
    }
    const note = best ? `Reflejo más rápido: ${esc(H.player(best.id).name)} con ${(best.rt / 1000).toFixed(3)} s` : '';
    H.end(rankScores(score), note);
  },

  ctrl(C) {
    C.html(`
      <div class="duel-ph">
        <div class="big" id="dicon">🤠</div>
        <h2 id="dtxt">Espera…</h2>
        <p id="dsub"></p>
        <button class="act hidden" id="shoot">🔫 DISPARAR</button>
      </div>`);
    const icon = C.$('#dicon'), txt = C.$('#dtxt'), sub = C.$('#dsub'), shoot = C.$('#shoot');
    let armed = false;
    let drew = false;
    let round = 0;
    const fallback = () => !C.sensor.motionSeen;
    const draw = () => {
      if (!armed || drew) return;
      drew = true;
      C.send('draw', { t: C.now() });
      C.vibrate(120);
      icon.textContent = '💥';
      txt.textContent = '¡BANG!';
      shoot.classList.add('hidden');
    };
    C.motion((m) => { if (armed && !drew && (m.rot > 280 || m.mag > 16)) draw(); });
    C.tap(shoot, draw);
    C.onPub((p) => {
      if (p.round !== round) { round = p.round; drew = false; }
      if (p.ph === 'holster') {
        armed = false;
        icon.textContent = '🤠';
        txt.textContent = 'A la cartuchera';
        sub.textContent = fallback() ? 'Tu móvil no da sensores: usa el botón cuando veas ¡FUEGO!' : 'Brazo relajado, móvil apuntando al suelo. Mira la tele.';
        shoot.classList.add('hidden');
      } else if ((p.ph === 'armed' || p.ph === 'call') && !drew) {
        armed = true;
        icon.textContent = '😐';
        txt.textContent = 'Quieto…';
        sub.textContent = fallback() ? '' : 'Desenfunda de un tirón al ver ¡FUEGO!';
        if (fallback()) shoot.classList.remove('hidden');
      } else if (p.ph === 'result') {
        armed = false;
        shoot.classList.add('hidden');
        const v = p.me?.[C.me.id];
        if (v == null) { icon.textContent = '🐢'; txt.textContent = 'Ni has desenfundado'; sub.textContent = ''; }
        else if (v < 0) { icon.textContent = '💀'; txt.textContent = 'Disparo en falso'; sub.textContent = 'Te has adelantado, impaciente.'; }
        else { icon.textContent = '🎯'; txt.textContent = `${(v / 1000).toFixed(3)} s`; sub.textContent = 'Tu tiempo de reacción'; }
      }
    });
  },
};
