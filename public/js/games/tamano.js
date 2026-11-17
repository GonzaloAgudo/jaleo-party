import { rankScores, esc, shuffle, avatarHtml } from '../util.js';

// [emoji, nombre, metros]. Alturas (o largos) conocidos y redondeados.
const PAIRS = [
  [['🧍', 'Una persona', 1.75], ['🦒', 'Una jirafa', 5.5]],
  [['🗼', 'La Torre Eiffel', 330], ['🏢', 'El Empire State (con antena)', 443]],
  [['🗽', 'La Estatua de la Libertad (con pedestal)', 93], ['🕰️', 'El Big Ben (la torre)', 96]],
  [['🔺', 'La Gran Pirámide de Guiza', 139], ['🗼', 'La Torre Eiffel', 330]],
  [['🧍', 'Una persona', 1.75], ['🐘', 'Un elefante africano', 3.3]],
  [['🏢', 'La Torre Picasso (Madrid)', 157], ['🏢', 'La Torre de Cristal (Madrid)', 249]],
  [['🏢', 'El Empire State (con antena)', 443], ['🏙️', 'El Burj Khalifa', 828]],
  [['🗻', 'El Teide', 3715], ['🏔️', 'El Everest', 8849]],
  [['🚌', 'Un autobús (de largo)', 12], ['🐋', 'Una ballena azul (de largo)', 30]],
  [['🍺', 'Una lata de cerveza', 0.12], ['🍾', 'Una botella de champán', 0.3]],
  [['🗼', 'La Torre de Pisa', 56], ['🔔', 'La Giralda', 104]],
  [['🧍', 'Una persona', 1.75], ['🦖', 'Un tiranosaurio (de alto)', 4]],
];
const ROUNDS = 6;
const fmt = (m) => (m >= 100 ? `${Math.round(m).toLocaleString('es-ES')} m` : m >= 1 ? `${m.toFixed(m < 10 ? 2 : 1).replace('.', ',')} m` : `${Math.round(m * 100)} cm`);

