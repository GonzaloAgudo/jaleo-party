import { rankPoints, esc, pick, avatarHtml } from '../util.js';

const MAX_CMDS = 26;

// Cada orden dice cómo deben quedar las banderas. `null` = no tocar esa bandera.
function makeCmd(cur, i) {
  const tricky = i > 4;
  const roll = Math.random();
  if (tricky && roll < 0.12) return { txt: pick(['¡Sube la VERDE!', '¡Baja la AMARILLA!', '¡Sube la de ESPAÑA!', '¡Baja los BRAZOS!']), r: null, b: null, fake: true };
  if (tricky && roll < 0.28) {
    // Trampa: la orden negada siempre significa «no toques nada».
    const f = pick(['r', 'b']);
    const col = f === 'r' ? 'ROJA' : 'AZUL';
    return { txt: cur[f] ? `¡No bajes la ${col}!` : `¡No subas la ${col}!`, [f]: cur[f], [f === 'r' ? 'b' : 'r']: null };
  }
  if (tricky && roll < 0.4) {
    const up = Math.random() < 0.5;
    return { txt: up ? '¡Sube las DOS!' : '¡Baja las DOS!', r: up, b: up };
  }
  if (tricky && roll < 0.5) {
    const up = !cur.r;
    return { txt: up ? '¡Roja arriba, azul abajo!' : '¡Roja abajo, azul arriba!', r: up, b: !up };
  }
  // Orden simple: cambia una bandera respecto a como está ahora.
  const f = pick(['r', 'b']);
  const up = !cur[f];
  const col = f === 'r' ? 'ROJA' : 'AZUL';
  return { txt: up ? `¡Sube la ${col}!` : `¡Baja la ${col}!`, [f]: up, [f === 'r' ? 'b' : 'r']: null };
}

export default {
  id: 'banderazo',
  name: 'Banderazo',
  emoji: '🚩',
  tag: 'vs',
  min: 1,
  desc: 'El sargento grita órdenes cada vez más rápido: «¡Sube la roja!», «¡No bajes la azul!», «¡Sube la verde!» (no hay verde, listillo). Cada fallo te quita una vida. El último que quede con banderas gana.',
  say: 'Obedeced al sargento con las banderas. Cuidado con las trampas. Tres fallos y fuera.',
  how: ['🚩 Tienes una bandera <b>ROJA</b> y otra <b>AZUL</b>: toca para subirla o bajarla', '👀 Haz lo que diga la tele antes de que acabe la barra', '😈 «No bajes…», «sube la verde»… ojo con las trampas · 3 vidas'],

  async host(H) {
    const lives = Object.fromEntries(H.players.map((p) => [p.id, 3]));
    const out = [];
    let want = { r: false, b: false };
    const root = H.html(`
      <div class="bander">
        <div class="bcmd" id="bcmd">¡Atentos!</div>
        <div class="bbar"><i id="bbar"></i></div>
        <div class="bplayers">${H.players.map((p) => `
          <div class="bpl" id="bp-${p.id}">
            <div class="bflags"><span class="fl fr"></span><span class="fl fb"></span></div>
            ${avatarHtml(p, 54)}<b>${esc(p.name)}</b><i class="blives">❤️❤️❤️</i>
          </div>`).join('')}</div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    const paintFlags = () => {
      for (const p of H.players) {
        const inp = H.input(p.id);
        const el = $(`#bp-${p.id}`);
        el.querySelector('.fr').classList.toggle('up', !!inp.r);
        el.querySelector('.fb').classList.toggle('up', !!inp.b);
      }
    };
    H.every(80, paintFlags);
    const alive = () => H.players.filter((p) => lives[p.id] > 0);
    H.pub({ go: false });
    await H.wait(1200);
    await H.countdown();
    H.pub({ go: true });
    for (let i = 0; i < MAX_CMDS; i++) {
      const cmd = makeCmd(want, i);
      if (!cmd.fake) want = { r: cmd.r ?? want.r, b: cmd.b ?? want.b };
      const windowMs = Math.max(1100, 2300 - i * 55);
      const cel = $('#bcmd');
      cel.textContent = cmd.txt;
      cel.className = `bcmd pop ${cmd.r === true || cmd.b === true ? 'up' : 'down'}`;
      H.say(cmd.txt.replace(/[¡!]/g, ''), { rate: 1.35, interrupt: true });
      const bar = $('#bbar');
      bar.style.transition = 'none';
      bar.style.width = '100%';
      void bar.offsetWidth;
      bar.style.transition = `width ${windowMs}ms linear`;
      bar.style.width = '0%';
      await H.wait(windowMs + 250);
      const failed = [];
      for (const p of alive()) {
        const inp = H.input(p.id);
        if (!!inp.r !== want.r || !!inp.b !== want.b) {
          lives[p.id]--;
          failed.push(p);
          const el = $(`#bp-${p.id}`);
          el.classList.remove('fail');
          void el.offsetWidth;
          el.classList.add('fail');
          el.querySelector('.blives').textContent = '❤️'.repeat(lives[p.id]) + '🖤'.repeat(3 - lives[p.id]);
          H.buzz(p.id, 300);
          if (lives[p.id] <= 0) { out.push(p.id); el.classList.add('dead'); }
        }
      }
      if (failed.length) H.sfx.bad(); else H.sfx.blip();
      const al = alive();
      if ((H.players.length > 1 && al.length <= 1) || al.length === 0) break;
      await H.wait(450);
    }
    H.pub({ go: false });
    const al = alive().sort((a, b) => lives[b.id] - lives[a.id]);
    if (al.length === 1 && H.players.length > 1) { H.banner(`🎖️ ${esc(al[0].name)}`, 2000); H.say(`${al[0].name}, ascendido a cabo.`); }
    await H.wait(2000);
    const byLives = {};
    for (const p of al) (byLives[lives[p.id]] ||= []).push(p.id);
    const groups = [...Object.keys(byLives).sort((a, b) => b - a).map((k) => byLives[k]), ...out.slice().reverse().map((id) => [id])];
    H.end(rankPoints(groups));
  },

  ctrl(C) {
    C.html(`
      <div class="flagc">
        <button class="flag red" id="fR"><span class="fl"></span><b>ROJA</b><i>abajo</i></button>
        <button class="flag blue" id="fB"><span class="fl"></span><b>AZUL</b><i>abajo</i></button>
      </div>
      <p class="small center" id="fmsg">Mira la tele y obedece</p>`);
    const st = { r: false, b: false };
    let go = false;
    const paint = () => {
      for (const [k, id] of [['r', '#fR'], ['b', '#fB']]) {
        const el = C.$(id);
        el.classList.toggle('up', st[k]);
        el.querySelector('i').textContent = st[k] ? 'ARRIBA' : 'abajo';
      }
    };
    const toggle = (k) => {
      if (!go) return;
      st[k] = !st[k];
      paint();
      C.input({ ...st });
      C.vibrate(20);
    };
    C.tap(C.$('#fR'), () => toggle('r'));
    C.tap(C.$('#fB'), () => toggle('b'));
    C.input({ ...st });
    C.onPub((p) => { go = !!p.go; C.$('#fmsg').textContent = go ? 'Mira la tele y obedece' : 'Espera…'; });
  },
};
