// Modo tablero «El Barrio del Jaleo»: circuito en 3D, pelas, botellas de oro, tiendas y objetos para fastidiar.
import { esc, el, pick, shuffle, sleep, randInt, avatarHtml, rankPoints, groupsFromScores } from './util.js';
import { GAME_LIST } from './games/index.js';

const GW = 12, GH = 8;           // cuadrícula del circuito (perímetro = 36 casillas)
const CS = 120;                  // tamaño de casilla en px dentro del plano 3D
const TILT = 52;                 // inclinación de la cámara
const BOTTLE_PRICE = 20;
const MAX_ITEMS = 3;
// Juegos largos que no encajan entre turnos.
const SLOW = ['farol', 'impostor', 'garabatos', 'tabu', 'probable', 'almas', 'cartas'];

const SQ = {
  start: { e: '🏁', n: 'Salida: cobras 5 pelas al pasar', c: '#ffffff' },
  blue: { e: '💰', n: '+3 pelas', c: '#3db8ff' },
  red: { e: '💸', n: '−3 pelas', c: '#ff3b6b' },
  event: { e: '❓', n: 'Evento sorpresa', c: '#b36bff' },
  shop: { e: '🏪', n: 'Tienda: compra objetos', c: '#2ee59d' },
  bank: { e: '🏦', n: 'Banco: te llevas el bote (quien pasa paga 2)', c: '#ffb000' },
  duel: { e: '⚔️', n: 'Duelo: reta a alguien, el perdedor paga 10', c: '#ff7a2e' },
  police: { e: '🚓', n: 'Multa: pagas 6 pelas', c: '#8a9bff' },
  fwd: { e: '⏩', n: 'Atajo: avanzas 4', c: '#9aff3b' },
  back: { e: '⏪', n: 'Socavón: retrocedes 4', c: '#ff8a8a' },
  warp: { e: '🌀', n: 'Portal: te teletransporta', c: '#00e0d0' },
};
export const ITEMS = {
  dado2: { e: '🎲', n: 'Dado doble', d: 'Tiras dos dados', p: 6 },
  trucado: { e: '🎯', n: 'Dado trucado', d: 'Eliges tu número (1-10)', p: 9 },
  cohete: { e: '🚀', n: 'Cohete', d: '+5 casillas a tu tirada', p: 6 },
  platano: { e: '🍌', n: 'Piel de plátano', d: 'Trampa en tu casilla: quien caiga te paga 10', p: 5 },
  iman: { e: '🧲', n: 'Imán de pelas', d: 'Robas 8 pelas a quien elijas', p: 7 },
  cambiazo: { e: '🔀', n: 'Cambiazo', d: 'Te cambias de sitio con quien elijas', p: 8 },
  ladron: { e: '🥷', n: 'Ladrón', d: 'Robas una botella a quien elijas', p: 28 },
  escudo: { e: '🛡️', n: 'Escudo', d: 'Te protege del próximo ataque', p: 5 },
};
const TARGETED = ['iman', 'cambiazo', 'ladron'];
const EVENTS = [
  { t: '🎉 ¡Ronda gratis! Todos +5 pelas', k: 'party' },
  { t: '💸 Pagas 3 pelas a cada jugador', k: 'payall' },
  { t: '🤑 Cada jugador te paga 2 pelas', k: 'getall' },
  { t: '🔄 Cambias tus pelas con alguien al azar', k: 'swapcoins' },
  { t: '🚀 Avanzas 5 casillas', k: 'fwd5' },
  { t: '🐢 Retrocedes 5 casillas', k: 'back5' },
  { t: '🎁 Objeto gratis', k: 'gift' },
  { t: '🍾 La botella se muda de sitio', k: 'movebottle' },
  { t: '😈 El que va primero pierde 10 pelas', k: 'leader' },
];

