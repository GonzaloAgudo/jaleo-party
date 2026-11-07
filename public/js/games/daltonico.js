import { rankScores, esc, pick, shuffle, avatarHtml } from '../util.js';

const COLS = {
  rojo: { name: 'ROJO', hex: '#ff2d4a' },
  azul: { name: 'AZUL', hex: '#2f6bff' },
  verde: { name: 'VERDE', hex: '#1fcc55' },
  amarillo: { name: 'AMARILLO', hex: '#ffd500' },
};
const IDS = Object.keys(COLS);
const ROUNDS = 12;

export default {
  id: 'daltonico',
  name: 'Daltónico',
  emoji: '🎨',
  tag: 'vs',
  min: 1,
  desc: 'Tu cerebro contra ti mismo. Sale una palabra de un color escrita en OTRO color, y tienes que pulsar lo que te pidan: el color de la tinta… o lo que pone. Los botones también mienten.',
  say: 'Pulsad el color que se pide. Unas veces el color de la tinta, otras lo que pone. Fallar resta.',
  how: ['🎨 Lee la orden: <b>COLOR DE LA TINTA</b> o <b>LO QUE PONE</b>', '👆 Pulsa el botón de ese <b>color de fondo</b> (el texto del botón miente)', '⚡ El más rápido gana más · fallar resta 2'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const root = H.html(`
      <div class="stroop">
        <div class="sround" id="sr"></div>
        <div class="srule" id="srule"></div>
        <div class="sword" id="sw"></div>
        <div class="sres" id="sres"></div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    let answers = {};
    let cur = null;

    H.on((pid, type, d) => {
      if (type !== 'ans' || !cur || d.r !== cur.r || answers[pid]) return;
      answers[pid] = { c: d.c, t: Math.max(0, (d.t || H.now()) - cur.at) };
      H.sfx.blip();
    });

    const paintScores = (res = {}) => {
      $('#sres').innerHTML = H.players.map((p) => `
        <div class="schip ${res[p.id]?.cls || ''}">${avatarHtml(p, 44)}<b>${esc(p.name)}</b><span>${score[p.id]}</span><i>${res[p.id]?.txt || ''}</i></div>`).join('');
    };
    paintScores();
    H.say('Atentos.');
    await H.wait(1500);

    for (let r = 1; r <= ROUNDS; r++) {
      answers = {};
      const rule = r <= 3 ? 'tinta' : Math.random() < 0.6 ? 'tinta' : 'palabra';
      const word = pick(IDS);
      const ink = pick(IDS.filter((x) => x !== word));
      const answer = rule === 'tinta' ? ink : word;
      const opts = shuffle(IDS);
      const labels = opts.map((id) => pick(IDS.filter((x) => x !== id)));
      const at = H.now() + 900;
      cur = { r, at };
      $('#sr').textContent = `${r} / ${ROUNDS}`;
      $('#sw').textContent = '';
      const rl = $('#srule');
      rl.className = `srule ${rule}`;
      rl.innerHTML = rule === 'tinta' ? '¿De qué <b>COLOR</b> está escrito?' : '¿Qué <b>PONE</b>?';
      H.pub({ r, at, opts, labels });
      await H.wait(at - H.now());
      const sw = $('#sw');
      sw.textContent = COLS[word].name;
      sw.style.color = COLS[ink].hex;
      sw.className = 'sword pop';
      if (r > 6 && Math.random() < 0.4) root.style.background = COLS[pick(IDS.filter((x) => x !== ink))].hex + '33';
      H.sfx.tick();
      await H.waitUntil(3200, (done) => {
        const iv = H.every(80, () => { if (H.players.every((p) => answers[p.id] || !H.online(p.id))) { clearInterval(iv); done(); } });
      });
      cur = null;
      root.style.background = '';
      const good = Object.entries(answers).filter(([, a]) => a.c === answer).sort((a, b) => a[1].t - b[1].t);
      const res = {};
      good.forEach(([id, a], i) => {
        const pts = i === 0 ? 3 : i === 1 ? 2 : 1;
        score[id] += pts;
        res[id] = { cls: 'ok', txt: `+${pts} · ${(a.t / 1000).toFixed(2)}s` };
      });
      for (const [id, a] of Object.entries(answers)) {
        if (a.c !== answer) { score[id] -= 2; res[id] = { cls: 'bad', txt: '−2 🤦' }; }
      }
      for (const p of H.players) if (!answers[p.id]) res[p.id] = { cls: 'slow', txt: '💤' };
      paintScores(res);
      H.pub({ r, done: true, answer, mine: Object.fromEntries(Object.entries(res).map(([id, v]) => [id, v.txt])) });
      if (good.length) H.sfx.coin(); else H.sfx.bad();
      sw.className = 'sword';
      sw.innerHTML += `<small>Era: ${COLS[answer].name}</small>`;
      await H.wait(1900);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    C.html(`<div class="sctl"><h2 id="sh">Mira la tele 👀</h2><div class="sbtns" id="sb"></div><p id="sm"></p></div>`);
    const sb = C.$('#sb'), sh = C.$('#sh'), sm = C.$('#sm');
    let r = 0;
    let answered = false;
    let showT = null;
    C.onPub((p) => {
      if (!p.r) return;
      if (p.done) {
        sb.classList.add('off');
        sm.textContent = p.mine?.[C.me.id] || '';
        sh.textContent = 'Mira la tele 👀';
        return;
      }
      if (p.r === r) return;
      r = p.r;
      answered = false;
      sm.textContent = '';
      sh.textContent = '¡Atento!';
      sb.classList.add('off');
      sb.innerHTML = p.opts.map((id, i) => `<button data-c="${id}" style="background:${COLS[id].hex}">${COLS[p.labels[i]].name}</button>`).join('');
      sb.querySelectorAll('button').forEach((b) => C.tap(b, () => {
        if (answered || sb.classList.contains('off')) return;
        answered = true;
        C.send('ans', { r, c: b.dataset.c, t: C.now() });
        C.vibrate(30);
        b.classList.add('picked');
        sb.classList.add('off');
      }));
      if (showT) clearTimeout(showT);
      showT = C.after(Math.max(0, p.at - C.now()), () => { sb.classList.remove('off'); sh.textContent = '¡YA!'; });
    });
  },
};
