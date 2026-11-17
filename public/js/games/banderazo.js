import { rankPoints, esc, pick, avatarHtml } from '../util.js';

const MAX_CMDS = 70;
const COL = { r: 'ROJA', b: 'AZUL' };
const other = (f) => (f === 'r' ? 'b' : 'r');

// Cada orden dice cómo deben quedar las banderas (`null` = no tocar esa bandera).
// `lit` indica que la orden se invierte en «modo al revés»; las trampas nunca se invierten.
function makeCmd(cur, i) {
  const lvl = Math.min(1, i / 40);
  const roll = Math.random();
  const f = pick(['r', 'b']);
  const up = !cur[f];
  if (i > 4 && roll < 0.08 + lvl * 0.06) return { txt: pick(['¡Sube la VERDE!', '¡Baja la AMARILLA!', '¡Sube la de ESPAÑA!', '¡Baja los BRAZOS!', '¡Sube el ÁNIMO!', '¡Baja la VOZ!']), r: null, b: null, fake: true };
  if (i > 4 && roll < 0.22 + lvl * 0.06) {
    return { txt: pick(cur[f] ? [`¡No bajes la ${COL[f]}!`, `¡Ni se te ocurra bajar la ${COL[f]}!`] : [`¡No subas la ${COL[f]}!`, `¡Que no se te ocurra subir la ${COL[f]}!`]), [f]: cur[f], [other(f)]: null, trap: true };
  }
  if (i > 8 && roll < 0.34) return { txt: '¡Cambia las DOS!', r: !cur.r, b: !cur.b };
  if (i > 8 && roll < 0.44) {
    const g = other(f);
    return { txt: `¡${up ? 'Sube' : 'Baja'} la ${COL[f]}… no, la ${COL[g]}!`, [g]: !cur[g], [f]: null, lit: true };
  }
  if (i > 12 && roll < 0.52) return { txt: `¡Lo contrario de ${up ? 'bajar' : 'subir'} la ${COL[f]}!`, [f]: up, [other(f)]: null, lit: true };
  if (i > 4 && roll < 0.62) { const u = Math.random() < 0.5; return { txt: u ? '¡Sube las DOS!' : '¡Baja las DOS!', r: u, b: u, lit: true }; }
  if (i > 4 && roll < 0.7) { const u = !cur.r; return { txt: u ? '¡Roja arriba, azul abajo!' : '¡Roja abajo, azul arriba!', r: u, b: !u, lit: true }; }
  return { txt: up ? `¡Sube la ${COL[f]}!` : `¡Baja la ${COL[f]}!`, [f]: up, [other(f)]: null, lit: true };
}
// En modo al revés, «sube» significa «baja» y viceversa.
function invert(cmd) {
  if (!cmd.lit) return cmd;
  const out = { ...cmd };
  for (const k of ['r', 'b']) if (cmd[k] !== null && cmd[k] !== undefined) out[k] = !cmd[k];
  return out;
}

export default {
  id: 'banderazo',
  name: 'Banderazo',
  emoji: '🚩',
  tag: 'vs',
  min: 1,
  desc: 'El sargento grita órdenes cada vez más rápido y más retorcidas: «¡Sube la roja… no, la azul!», «¡Lo contrario de bajar la azul!», «¡Sube la verde!» (no hay verde, listillo). Y a ratos llega el MODO AL REVÉS. Cada fallo te quita una vida. El último en pie gana.',
  say: 'Obedeced al sargento con las banderas. Cuidado con las trampas. Tres fallos y fuera.',
  how: ['🚩 Tienes una bandera <b>ROJA</b> y otra <b>AZUL</b>: toca para subirla o bajarla', '👀 Haz lo que diga la tele antes de que acabe la barra (cada vez más corta)', '🔄 En <b>MODO AL REVÉS</b> subir es bajar · «no bajes…» siempre es no tocar · 3 vidas'],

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
    let reverse = 0;
    for (let i = 0; i < MAX_CMDS; i++) {
      if (!reverse && i > 14 && Math.random() < 0.12) {
        reverse = 4 + Math.floor(Math.random() * 4);
        root.classList.add('rev');
        H.banner('🔄 ¡MODO AL REVÉS!', 1500);
        H.say('¡Modo al revés! Subir es bajar.', { interrupt: true });
        await H.wait(1800);
      }
      let cmd = makeCmd(want, i);
      if (reverse) cmd = invert(cmd);
      if (!cmd.fake) want = { r: cmd.r ?? want.r, b: cmd.b ?? want.b };
      const windowMs = Math.max(750, 2300 - i * 32);
      const cel = $('#bcmd');
      cel.textContent = cmd.txt;
      cel.className = 'bcmd pop';
      // Para liar: a partir de la mitad, el texto sale pintado de un color al azar.
      cel.style.color = i > 10 && Math.random() < 0.5 ? pick(['#ff2d4a', '#2f6bff', '#fff3c4']) : '';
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
      if (reverse && --reverse === 0) {
        root.classList.remove('rev');
        H.banner('✅ Se acabó el modo al revés', 1200, 'small');
        await H.wait(1000);
      }
      await H.wait(Math.max(200, 450 - i * 5));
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