// Recorrido: fila de abajo → columna derecha → fila de arriba → columna izquierda.
function pathCells() {
  const cells = [];
  for (let x = 0; x < GW; x++) cells.push([x, GH - 1]);
  for (let y = GH - 2; y >= 0; y--) cells.push([GW - 1, y]);
  for (let x = GW - 2; x >= 0; x--) cells.push([x, 0]);
  for (let y = 1; y < GH - 1; y++) cells.push([0, y]);
  return cells;
}
const CELLS = pathCells();
const LEN = CELLS.length;

function genBoard() {
  const sq = Array(LEN).fill('blue');
  sq[0] = 'start';
  const specials = shuffle([
    ...Array(7).fill('red'), ...Array(5).fill('event'), 'bank', ...Array(2).fill('duel'), ...Array(2).fill('police'),
    ...Array(2).fill('fwd'), ...Array(2).fill('back'), ...Array(2).fill('warp'),
  ]);
  // Dos tiendas en lados opuestos del circuito.
  sq[7] = 'shop';
  sq[25] = 'shop';
  const free = shuffle([...Array(LEN).keys()].filter((i) => sq[i] === 'blue' && i > 1));
  specials.forEach((t, i) => { sq[free[i]] = t; });
  return sq;
}

export async function runBoard(X, rounds = 10) {
  const sq = genBoard();
  const order = shuffle(X.online().map((p) => p.id));
  const S = Object.fromEntries(order.map((id) => [id, { pos: 0, c: 10, b: 0, items: [], shield: false, mg: 0, reds: 0, used: 0 }]));
  const traps = {}; // casilla → dueño
  let bank = 0;
  let bottle = pick([...Array(LEN).keys()].filter((i) => sq[i] === 'blue' && i > 6 && i < LEN - 3));
  let round = 0;
  let k = 0;
  const recent = [];
  const who = (id) => X.player(id) || { id, name: '?', avatar: '❔', color: '#888' };
  const ids = () => order.filter((id) => X.isOn(id));
  const rankList = () => order.slice().sort((a, b) => S[b].b - S[a].b || S[b].c - S[a].c);

  // ---------- Dibujo 3D ----------
  let root = null;
  let focus = { x: (GW * CS) / 2, y: (GH * CS) / 2, z: 0.62 };
  const mount = () => {
    root = el(`
      <div class="b3d">
        <div class="scene"><div class="plane" id="plane" style="width:${GW * CS}px;height:${GH * CS}px">
          ${CELLS.map(([x, y], i) => `<div class="sq3 t-${sq[i]}" id="s${i}" style="left:${x * CS}px;top:${y * CS}px;--sc:${SQ[sq[i]].c}"><span>${SQ[sq[i]].e}</span><i>${i || ''}</i></div>`).join('')}
          <div class="island" style="left:${CS * 1.15}px;top:${CS * 1.15}px;width:${(GW - 2.3) * CS}px;height:${(GH - 2.3) * CS}px"><b>BARRIO<br>JALEO</b></div>
          ${[['🏢', 2.2, 2], ['🏬', 4.5, 1.8], ['🍻', 8.5, 2.3], ['🌴', 2.4, 5.2], ['🎡', 6, 5.3], ['🏠', 9.4, 5.2], ['⛪', 7.4, 1.9], ['🌳', 3.6, 3.8], ['🏟️', 8.2, 4]].map(([e, x, y]) => `<div class="deco" style="left:${x * CS}px;top:${y * CS}px"><span>${e}</span></div>`).join('')}
          <div class="bottle3" id="bottle"><span>🍾</span></div>
          <div id="traps"></div>
          <div id="toks"></div>
        </div></div>
        <div class="bhud">
          <div class="bround" id="bround"></div>
          <div class="blist" id="blist"></div>
        </div>
        <div class="bcenter-msg" id="bmsg"></div>
      </div>`);
    X.app.replaceChildren(root);
    paint();
  };
  const camera = () => {
    const plane = root?.querySelector('#plane');
    if (!plane) return;
    plane.style.transformOrigin = `${focus.x}px ${focus.y}px`;
    plane.style.transform = `translate(${-focus.x}px, ${-focus.y}px) rotateX(${TILT}deg) scale(${focus.z})`;
  };
  const center = (i) => { const [x, y] = CELLS[i]; return { x: x * CS + CS / 2, y: y * CS + CS / 2 }; };
  const look = (i, z = 1.15) => { focus = { ...center(i), z }; camera(); };
  const overview = () => { focus = { x: (GW * CS) / 2, y: (GH * CS) / 2 - CS * 0.3, z: Math.min(innerWidth / (GW * CS * 1.15), 0.75) }; camera(); };
  const paint = () => {
    if (!root || !root.isConnected) return;
    const toks = root.querySelector('#toks');
    const groups = {};
    for (const id of order) (groups[S[id].pos] ||= []).push(id);
    for (const [p, list] of Object.entries(groups)) {
      const c = center(+p);
      list.forEach((id, j) => {
        let t = toks.querySelector(`[data-id="${id}"]`);
        if (!t) {
          t = el(`<div class="tk3" data-id="${id}"><div class="bb">${avatarHtml(who(id), 64)}</div><div class="shadow"></div></div>`);
          toks.append(t);
        }
        const ang = (j / list.length) * Math.PI * 2;
        const off = list.length > 1 ? 26 : 0;
        t.style.left = `${c.x + Math.cos(ang) * off}px`;
        t.style.top = `${c.y + Math.sin(ang) * off}px`;
        t.classList.toggle('dim', !X.isOn(id));
      });
    }
    const b = center(bottle);
    const be = root.querySelector('#bottle');
    be.style.left = `${b.x}px`;
    be.style.top = `${b.y}px`;
    root.querySelector('#traps').innerHTML = Object.keys(traps).map((i) => { const c = center(+i); return `<div class="trap3" style="left:${c.x}px;top:${c.y}px">🍌</div>`; }).join('');
    root.querySelector('#bround').innerHTML = `Ronda <b>${Math.max(1, round)}</b> de ${rounds}${bank ? ` · 🏦 bote: ${bank}` : ''}`;
    root.querySelector('#blist').innerHTML = rankList().map((id, i) => {
      const s = S[id];
      return `<div class="bpl3 ${X.isOn(id) ? '' : 'off'}" style="--c:${who(id).color}">
        <span class="pos">${i + 1}</span>${avatarHtml(who(id), 38)}<b>${esc(who(id).name)}</b>
        <span class="bb2">🍾 ${s.b}</span><span class="cc">💰 ${s.c}</span><span class="its">${s.items.map((it) => ITEMS[it].e).join('')}${s.shield ? '🛡️' : ''}</span></div>`;
    }).join('');
    camera();
  };
  const msg = (html, cls = 'event') => {
    const m = root?.querySelector('#bmsg');
    if (m) { m.className = `bcenter-msg ${cls}`; m.innerHTML = html; }
  };
  const hideMsg = () => { const m = root?.querySelector('#bmsg'); if (m) m.className = 'bcenter-msg'; };
  const resize = () => paint();
  addEventListener('resize', resize);

  // ---------- Estado compartido con los móviles ----------
  const pub = () => Object.fromEntries(order.map((id) => [id, { c: S[id].c, b: S[id].b, items: S[id].items, pos: S[id].pos, sh: S[id].shield }]));
  const sync = (extra = {}) => X.setState({ board: { k: ++k, round, rounds, stats: pub(), turn: null, step: 'show', msg: '', ...extra } });
  const waitFor = (pid, types, ms) => new Promise((resolve) => {
    let fin = false;
    const done = (v) => { if (fin) return; fin = true; X.setSys(null); clearTimeout(t); resolve(v); };
    const t = setTimeout(() => done(null), ms);
    X.setSys({ ev: (p, ty, d) => { if (p === pid && types.includes(ty)) done({ t: ty, d: d || {} }); }, skip: () => done(null) });
    if (!X.isOn(pid)) done(null);
  });
  const coins = (id, n) => {
    const s = S[id];
    const real = n < 0 ? -Math.min(s.c, -n) : n;
    s.c += real;
    return real;
  };
  const attacked = async (target, what) => {
    if (!S[target].shield) return false;
    S[target].shield = false;
    msg(`<div class="dice">🛡️</div><div><b>${esc(who(target).name)}</b> bloquea ${what} con su escudo</div>`);
    X.sfx.good();
    paint();
    await sleep(1800);
    return true;
  };

  // ---------- Movimiento y casillas ----------
  const offerBottle = async (id) => {
    const s = S[id];
    if (s.c < BOTTLE_PRICE) {
      msg(`<div class="dice">🍾</div><div><b>${esc(who(id).name)}</b> no tiene pelas para la botella (cuesta ${BOTTLE_PRICE})</div>`);
      await sleep(1600);
      return;
    }
    await sync({ turn: id, step: 'bottle', msg: `¿Compras la botella de oro por ${BOTTLE_PRICE} pelas?` });
    msg(`<div class="dice">🍾</div><div><b>${esc(who(id).name)}</b> puede comprar la botella de oro…</div>`);
    const r = await waitFor(id, ['sys:buy'], 15000);
    if (r?.d?.yes) {
      s.c -= BOTTLE_PRICE;
      s.b++;
      X.sfx.fanfare();
      X.confetti(80);
      X.say(`¡${who(id).name} consigue una botella de oro!`);
      msg(`<div class="dice">🍾</div><div><b>${esc(who(id).name)}</b> ¡consigue la botella!</div>`, 'event big');
      const far = [...Array(LEN).keys()].filter((i) => sq[i] === 'blue' && Math.abs(i - bottle) > 8 && !Object.values(S).some((x) => x.pos === i));
      bottle = pick(far.length ? far : [...Array(LEN).keys()].filter((i) => sq[i] === 'blue'));
      paint();
      await sleep(2200);
    }
  };
  const offerShop = async (id) => {
    const s = S[id];
    const cheapest = Math.min(...Object.values(ITEMS).map((it) => it.p));
    if (s.c < cheapest || s.items.length >= MAX_ITEMS) return;
    await sync({ turn: id, step: 'shop', msg: '🏪 Tienda: ¿qué te llevas?' });
    msg(`<div class="dice">🏪</div><div><b>${esc(who(id).name)}</b> está de compras…</div>`);
    const r = await waitFor(id, ['sys:buy'], 20000);
    const it = r?.d?.item;
    if (it && ITEMS[it] && s.c >= ITEMS[it].p && s.items.length < MAX_ITEMS) {
      s.c -= ITEMS[it].p;
      s.items.push(it);
      X.sfx.coin();
      msg(`<div class="dice">${ITEMS[it].e}</div><div><b>${esc(who(id).name)}</b> compra ${ITEMS[it].n}</div>`);
      paint();
      await sleep(1400);
    }
  };
  // Avanza casilla a casilla; al pasar por tienda, botella, salida o banco pasa lo que toca.
  const move = async (id, steps) => {
    const dir = Math.sign(steps);
    const s = S[id];
    for (let n = 0; n < Math.abs(steps); n++) {
      s.pos = (s.pos + dir + LEN) % LEN;
      look(s.pos);
      paint();
      const tk = root.querySelector(`.tk3[data-id="${id}"]`);
      tk?.classList.remove('hop'); void tk?.offsetWidth; tk?.classList.add('hop');
      X.sfx.tick();
      await sleep(260);
      const last = n === Math.abs(steps) - 1;
      if (dir > 0 && s.pos === 0) { coins(id, 5); X.sfx.coin(); paint(); }
      if (dir > 0 && sq[s.pos] === 'bank' && !last && s.c > 0) { bank += -coins(id, -2); paint(); }
      if (dir > 0 && !last && s.pos === bottle) { hideMsg(); await offerBottle(id); }
      if (dir > 0 && !last && sq[s.pos] === 'shop') { hideMsg(); await offerShop(id); }
    }
  };
  const chooseTarget = async (id, title, list = ids().filter((o) => o !== id)) => {
    if (!list.length) return null;
    await sync({ turn: id, step: 'target', msg: title, choose: list });
    const r = await waitFor(id, ['sys:choose'], 20000);
    return list.includes(r?.d?.target) ? r.d.target : pick(list);
  };

  const land = async (id, depth = 0) => {
    const s = S[id];
    const p = who(id);
    const t = sq[s.pos];
    // Trampas de otros jugadores.
    if (traps[s.pos] && traps[s.pos] !== id) {
      const owner = traps[s.pos];
      delete traps[s.pos];
      msg(`<div class="dice">🍌</div><div><b>${esc(p.name)}</b> pisa el plátano de <b>${esc(who(owner).name)}</b></div>`);
      X.sfx.bad();
      await sleep(1300);
      if (!(await attacked(id, 'el plátano'))) { const got = -coins(id, -10); coins(owner, got); X.say(`${p.name}, resbalón de diez pelas.`); }
      paint();
      await sleep(900);
    }
    if (s.pos === bottle) { await offerBottle(id); }
    const info = SQ[t];
    if (t !== 'blue' && t !== 'red' && t !== 'start') {
      msg(`<div class="dice">${info.e}</div><div>${esc(info.n)}</div>`);
      await sync({ turn: id, step: 'event', msg: `${info.e} ${info.n}` });
      await sleep(1500);
    }
    if (t === 'blue') { coins(id, 3); X.sfx.coin(); msg(`<div class="dice">💰</div><div><b>${esc(p.name)}</b> +3 pelas</div>`); await sleep(900); }
    else if (t === 'red') { coins(id, -3); s.reds++; X.sfx.bad(); msg(`<div class="dice">💸</div><div><b>${esc(p.name)}</b> −3 pelas</div>`); await sleep(900); }
    else if (t === 'police') { coins(id, -6); X.sfx.bad(); X.say(`${p.name}, multa de seis pelas.`); }
    else if (t === 'bank') { const got = bank; bank = 0; coins(id, got); X.sfx[got ? 'fanfare' : 'bad'](); msg(`<div class="dice">🏦</div><div><b>${esc(p.name)}</b> se lleva el bote: ${got} pelas</div>`); await sleep(1500); }
    else if (t === 'shop') await offerShop(id);
    else if (t === 'fwd' && depth < 3) { await move(id, 4); return land(id, depth + 1); }
    else if (t === 'back' && depth < 3) { await move(id, -4); return land(id, depth + 1); }
    else if (t === 'warp' && depth < 3) {
      const to = pick([...Array(LEN).keys()].filter((i) => i !== s.pos));
      X.sfx.whoosh();
      s.pos = to;
      look(to);
      paint();
      await sleep(1200);
      return land(id, depth + 1);
    } else if (t === 'duel') {
      const rival = await chooseTarget(id, '⚔️ ¿A quién retas a un duelo?');
      if (rival) {
        const a = randInt(1, 10), b = randInt(1, 10);
        msg(`<div class="dice">⚔️</div><div><b>${esc(p.name)}</b> 🎲 ${a} &nbsp;vs&nbsp; 🎲 ${b} <b>${esc(who(rival).name)}</b></div>`, 'event big');
        X.sfx.bang();
        await sleep(2200);
        if (a !== b) {
          const [w, l] = a > b ? [id, rival] : [rival, id];
          const got = -coins(l, -10);
          coins(w, got);
          X.say(`Gana ${who(w).name}. ${got} pelas.`);
        } else X.say('Empate. Nadie paga.');
        paint();
        await sleep(1400);
      }
    } else if (t === 'event') {
      for (let n = 0; n < 12; n++) { msg(`<div class="dice">❓</div><div>${pick(EVENTS).t}</div>`); X.sfx.tick(); await sleep(90 + n * 12); }
      const ev = pick(EVENTS);
      msg(`<div class="dice">❓</div><div><b>${ev.t}</b></div>`, 'event big');
      X.say(ev.t.replace(/^\S+\s/, ''));
      await sleep(1600);
      const others = ids().filter((o) => o !== id);
      if (ev.k === 'party') ids().forEach((o) => coins(o, 5));
      else if (ev.k === 'payall') others.forEach((o) => coins(o, -coins(id, -3)));
      else if (ev.k === 'getall') others.forEach((o) => coins(id, -coins(o, -2)));
      else if (ev.k === 'swapcoins' && others.length) { const o = pick(others); [S[id].c, S[o].c] = [S[o].c, S[id].c]; }
      else if (ev.k === 'fwd5' && depth < 3) { await move(id, 5); return land(id, depth + 1); }
      else if (ev.k === 'back5' && depth < 3) { await move(id, -5); return land(id, depth + 1); }
      else if (ev.k === 'gift' && s.items.length < MAX_ITEMS) s.items.push(pick(Object.keys(ITEMS).filter((x) => x !== 'ladron')));
      else if (ev.k === 'movebottle') { bottle = pick([...Array(LEN).keys()].filter((i) => sq[i] === 'blue')); }
      else if (ev.k === 'leader') { const lead = rankList()[0]; coins(lead, -10); }
      X.sfx.good();
    }
    paint();
    await sleep(500);
  };

  // ---------- Objetos ----------
  const useItem = async (id, it) => {
    const s = S[id];
    s.items.splice(s.items.indexOf(it), 1);
    s.used++;
    const p = who(id);
    msg(`<div class="dice">${ITEMS[it].e}</div><div><b>${esc(p.name)}</b> usa ${ITEMS[it].n}</div>`, 'event big');
    X.sfx.whoosh();
    paint();
    await sleep(1400);
    const mod = { dice: 1, plus: 0, fixed: null };
    if (it === 'dado2') mod.dice = 2;
    else if (it === 'cohete') mod.plus = 5;
    else if (it === 'escudo') s.shield = true;
    else if (it === 'platano') { traps[s.pos] = id; X.say('Cuidado dónde pisáis.'); }
    else if (it === 'trucado') {
      await sync({ turn: id, step: 'pick', msg: '🎯 ¿Qué número quieres sacar?' });
      const r = await waitFor(id, ['sys:choose'], 15000);
      mod.fixed = Math.max(1, Math.min(10, Number(r?.d?.n) || randInt(1, 10)));
    } else if (TARGETED.includes(it)) {
      const target = await chooseTarget(id, `${ITEMS[it].e} ¿A quién se lo haces?`, it === 'ladron' ? ids().filter((o) => o !== id && S[o].b > 0) : undefined);
      if (target && !(await attacked(target, ITEMS[it].n))) {
        const t = who(target);
        if (it === 'iman') { const got = -coins(target, -8); coins(id, got); msg(`<div class="dice">🧲</div><div><b>${esc(p.name)}</b> le roba ${got} pelas a <b>${esc(t.name)}</b></div>`); }
        else if (it === 'cambiazo') { [S[id].pos, S[target].pos] = [S[target].pos, S[id].pos]; look(S[id].pos); msg(`<div class="dice">🔀</div><div><b>${esc(p.name)}</b> ⇄ <b>${esc(t.name)}</b></div>`); }
        else if (it === 'ladron') { S[target].b--; S[id].b++; X.sfx.fanfare(); msg(`<div class="dice">🥷</div><div><b>${esc(p.name)}</b> le roba una botella a <b>${esc(t.name)}</b></div>`, 'event big'); X.say(`¡${p.name} le roba una botella a ${t.name}!`); }
        X.sfx.bad();
        paint();
        await sleep(2000);
      } else if (!target) { msg(`<div class="dice">${ITEMS[it].e}</div><div>No hay a quién. Objeto desperdiciado.</div>`); await sleep(1400); }
    }
    paint();
    return mod;
  };

  const turn = async (id) => {
    const s = S[id];
    const p = who(id);
    look(s.pos);
    msg(`${avatarHtml(p, 80)}<div>Turno de <b>${esc(p.name)}</b></div>`, 'turn');
    X.say(`Turno de ${p.name}.`);
    let mod = { dice: 1, plus: 0, fixed: null };
    if (s.items.length) {
      await sync({ turn: id, step: 'menu', msg: 'Tira el dado o usa un objeto' });
      const r = await waitFor(id, ['sys:roll', 'sys:item'], 25000);
      if (r?.t === 'sys:item' && s.items.includes(r.d.item)) mod = await useItem(id, r.d.item);
      if (r?.t === 'sys:roll') return roll(id, mod, true);
    }
    return roll(id, mod, false);
  };
  const roll = async (id, mod, already) => {
    const p = who(id);
    if (!already && mod.fixed === null) {
      await sync({ turn: id, step: 'roll', msg: `Tira ${p.name}` });
      msg(`${avatarHtml(p, 70)}<div>Tira <b>${esc(p.name)}</b></div><small>Agita el móvil o pulsa TIRAR</small>`, 'turn');
      await waitFor(id, ['sys:roll'], 20000);
    }
    let total = 0;
    const faces = [];
    for (let d = 0; d < mod.dice; d++) faces.push(mod.fixed ?? randInt(1, 10));
    for (let n = 0; n < 10; n++) { msg(`<div class="dice d10">${faces.map(() => randInt(1, 10)).join(' · ')}</div>`, 'turn'); X.sfx.tock(); await sleep(60 + n * 12); }
    total = faces.reduce((a, b) => a + b, 0) + mod.plus;
    msg(`<div class="dice d10">${faces.join(' + ')}${mod.plus ? ` + 🚀${mod.plus}` : ''}</div><div><b>${esc(p.name)}</b> avanza ${total}</div>`, 'turn');
    X.sfx.coin();
    await sync({ turn: id, step: 'move', msg: `${p.name} avanza ${total}` });
    await sleep(1000);
    hideMsg();
    await move(id, total);
    await land(id);
  };

  try {
    mount();
    overview();
    await sync();
    msg('<div class="dice">🎲</div><div>¡Bienvenidos al Barrio del Jaleo!</div><small>Pasad por la 🍾 con 20 pelas para comprar la botella de oro. Gana quien más botellas tenga.</small>');
    X.say(`Bienvenidos al Barrio del Jaleo. ${rounds} rondas. Gana quien tenga más botellas de oro. Las tiendas venden cosas para fastidiar a los demás.`);
    await sleep(6500);
    for (round = 1; round <= rounds && !X.quit(); round++) {
      for (const p of X.online()) if (!S[p.id]) { S[p.id] = { pos: 0, c: 10, b: 0, items: [], shield: false, mg: 0, reds: 0, used: 0 }; order.push(p.id); }
      mount();
      overview();
      if (round === rounds) { X.say('¡Última ronda!'); msg('<div class="dice">⏰</div><div><b>¡Última ronda!</b></div>', 'event big'); }
      else msg(`<div class="dice">🎲</div><div>Ronda ${round} de ${rounds}</div>`);
      await sync({ msg: `Ronda ${round} de ${rounds}` });
      await sleep(2600);
      for (const id of order) {
        if (X.quit()) break;
        if (!X.isOn(id)) continue;
        await turn(id);
        await sleep(400);
      }
      if (X.quit()) break;
      overview();
      // Minijuego de final de ronda: reparte pelas.
      const n = ids().length;
      const pool = GAME_LIST.filter((g) => !SLOW.includes(g.id) && n >= g.min && !recent.includes(g.id));
      const g = pick(pool.length ? pool : GAME_LIST.filter((x) => n >= x.min && !SLOW.includes(x.id)));
      recent.push(g.id);
      if (recent.length > 8) recent.shift();
      msg(`<div class="dice">${g.emoji}</div><div>¡Minijuego!</div><small><b>${esc(g.name)}</b></small>`);
      await sync({ msg: `Minijuego: ${g.name}` });
      await sleep(2800);
      const prize = (pts) => {
        const rp = rankPoints(groupsFromScores(Object.fromEntries(ids().map((id) => [id, pts[id] || 0]))));
        return Object.fromEntries(ids().map((id) => [id, rp[id] >= 100 ? 10 : rp[id] >= 70 ? 6 : rp[id] >= 50 ? 4 : 2]));
      };
      const pts = await X.runGame(g, round - 1, 0, {
        board: true,
        right: (pp) => { const pz = prize(pp); return { title: '💰 Pelas para el tablero', html: ids().sort((a, b) => pz[b] - pz[a]).map((id) => `<div class="trow">${avatarHtml(who(id), 36)}<span class="rname">${esc(who(id).name)}</span><span class="rpts">+${pz[id]}</span></div>`).join('') }; },
      });
      if (X.quit()) break;
      const pz = prize(pts || {});
      for (const id of ids()) { coins(id, pz[id]); S[id].mg += pz[id]; }
      await X.setState({ phase: 'board', game: null });
    }
    if (!X.quit()) {
      mount();
      overview();
      await sync({ msg: '🏆 Recuento final' });
      msg('<div class="dice">🏆</div><div><b>¡Premios especiales!</b></div>', 'event big');
      X.say('Fin de la partida. Pero antes, los premios especiales.');
      await sleep(3500);
      const awards = shuffle([
        { n: 'El rey de los minijuegos', k: 'mg', e: '🎮' },
        { n: 'El más pringado (más casillas rojas)', k: 'reds', e: '🤡' },
        { n: 'El más rico', k: 'c', e: '💰' },
        { n: 'El más tramposo (más objetos usados)', k: 'used', e: '😈' },
      ]).slice(0, 2);
      for (const a of awards) {
        const max = Math.max(...order.map((id) => S[id][a.k]));
        const winners = order.filter((id) => S[id][a.k] === max && max > 0);
        winners.forEach((id) => { S[id].b++; });
        msg(`<div class="dice">${a.e}</div><div><b>${esc(a.n)}</b></div><div>${winners.length ? winners.map((id) => `${avatarHtml(who(id), 50)} ${esc(who(id).name)}`).join(' ') : 'Nadie'} <em>+1 🍾</em></div>`, 'event big');
        X.sfx.fanfare();
        X.say(`${a.n}: ${winners.map((id) => who(id).name).join(' y ') || 'nadie'}. Una botella más.`);
        paint();
        await sleep(4200);
      }
      const list = rankList().map((id) => who(id));
      const w = list[0];
      msg(`${avatarHtml(w, 110)}<div><b>${esc(w.name)}</b> gana el Barrio del Jaleo</div>`, 'event big');
      X.confetti(160);
      X.say(`¡${w.name} gana el Barrio del Jaleo!`);
      await sync({ msg: `🏆 ¡${w.name} ha ganado!` });
      await sleep(4500);
      await X.finalScreen({ list, label: (p) => `${S[p.id].b} 🍾 · ${S[p.id].c} 💰`, title: '🎲 Fin del Barrio del Jaleo 🎲' });
    }
  } finally {
    removeEventListener('resize', resize);
    await X.setState({ board: null });
  }
}
