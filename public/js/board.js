// Modo tablero «La Ruta del Jaleo»: minijuego → extra para el dado → tiradas → casillas con sorpresa.
import { esc, el, pick, shuffle, sleep, randInt, avatarHtml, rankPoints, groupsFromScores } from './util.js';
import { GAME_LIST } from './games/index.js';

export const LEN = 30;
const SQ = {
  start: { e: '🏁', n: 'Salida' },
  goal: { e: '🏆', n: 'Meta' },
  normal: { e: '', n: '' },
  plus: { e: '🍺', n: 'Ronda gratis: avanzas 3', c: '#2ee59d' },
  minus: { e: '🕳️', n: 'Alcantarilla: retrocedes 3', c: '#ff3b6b' },
  swap: { e: '🔀', n: 'Te cambias de sitio con quien elijas', c: '#b36bff' },
  luck: { e: '🎰', n: 'Tragaperras: efecto al azar', c: '#ffb000' },
  police: { e: '🚓', n: 'Control de alcoholemia: pierdes el próximo dado', c: '#3db8ff' },
  star: { e: '⭐', n: 'Vuelves a tirar', c: '#e8f542' },
  magnet: { e: '🧲', n: 'Los que van por delante retroceden 2', c: '#ff7a2e' },
};
// Juegos largos que no encajan entre tiradas.
const SLOW = ['farol', 'impostor', 'garabatos', 'tabu', 'probable', 'almas'];
const LUCK = [
  { t: '¡Avanzas 5!', w: 3, k: 'fwd' },
  { t: 'Retrocedes 4', w: 3, k: 'back' },
  { t: 'Todos los demás retroceden 2', w: 2, k: 'others' },
  { t: 'Te cambias con el último', w: 2, k: 'last' },
  { t: 'Te cambias con el primero', w: 2, k: 'first' },
  { t: 'Tiras otra vez', w: 2, k: 'again' },
  { t: '¡De vuelta a la salida!', w: 1, k: 'start' },
];

function genBoard() {
  const specials = shuffle([...Array(3).fill('plus'), ...Array(3).fill('minus'), ...Array(2).fill('swap'), ...Array(4).fill('luck'),
    ...Array(2).fill('police'), ...Array(2).fill('star'), ...Array(2).fill('magnet')]);
  const sq = Array(LEN + 1).fill('normal');
  sq[0] = 'start';
  sq[LEN] = 'goal';
  // Casillas 3..LEN-2: reparte las especiales dejando huecos normales.
  const slots = shuffle(Array.from({ length: LEN - 4 }, (_, i) => i + 3)).slice(0, specials.length).sort((a, b) => a - b);
  slots.forEach((s, i) => { sq[s] = specials[i]; });
  return sq;
}

// Posición de cada casilla en la cuadrícula (serpiente de 8 columnas).
const COLS = 8;
const cell = (i) => {
  const row = Math.floor(i / COLS);
  const col = row % 2 === 0 ? i % COLS : COLS - 1 - (i % COLS);
  return { row, col };
};