export default {
  id: 'tamano',
  name: '¿Cuánto Mide?',
  emoji: '📏',
  tag: 'vs',
  min: 1,
  desc: 'Sale un objeto con su altura real y, al lado, otro con un interrogante. Estíralo o encógelo en tu móvil hasta el tamaño que creas que tiene. El que más se acerque se lleva los puntos. Prepárate para descubrir que no tienes ni idea de nada.',
  say: 'Ajustad el tamaño del segundo objeto en el móvil. El que más se acerque gana.',
  how: ['📏 La tele te da un objeto con su <b>altura real</b>', '↕️ Ajusta el tamaño del otro con el <b>deslizador</b>', '🎯 El más cercano gana la ronda'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const pairs = shuffle(PAIRS).slice(0, ROUNDS);
    const root = H.html('<div class="tam"><div class="cq" id="tq"></div><div class="tstage" id="ts"></div><div class="cres" id="tr"></div></div>');
    const $ = (s) => root.querySelector(s);
    let ans = {};
    let open = false;
    let r = 0;
    H.on((pid, type, d) => {
      if (type !== 'size' || !open || d.r !== r || ans[pid]) return;
      ans[pid] = Number(d.m);
      H.sfx.blip();
    });
    const draw = (ref, tgt, guesses) => {
      const max = Math.max(ref[2], tgt[2] * (guesses ? 1 : 0), ...(guesses || []).map((g) => g.m)) * 1.08;
      const H0 = 420;
      const bar = (it, h, cls) => `<div class="tcol ${cls}"><span class="temo" style="font-size:${Math.max(26, Math.min(90, h * 0.3))}px">${it[0]}</span><div class="tbarv" style="height:${h}px"></div><b>${esc(it[1])}</b><i>${cls === 'unk' ? '?' : fmt(it[2])}</i></div>`;
      const lines = (guesses || []).map((g) => `<div class="tline" style="bottom:${(g.m / max) * H0}px;--c:${g.p.color}">${avatarHtml(g.p, 26)}<em>${fmt(g.m)}</em></div>`).join('');
      $('#ts').innerHTML = `<div class="tgrid" style="height:${H0}px">${bar(ref, (ref[2] / max) * H0, 'ref')}${guesses ? bar(tgt, (tgt[2] / max) * H0, 'real') : bar(tgt, H0 * 0.5, 'unk')}<div class="tlines">${lines}</div></div>`;
    };
    for (r = 1; r <= ROUNDS; r++) {
      const [ref, tgt] = pairs[r - 1];
      ans = {};
      $('#tr').innerHTML = '';
      $('#tq').textContent = `Ronda ${r} de ${ROUNDS} · ¿Cuánto mide ${tgt[1].toLowerCase()}?`;
      draw(ref, tgt, null);
      H.say(`Si ${ref[1].toLowerCase()} mide ${fmt(ref[2]).replace(' m', ' metros').replace(' cm', ' centímetros')}, ¿cuánto mide ${tgt[1].toLowerCase()}?`);
      open = true;
      H.pub({ r, ph: 'guess', ref, tgt: [tgt[0], tgt[1]] });
      await H.waitUntil(30000, (done) => {
        H.every(150, () => { if (H.players.every((p) => ans[p.id] || !H.online(p.id))) done(); });
      });
      open = false;
      const res = H.players.map((p) => ({ p, m: ans[p.id], err: ans[p.id] ? Math.abs(Math.log(ans[p.id] / tgt[2])) : 99 })).sort((a, b) => a.err - b.err);
      res.forEach((x, i) => { if (x.m) score[x.p.id] += ([3, 2, 1][i] || 0) + (x.err < 0.04 ? 1 : 0); });
      draw(ref, tgt, res.filter((x) => x.m));
      $('#tr').innerHTML = res.map((x, i) => `<div class="cguess ${i === 0 && x.m ? 'win' : ''}">${avatarHtml(x.p, 30)}<b>${esc(x.p.name)}</b><i>${x.m ? fmt(x.m) : '💤'}</i></div>`).join('');
      H.pub({ r, ph: 'reveal', real: tgt[2] });
      H.say(`Mide ${fmt(tgt[2]).replace(' m', ' metros').replace(' cm', ' centímetros')}.`);
      H.sfx.good();
      await H.wait(5500);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    C.html(`
      <div class="tamc">
        <h3 id="th">Mira la tele 👀</h3>
        <div class="tprev" id="tp"></div>
        <div class="tval" id="tv">?</div>
        <input type="range" id="tsl" min="0" max="1000" value="500">
        <button class="act" id="tgo" disabled>📏 Enviar</button>
      </div>`);
    const th = C.$('#th'), tp = C.$('#tp'), tv = C.$('#tv'), sl = C.$('#tsl'), go = C.$('#tgo');
    let r = 0;
    let ref = null;
    let tgt = null;
    let open = false;
    // Deslizador logarítmico: de la décima parte a 12 veces la referencia.
    const val = () => ref[2] * Math.exp(Math.log(0.1) + (Math.log(120) * sl.value) / 1000);
    const paint = () => {
      if (!ref) return;
      const m = val();
      const max = Math.max(ref[2], m);
      const h = 200;
      tv.textContent = fmt(m);
      tp.innerHTML = `<div class="tpc"><span>${ref[0]}</span><i style="height:${(ref[2] / max) * h}px"></i><b>${fmt(ref[2])}</b></div><div class="tpc mine"><span>${tgt[0]}</span><i style="height:${(m / max) * h}px"></i><b>?</b></div>`;
    };
    sl.addEventListener('input', paint);
    go.onclick = () => {
      if (!open) return;
      open = false;
      go.disabled = true;
      go.textContent = '✅ Enviado';
      C.send('size', { r, m: +val().toPrecision(4) });
      C.vibrate(40);
    };
    C.onPub((p) => {
      if (p.r !== r) { r = p.r; sl.value = 500; go.textContent = '📏 Enviar'; }
      if (p.ph === 'guess') { ref = p.ref; tgt = p.tgt; th.textContent = `¿Cuánto mide ${tgt[1].toLowerCase()}?`; if (go.textContent !== '✅ Enviado') { open = true; go.disabled = false; } paint(); }
      if (p.ph === 'reveal') { open = false; go.disabled = true; th.textContent = `Mide ${fmt(p.real)} · tú: ${fmt(val())}`; }
    });
  },
};