export async function runBoard(X) {
  const sq = genBoard();
  const pos = {};
  const skip = {};
  let round = 0;
  let winner = null;
  const recent = [];
  for (const p of X.online()) pos[p.id] = 0;
  const who = (id) => X.player(id) || { id, name: '?', avatar: '❔', color: '#888' };
  const ids = () => Object.keys(pos).filter((id) => X.isOn(id));

  let root = null;
  const mount = () => {
    const rows = Math.ceil((LEN + 1) / COLS);
    root = el(`
      <div class="board">
        <div class="bmain">
          <div class="bgrid" style="grid-template-rows:repeat(${rows},1fr)">
            ${sq.map((t, i) => { const c = cell(i); return `<div class="bsq t-${t}" id="sq-${i}" style="grid-row:${c.row + 1};grid-column:${c.col + 1};--sc:${SQ[t].c || 'transparent'}"><i>${i || ''}</i><span>${SQ[t].e}</span></div>`; }).join('')}
          </div>
          <div class="btokens" id="btok"></div>
          <div class="bcenter-msg" id="bmsg"></div>
        </div>
        <div class="bside">
          <h2>🎲 La Ruta del Jaleo</h2>
          <div class="bround" id="bround"></div>
          <div class="blist" id="blist"></div>
          <div class="blegend">${Object.entries(SQ).filter(([k]) => !['start', 'goal', 'normal'].includes(k)).map(([, v]) => `<span><b>${v.e}</b> ${v.n}</span>`).join('')}</div>
        </div>
      </div>`);
    X.app.replaceChildren(root);
    paint();
  };
  const paint = () => {
    if (!root || !root.isConnected) return;
    const tok = root.querySelector('#btok');
    const main = root.querySelector('.bmain');
    // Casillas cuadradas: ajusta la cuadrícula al hueco disponible.
    const rows = Math.ceil((LEN + 1) / COLS);
    const cellPx = Math.min(main.clientWidth / COLS, main.clientHeight / rows);
    const grid = root.querySelector('.bgrid');
    grid.style.width = `${cellPx * COLS}px`;
    grid.style.height = `${cellPx * rows}px`;
    const host = main.getBoundingClientRect();
    const groups = {};
    for (const id of Object.keys(pos)) (groups[pos[id]] ||= []).push(id);
    for (const [p, list] of Object.entries(groups)) {
      const r = root.querySelector(`#sq-${p}`).getBoundingClientRect();
      list.forEach((id, k) => {
        let t = tok.querySelector(`[data-id="${id}"]`);
        if (!t) {
          t = el(`<div class="btk" data-id="${id}">${avatarHtml(who(id), 44)}</div>`);
          tok.append(t);
        }
        const ang = (k / list.length) * Math.PI * 2;
        const off = list.length > 1 ? 14 : 0;
        t.style.left = `${r.left - host.left + r.width / 2 - 22 + Math.cos(ang) * off}px`;
        t.style.top = `${r.top - host.top + r.height / 2 - 22 + Math.sin(ang) * off}px`;
        t.classList.toggle('dim', !X.isOn(id));
      });
    }
    const sorted = Object.keys(pos).sort((a, b) => pos[b] - pos[a]);
    root.querySelector('#blist').innerHTML = sorted.map((id, i) => `
      <div class="bpl2 ${X.isOn(id) ? '' : 'off'}">${i + 1}. ${avatarHtml(who(id), 34)}<b>${esc(who(id).name)}</b><span>${skip[id] ? '🚓 ' : ''}${pos[id]}/${LEN}</span></div>`).join('');
    root.querySelector('#bround').textContent = round ? `Ronda ${round}` : '';
  };
  const resize = () => paint();
  addEventListener('resize', resize);
  const msg = (html, cls = '') => {
    const m = root?.querySelector('#bmsg');
    if (m) { m.className = `bcenter-msg ${cls}`; m.innerHTML = html; }
  };
  const sync = (extra = {}) => X.setState({ board: { pos: { ...pos }, len: LEN, turn: null, step: 'show', msg: '', ...extra } });

  // Espera un evento de un jugador concreto (tirar o elegir) con tiempo límite.
  const waitFor = (pid, type, ms) => new Promise((resolve) => {
    let fin = false;
    const done = (v) => { if (fin) return; fin = true; X.setSys(null); clearTimeout(t); resolve(v); };
    const t = setTimeout(() => done(null), ms);
    X.setSys({ ev: (p, ty, d) => { if (p === pid && ty === type) done(d || {}); }, skip: () => done(null) });
    if (!X.isOn(pid)) done(null);
  });

  const move = async (id, steps) => {
    const dir = Math.sign(steps);
    for (let k = 0; k < Math.abs(steps); k++) {
      const next = Math.max(0, Math.min(LEN, pos[id] + dir));
      if (next === pos[id]) break;
      pos[id] = next;
      paint();
      X.sfx.tick();
      await sleep(240);
      if (pos[id] >= LEN) { winner = id; break; }
    }
  };
  const moveMany = async (list, steps) => {
    for (let k = 0; k < steps; k++) {
      for (const id of list) pos[id] = Math.max(0, pos[id] - 1);
      paint();
      X.sfx.tick();
      await sleep(240);
    }
  };
  const swapWith = async (a, b) => {
    [pos[a], pos[b]] = [pos[b], pos[a]];
    X.sfx.whoosh();
    paint();
    if (pos[a] >= LEN) winner = a;
    if (pos[b] >= LEN) winner = b;
    await sleep(900);
  };

  const rollDice = async (id, bonus) => {
    const p = who(id);
    await sync({ turn: id, step: 'roll', msg: `Tira ${p.name}`, bonus });
    msg(`${avatarHtml(p, 70)}<div>Tira <b>${esc(p.name)}</b>${bonus ? ` <em>(+${bonus})</em>` : ''}</div><small>Agita el móvil o pulsa TIRAR</small>`, 'turn');
    X.say(`Tira ${p.name}.`);
    await waitFor(id, 'sys:roll', 20000);
    const d = randInt(1, 6);
    const faces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    for (let k = 0; k < 10; k++) {
      msg(`<div class="dice">${pick(faces)}</div>`, 'turn');
      X.sfx.tock();
      await sleep(70 + k * 12);
    }
    msg(`<div class="dice">${faces[d - 1]}</div><div><b>${d}</b>${bonus ? ` + ${bonus} = <b>${d + bonus}</b>` : ''}</div>`, 'turn');
    X.sfx.coin();
    await sync({ turn: id, step: 'move', msg: `${p.name} saca ${d}${bonus ? ` + ${bonus}` : ''}`, bonus });
    await sleep(1100);
    await move(id, d + bonus);
  };

  const land = async (id, depth = 0) => {
    if (winner) return;
    const p = who(id);
    const t = sq[pos[id]];
    if (t === 'normal' || t === 'start') return;
    const info = SQ[t];
    msg(`<div class="dice">${info.e}</div><div>${esc(info.n)}</div>`, 'event');
    await sync({ turn: id, step: 'event', msg: `${info.e} ${info.n}` });
    await sleep(1500);
    if (t === 'plus') { X.sfx.good(); await move(id, 3); }
    else if (t === 'minus') { X.sfx.bad(); X.say(`${p.name}, a la alcantarilla.`); await move(id, -3); }
    else if (t === 'police') { skip[id] = true; X.sfx.bad(); X.say(`${p.name}, sopla aquí. Pierdes el próximo turno.`); paint(); await sleep(1200); }
    else if (t === 'star' && depth === 0) { X.sfx.good(); await rollDice(id, 0); await land(id, depth + 1); }
    else if (t === 'magnet') {
      const ahead = ids().filter((o) => o !== id && pos[o] > pos[id]);
      if (ahead.length) { X.say('¡Imán! Los de delante, para atrás.'); await moveMany(ahead, 2); }
      else { msg('<div class="dice">🧲</div><div>No hay nadie delante. Qué desperdicio.</div>', 'event'); await sleep(1500); }
    } else if (t === 'swap') {
      const others = ids().filter((o) => o !== id);
      if (others.length) {
        await sync({ turn: id, step: 'choose', msg: '¿Con quién te cambias?', choose: others });
        msg(`${avatarHtml(p, 60)}<div><b>${esc(p.name)}</b> elige con quién cambiarse…</div>`, 'event');
        X.say(`${p.name}, elige con quién te cambias.`);
        const d = await waitFor(id, 'sys:choose', 20000);
        const target = d && others.includes(d.target) ? d.target : pick(others);
        msg(`<div class="dice">🔀</div><div><b>${esc(p.name)}</b> ⇄ <b>${esc(who(target).name)}</b></div>`, 'event');
        await swapWith(id, target);
      }
    } else if (t === 'luck') {
      const bag = LUCK.flatMap((o) => Array(o.w).fill(o));
      for (let k = 0; k < 14; k++) { msg(`<div class="dice">🎰</div><div>${pick(LUCK).t}</div>`, 'event'); X.sfx.tick(); await sleep(90 + k * 10); }
      const o = pick(bag);
      msg(`<div class="dice">🎰</div><div><b>${o.t}</b></div>`, 'event big');
      X.say(o.t);
      await sleep(1300);
      const others = ids().filter((x) => x !== id);
      const byPos = others.slice().sort((a, b) => pos[a] - pos[b]);
      if (o.k === 'fwd') await move(id, 5);
      else if (o.k === 'back') await move(id, -4);
      else if (o.k === 'others') { if (others.length) await moveMany(others, 2); }
      else if (o.k === 'last' && byPos.length) await swapWith(id, byPos[0]);
      else if (o.k === 'first' && byPos.length) await swapWith(id, byPos[byPos.length - 1]);
      else if (o.k === 'again' && depth === 0) { await rollDice(id, 0); await land(id, depth + 1); }
      else if (o.k === 'start') { X.sfx.sad(); pos[id] = 0; paint(); await sleep(900); }
    }
  };

  try {
    mount();
    await sync();
    msg('<div class="dice">🎲</div><div>¡Bienvenidos a la Ruta del Jaleo!</div><small>Primero a la meta gana</small>', 'event');
    X.say('Bienvenidos a la Ruta del Jaleo. El primero en llegar a la meta gana. Suerte, la vais a necesitar.');
    await sleep(4500);
    while (!winner && !X.quit()) {
      round++;
      for (const p of X.online()) if (pos[p.id] === undefined) pos[p.id] = 0;
      const n = ids().length;
      const pool = GAME_LIST.filter((g) => !SLOW.includes(g.id) && n >= g.min && !recent.includes(g.id));
      const g = pick(pool.length ? pool : GAME_LIST.filter((x) => n >= x.min));
      recent.push(g.id);
      if (recent.length > 6) recent.shift();
      mount();
      await sync({ msg: `Ronda ${round}: ${g.name}` });
      msg(`<div class="dice">${g.emoji}</div><div>Ronda ${round}</div><small>Minijuego: <b>${esc(g.name)}</b></small>`, 'event');
      await sleep(3200);
      // Extra para el dado según el puesto en el minijuego; el último del tablero recibe +1 de consuelo.
      const bonusOf = (pts) => {
        const rp = rankPoints(groupsFromScores(Object.fromEntries(ids().map((id) => [id, pts[id] || 0]))));
        const bonus = {};
        for (const id of ids()) bonus[id] = rp[id] >= 100 ? 3 : rp[id] >= 70 ? 2 : rp[id] >= 50 ? 1 : 0;
        const minPos = Math.min(...ids().map((id) => pos[id]));
        if (ids().some((id) => pos[id] > minPos)) {
          for (const id of ids()) if (pos[id] === minPos) bonus[id] += 1;
        }
        return bonus;
      };
      const pts = await X.runGame(g, round - 1, 0, {
        board: true,
        right: (p) => {
          const b = bonusOf(p);
          return { title: '🎲 Extra para el dado', html: ids().sort((a, c) => b[c] - b[a]).map((id) => `<div class="trow">${avatarHtml(who(id), 36)}<span class="rname">${esc(who(id).name)}</span><span class="rpts">+${b[id]}</span></div>`).join('') };
        },
      });
      if (X.quit()) break;
      const bonus = bonusOf(pts || {});
      const order = ids().sort((a, b) => (pts?.[b] || 0) - (pts?.[a] || 0));
      await X.setState({ phase: 'board', game: null });
      mount();
      for (const id of order) {
        if (winner || X.quit()) break;
        if (!X.isOn(id)) continue;
        if (skip[id]) {
          delete skip[id];
          msg(`<div class="dice">🚓</div><div><b>${esc(who(id).name)}</b> sigue soplando. Pierde el turno.</div>`, 'event');
          await sync({ turn: id, step: 'event', msg: '🚓 Pierdes este turno' });
          paint();
          await sleep(2200);
          continue;
        }
        await rollDice(id, bonus[id] || 0);
        await land(id);
        await sleep(600);
      }
    }
    if (winner) {
      const w = who(winner);
      msg(`${avatarHtml(w, 110)}<div><b>${esc(w.name)}</b> llega a la meta</div>`, 'event big');
      X.sfx.fanfare();
      X.confetti(150);
      X.say(`¡${w.name} gana la Ruta del Jaleo!`);
      await sync({ msg: `🏆 ¡${w.name} ha ganado!` });
      await sleep(5000);
      const list = Object.keys(pos).sort((a, b) => (b === winner) - (a === winner) || pos[b] - pos[a]).map((id) => who(id));
      await X.finalScreen({ list, label: (p) => (p.id === winner ? '🏆 Meta' : `Casilla ${pos[p.id]}`), title: '🎲 Fin de la Ruta 🎲' });
    }
  } finally {
    removeEventListener('resize', resize);
    await X.setState({ board: null });
  }
}
