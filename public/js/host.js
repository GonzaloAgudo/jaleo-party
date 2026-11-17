// Pantalla grande: crea la sala, lleva el lobby, ejecuta los minijuegos y reparte puntos.
import { r, D, now } from './fb.js';
import { esc, el, shuffle, pick, sleep, sfx, say, audio, setMuted, muted, setVoice, voiceOn, avatarHtml, COLORS } from './util.js';
import { GAMES, GAME_LIST, TAGS } from './games/index.js';
import { runBoard } from './board.js';

const app = document.getElementById('app');
const fx = document.getElementById('fx');
const hud = document.getElementById('hud');

let code = null;
let players = {};
let inputs = {};
let state = { phase: 'lobby', seq: 0 };
let evHandler = null;
let sysHandler = null;
let busy = false;
let abortGame = null;
let quitToLobby = false;
const known = new Set();

const ROOT = () => `rooms/${code}`;
const playUrl = () => new URL(`play.html?c=${code}`, location.href).href;

function online() {
  return Object.entries(players)
    .filter(([, p]) => p && p.on && p.name)
    .map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => (a.joined || 0) - (b.joined || 0));
}
const allPlayers = () => Object.entries(players).filter(([, p]) => p && p.name).map(([id, p]) => ({ id, ...p }));

function setState(patch) {
  Object.assign(state, patch);
  return D.update(r(`${ROOT()}/state`), patch);
}

export function banner(html, ms = 1400, cls = '') {
  const b = el(`<div class="banner ${cls}"><span>${html}</span></div>`);
  fx.append(b);
  setTimeout(() => b.remove(), ms);
}

function confetti(n = 120) {
  const box = el('<div class="confetti"></div>');
  const cols = ['#ff3b6b', '#ffb000', '#2ee59d', '#3db8ff', '#b36bff', '#fff'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = pick(cols);
    c.style.animationDelay = Math.random() * 1.5 + 's';
    c.style.animationDuration = 2.5 + Math.random() * 2 + 's';
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.append(c);
  }
  fx.append(box);
  setTimeout(() => box.remove(), 6000);
}

// ---------------- Pantalla inicial ----------------
function startScreen() {
  const prev = sessionStorage.getItem('jaleo_host');
  app.innerHTML = `
    <div class="start">
      <div class="logo big">JALEO<small>party</small></div>
      <p class="tag">Minijuegos para destrozar amistades. Esta pantalla es la tele; los móviles, los mandos.</p>
      <button class="btn huge" id="create">🎉 Crear sala</button>
      ${prev ? `<button class="btn ghost" id="resume">Volver a la sala ${esc(prev)}</button>` : ''}
      <p class="small">Consejo: pon esta ventana a pantalla completa (F11) y sube el volumen.</p>
    </div>`;
  document.getElementById('create').onclick = () => { audio(); createRoom(); };
  const rb = document.getElementById('resume');
  if (rb) rb.onclick = () => { audio(); attach(prev); };
}

async function createRoom() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c = '';
  for (let i = 0; i < 30; i++) {
    c = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join('');
    const s = await D.get(r(`rooms/${c}/meta`));
    if (!s.exists()) break;
  }
  await D.set(r(`rooms/${c}`), { meta: { created: D.serverTimestamp() }, state: { phase: 'lobby', seq: 0 } });
  cleanupOldRooms();
  attach(c);
}

// Borra salas abandonadas de hace más de 12 horas.
async function cleanupOldRooms() {
  try {
    const q = D.query(r('rooms'), D.orderByChild('meta/created'), D.endAt(now() - 12 * 3600e3), D.limitToFirst(25));
    const s = await D.get(q);
    const upd = {};
    s.forEach((c) => { upd[c.key] = null; });
    if (Object.keys(upd).length) await D.update(r('rooms'), upd);
  } catch (e) { console.warn('limpieza', e); }
}

async function attach(c) {
  code = c;
  sessionStorage.setItem('jaleo_host', c);
  const st = (await D.get(r(`${ROOT()}/state`))).val();
  if (!st) { sessionStorage.removeItem('jaleo_host'); return startScreen(); }
  state = { ...st, phase: 'lobby' };
  await setState({ phase: 'lobby', game: null });

  D.set(r(`${ROOT()}/meta/hostOn`), true);
  D.onDisconnect(r(`${ROOT()}/meta/hostOn`)).set(false);

  D.onValue(r(`${ROOT()}/players`), (s) => { players = s.val() || {}; onPlayers(); });
  D.onValue(r(`${ROOT()}/in`), (s) => { inputs = s.val() || {}; });
  const evRef = r(`${ROOT()}/ev`);
  const startKey = D.push(evRef).key;
  D.onChildAdded(D.query(evRef, D.orderByKey(), D.startAfter(startKey)), (s) => dispatch(s.val()));

  renderHud();
  lobby();
}

function renderHud() {
  hud.innerHTML = `
    <div class="hud-code">${esc(location.host)}/play · <b>${code}</b></div>
    <div class="hud-btns">
      <button id="hVoice" title="Locutor">${voiceOn ? '🗣️' : '🤐'}</button>
      <button id="hMute" title="Sonido">${muted ? '🔇' : '🔊'}</button>
      <button id="hFs" title="Pantalla completa">⛶</button>
    </div>`;
  document.getElementById('hMute').onclick = () => { setMuted(!muted); renderHud(); };
  document.getElementById('hVoice').onclick = () => { setVoice(!voiceOn); renderHud(); };
  document.getElementById('hFs').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
  };
}

const JOIN_LINES = [
  'Ha llegado {n}. Escondan las bebidas.',
  '{n} está aquí. Que alguien vigile la nevera.',
  'Hola, {n}. Nadie te esperaba, pero vale.',
  '{n} se une a la fiesta. Bajamos el nivel medio.',
  'Atención: {n} ha entrado. Guardad los objetos de valor.',
  '{n} ha llegado con ganas de humillar a alguien.',
];

function onPlayers() {
  const on = online();
  for (const p of on) {
    if (!known.has(p.id)) {
      known.add(p.id);
      if (state.phase === 'lobby') { sfx.join(); say(pick(JOIN_LINES).replace('{n}', p.name)); }
    }
  }
  // Si dos jugadores entraron a la vez con el mismo color, el último cambia.
  const used = new Set();
  for (const p of on) {
    if (used.has(p.color)) {
      const free = COLORS.find((c) => !used.has(c) && !on.some((q) => q.color === c));
      if (free) { D.set(r(`${ROOT()}/players/${p.id}/color`), free); p.color = free; }
    }
    used.add(p.color);
  }
  const vipOk = on.some((p) => p.id === state.vip);
  if (!vipOk && on.length) setState({ vip: on[0].id });
  if (!on.length && state.vip) setState({ vip: null });
  if (state.phase === 'lobby') renderPlayers();
  if (sysHandler?.players) sysHandler.players();
}

function dispatch(e) {
  if (!e || !e.t) return;
  const d = e.d || {};
  if (e.t.startsWith('sys:')) {
    const isVip = e.p === state.vip;
    if (e.t === 'sys:pick' && state.phase === 'lobby' && isVip) {
      if (d.board) startBoard(typeof d.board === 'number' ? d.board : 10); else if (d.fiesta) startFiesta(d.fiesta); else if (d.game) startSingle(d.game);
    } else if (e.t === 'sys:abort' && isVip && state.phase === 'play') {
      abortGame?.();
    } else if (e.t === 'sys:lobby' && isVip && state.phase === 'board') {
      quitToLobby = true;
      sysHandler?.skip?.();
    } else if (sysHandler?.ev) {
      sysHandler.ev(e.p, e.t, d, isVip);
    }
    return;
  }
  if (state.phase === 'play' && evHandler) {
    try { evHandler(e.p, e.t, d); } catch (err) { console.error(err); }
  }
}

addEventListener('keydown', (k) => {
  if (k.key === 'Escape' && state.phase === 'play') abortGame?.();
  if ((k.key === ' ' || k.key === 'Enter') && sysHandler?.skip) sysHandler.skip();
});

// ---------------- Lobby ----------------
function lobby() {
  sysHandler = null;
  evHandler = null;
  const url = playUrl();
  let qrSvg = '';
  try {
    const q = window.qrcode(0, 'M');
    q.addData(url);
    q.make();
    qrSvg = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  } catch { qrSvg = '<p>(QR no disponible)</p>'; }
  app.innerHTML = `
    <div class="lobby">
      <div class="lobby-left card">
        <div class="logo">JALEO<small>party</small></div>
        <div class="qr">${qrSvg}</div>
        <div class="join-url">Escanea o entra en<br><b>${esc(location.host)}/play.html</b></div>
        <div class="code-label">CÓDIGO DE SALA</div>
        <div class="code">${code}</div>
      </div>
      <div class="lobby-right">
        <div class="row-head"><h2>Jugadores <span id="pcount"></span></h2><span class="small">👑 elige desde su móvil · clic en un jugador para echarlo</span></div>
        <div class="plist" id="plist"></div>
        <div class="modes">
          <button class="btn" data-f="5">🎉 Fiesta rápida<small>5 juegos al azar</small></button>
          <button class="btn" data-f="8">🔥 Fiesta larga<small>8 juegos al azar</small></button>
          <button class="btn" data-f="99">💀 Maratón<small>todos los juegos</small></button>
          <button class="btn alt" data-b="10">🎲 Tablero<small>10 rondas · pelas, tiendas y botellas</small></button>
        </div>
        <div class="ggrid">
          ${GAME_LIST.map((g) => `
            <button class="gcard" data-g="${g.id}" style="--tc:${TAGS[g.tag].color}">
              <span class="ge">${g.emoji}</span>
              <span class="gn">${esc(g.name)}</span>
              <span class="gt">${TAGS[g.tag].label}${g.min > 2 ? ` · ${g.min}+ jug.` : ''}</span>
            </button>`).join('')}
        </div>
      </div>
    </div>`;
  app.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => startFiesta(+b.dataset.f); });
  app.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => startSingle(b.dataset.g); });
  app.querySelector('[data-b]').onclick = () => startBoard(10);
  renderPlayers();
}

function renderPlayers() {
  const box = document.getElementById('plist');
  if (!box) return;
  const ps = allPlayers().sort((a, b) => (a.joined || 0) - (b.joined || 0));
  document.getElementById('pcount').textContent = `(${online().length})`;
  box.innerHTML = ps.length ? ps.map((p) => `
    <div class="pchip ${p.on ? '' : 'off'}" data-id="${p.id}" style="--c:${p.color}">
      ${avatarHtml(p, 54)}<span class="pn">${p.id === state.vip ? '👑 ' : ''}${esc(p.name)}</span>
      <span class="ps">${p.score || 0} pts</span>
    </div>`).join('') : '<div class="empty">Esperando a que alguien se atreva a entrar…</div>';
  box.querySelectorAll('.pchip').forEach((c) => {
    c.onclick = () => {
      const p = players[c.dataset.id];
      if (p && confirm(`¿Echar a ${p.name} de la sala?`)) D.remove(r(`${ROOT()}/players/${c.dataset.id}`));
    };
  });
}

// ---------------- Flujo de partida ----------------
async function startFiesta(n) {
  if (busy) return;
  const roster = online();
  if (!roster.length) return banner('Primero que entre alguien 🙄', 1800);
  busy = true;
  quitToLobby = false;
  try {
    const upd = {};
    for (const p of allPlayers()) upd[`players/${p.id}/score`] = 0;
    await D.update(r(ROOT()), upd);
    const list = shuffle(GAME_LIST.filter((g) => roster.length >= g.min)).slice(0, n);
    say(pick(['Empieza la fiesta. Que nadie llore.', 'Vamos allá. Las amistades no están garantizadas.', 'Arranca el jaleo. Suerte, la vais a necesitar.']));
    for (let i = 0; i < list.length && !quitToLobby; i++) await runGame(list[i], i, list.length);
    if (!quitToLobby) await finalScreen();
  } catch (e) { console.error(e); } finally {
    busy = false;
    await setState({ phase: 'lobby', game: null });
    lobby();
  }
}

async function startBoard(rounds = 10) {
  if (busy) return;
  if (!online().length) return banner('Primero que entre alguien 🙄', 1800);
  busy = true;
  quitToLobby = false;
  try {
    const upd = {};
    for (const p of allPlayers()) upd[`players/${p.id}/score`] = 0;
    await D.update(r(ROOT()), upd);
    await setState({ phase: 'board', game: null });
    await runBoard({
      app,
      online,
      isOn: (id) => !!players[id]?.on,
      player: (id) => (players[id]?.name ? { id, ...players[id] } : null),
      setState,
      setSys: (h) => { sysHandler = h; },
      runGame,
      finalScreen,
      say,
      sfx,
      confetti,
      quit: () => quitToLobby,
    }, rounds);
  } catch (e) { console.error(e); } finally {
    busy = false;
    await setState({ phase: 'lobby', game: null });
    lobby();
  }
}

async function startSingle(id) {
  if (busy) return;
  if (!online().length) return banner('Primero que entre alguien 🙄', 1800);
  busy = true;
  quitToLobby = false;
  try { await runGame(GAMES[id], 0, 1); } catch (e) { console.error(e); } finally {
    busy = false;
    await setState({ phase: 'lobby', game: null });
    lobby();
  }
}

async function runGame(g, idx, total, opts = {}) {
  const roster = online();
  if (roster.length < g.min) {
    banner(`${esc(g.name)} necesita ${g.min} jugadores`, 2200);
    await sleep(2200);
    return {};
  }
  await D.update(r(ROOT()), { g: null, in: null, ev: null });
  inputs = {};
  await setState({ phase: 'intro', game: g.id, seq: (state.seq || 0) + 1, roster: roster.map((p) => p.id), idx, total, last: null });
  await intro(g, roster, idx, total);
  await setState({ phase: 'play' });
  const res = await play(g, roster);
  const pts = res.points || {};
  const upd = {};
  for (const p of roster) {
    pts[p.id] = Math.round(pts[p.id] || 0);
    upd[`players/${p.id}/score`] = (players[p.id]?.score || 0) + pts[p.id];
  }
  await D.update(r(ROOT()), { ...upd, g: null });
  await setState({ phase: 'results', last: pts });
  await results(g, roster, pts, res.note, idx, total, opts);
  return pts;
}

function intro(g, roster, idx, total) {
  return new Promise((resolve) => {
    const ready = new Set();
    const T = 30;
    const tag = TAGS[g.tag];
    app.innerHTML = `
      <div class="intro" style="--tc:${tag.color}">
        ${total > 1 ? `<div class="step">Juego ${idx + 1} de ${total}</div>` : ''}
        <div class="ie">${g.emoji}</div>
        <div class="itag">${tag.label}</div>
        <h1>${esc(g.name)}</h1>
        <p class="idesc">${g.desc}</p>
        <ul class="how">${g.how.map((h) => `<li>${h}</li>`).join('')}</ul>
        <div class="ready" id="ready"></div>
        <div class="bar"><i id="ibar"></i></div>
        <p class="small">Pulsad «¡Listo!» en el móvil · espacio para empezar ya</p>
      </div>`;
    say(`${g.name}. ${g.say || ''}`);
    const paint = () => {
      document.getElementById('ready').innerHTML = roster.map((p) => `
        <span class="rchip ${ready.has(p.id) ? 'ok' : ''}">${avatarHtml(p, 40)}${esc(p.name)}</span>`).join('');
    };
    paint();
    const t0 = Date.now();
    const bar = document.getElementById('ibar');
    const iv = setInterval(() => {
      const f = (Date.now() - t0) / (T * 1000);
      bar.style.width = `${Math.min(100, f * 100)}%`;
      if (f >= 1) done();
    }, 100);
    let fin = false;
    function done() {
      if (fin) return;
      fin = true;
      clearInterval(iv);
      sysHandler = null;
      speechSynthesis?.cancel();
      resolve();
    }
    sysHandler = {
      ev: (pid, t) => {
        if (t === 'sys:ready') {
          ready.add(pid);
          sfx.blip();
          paint();
          if (roster.every((p) => ready.has(p.id) || !players[p.id]?.on)) setTimeout(done, 600);
        }
      },
      skip: done,
    };
  });
}

function makeH(g, roster, resolve) {
  const timers = new Set();
  const cleanups = [];
  const stage = el('<div class="stage"></div>');
  app.replaceChildren(stage);
  const R = (p) => r(`${ROOT()}/g/${p}`);
  const H = {
    code,
    players: roster,
    stage,
    ended: false,
    now,
    say,
    sfx,
    banner,
    confetti,
    player: (id) => roster.find((p) => p.id === id),
    online: (id) => !!players[id]?.on,
    pub: (o) => D.set(R('pub'), o),
    pubUp: (o) => D.update(R('pub'), o),
    priv: (pid, o) => D.set(R(`priv/${pid}`), o),
    privUp: (pid, o) => D.update(R(`priv/${pid}`), o),
    privMany: (map) => {
      const upd = {};
      for (const [pid, o] of Object.entries(map)) upd[`priv/${pid}`] = o;
      return D.update(r(`${ROOT()}/g`), upd);
    },
    ref: (p) => R(p),
    buzz: (pid, pattern = 200) => D.set(R(`buzz/${pid}`), { n: Date.now() + Math.random(), p: pattern }),
    on: (fn) => { evHandler = fn; },
    input: (pid) => inputs[pid] || {},
    after(ms, fn) {
      const t = setTimeout(() => { timers.delete(t); if (!H.ended) fn(); }, ms);
      timers.add(t);
      return t;
    },
    every(ms, fn) {
      const t = setInterval(() => { if (!H.ended) fn(); }, ms);
      timers.add(t);
      return t;
    },
    wait: (ms) => new Promise((res) => H.after(ms, res)),
    // Espera hasta `ms` o hasta que alguien llame a la función `done` que recibe `fn`.
    // Los temporizadores creados dentro de `setup` se paran al terminar la espera,
    // para que no sigan vivos en la ronda siguiente.
    waitUntil(ms, setup) {
      return new Promise((res) => {
        let fin = false;
        const mine = [];
        const done = () => {
          if (fin || H.ended) return;
          fin = true;
          for (const t of mine) { clearTimeout(t); clearInterval(t); timers.delete(t); }
          res();
        };
        mine.push(H.after(ms, done));
        const before = new Set(timers);
        setup?.(done);
        for (const t of timers) if (!before.has(t)) mine.push(t);
      });
    },
    loop(fn) {
      let last = performance.now();
      const step = (t) => {
        if (H.ended) return;
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        try { fn(dt, t / 1000); } catch (e) { console.error(e); }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    canvas() {
      const cv = el('<canvas class="gcv"></canvas>');
      stage.prepend(cv);
      const ctx = cv.getContext('2d');
      const o = { cv, ctx, W: 0, H: 0 };
      const fit = () => {
        const dpr = Math.min(2, devicePixelRatio || 1);
        o.W = innerWidth;
        o.H = innerHeight;
        cv.width = o.W * dpr;
        cv.height = o.H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      fit();
      addEventListener('resize', fit);
      cleanups.push(() => removeEventListener('resize', fit));
      return o;
    },
    html(s) { const n = el(s); stage.append(n); return n; },
    async countdown() {
      for (const n of ['3', '2', '1']) {
        banner(n, 700, 'count');
        sfx.count();
        await H.wait(750);
      }
      banner('¡YA!', 800, 'count go');
      sfx.go();
    },
    onEnd: (fn) => cleanups.push(fn),
    end(points = {}, note = '') {
      if (H.ended) return;
      H.ended = true;
      timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
      cleanups.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
      evHandler = null;
      abortGame = null;
      fx.innerHTML = '';
      resolve({ points, note });
    },
  };
  return H;
}

function play(g, roster) {
  return new Promise((resolve) => {
    const H = makeH(g, roster, resolve);
    abortGame = () => H.end({}, 'Minijuego cancelado. Nadie gana nada, como en la vida.');
    Promise.resolve().then(() => g.host(H)).catch((err) => {
      console.error(err);
      H.end({}, `Ups, el juego ha petado: ${err.message}`);
    });
  });
}

const WIN_LINES = ['{n} está on fire.', '{n}, ¿has estado entrenando a escondidas?', 'Aplausos para {n}. O no, que se lo va a creer.', '{n} gana. Que alguien le pida un control antidoping.', '{n} acaba de demostrar que no tiene vida social.'];
const LOSE_LINES = ['{n}, eso ha sido lamentable.', '{n} juega como conduce: fatal.', '{n}, ¿estabas jugando o contestando wasaps?', '{n} ha jugado como si llevara seis cubatas. Y a lo mejor los lleva.', '{n}, último. Ni tu madre te defendería.', '{n}, deja el móvil y piensa en lo que has hecho.'];

function results(g, roster, pts, note, idx, total, opts = {}) {
  return new Promise((resolve) => {
    const sorted = roster.slice().sort((a, b) => (pts[b.id] || 0) - (pts[a.id] || 0));
    const totals = roster.map((p) => ({ ...p, score: players[p.id]?.score || 0 })).sort((a, b) => b.score - a.score);
    const maxT = Math.max(1, ...totals.map((p) => p.score));
    const isLast = idx + 1 >= total;
    const right = opts.right ? opts.right(pts) : null;
    app.innerHTML = `
      <div class="results">
        <h1>${g.emoji} ${esc(g.name)}</h1>
        ${note ? `<p class="note">${note}</p>` : ''}
        <div class="rcols">
          <div class="rcol card">
            <h3>Esta ronda</h3>
            ${sorted.map((p, i) => `
              <div class="rrow" style="animation-delay:${i * 0.12}s">
                <span class="rpos">${i + 1}</span>${avatarHtml(p, 44)}<span class="rname">${esc(p.name)}</span>
                <span class="rpts">+${pts[p.id] || 0}</span>
              </div>`).join('')}
          </div>
          <div class="rcol card">
            <h3>${right ? right.title : total > 1 ? 'Clasificación' : 'Puntos totales'}</h3>
            ${right ? right.html : totals.map((p) => `
              <div class="trow">
                ${avatarHtml(p, 36)}<span class="rname">${esc(p.name)}</span>
                <span class="tbar"><i style="width:${(p.score / maxT) * 100}%;background:${p.color}"></i></span>
                <span class="rpts">${p.score}</span>
              </div>`).join('')}
          </div>
        </div>
        <p class="small">${opts.board ? 'Volvemos al tablero…' : isLast ? 'Último juego…' : 'Siguiente juego en breve'} · 👑 puede pulsar «Seguir» · espacio para continuar</p>
        <div class="bar"><i id="rbar"></i></div>
      </div>`;
    sfx.fanfare();
    if (sorted.length > 1) {
      const w = sorted[0], l = sorted[sorted.length - 1];
      say(pick(WIN_LINES).replace('{n}', w.name) + ' ' + pick(LOSE_LINES).replace('{n}', l.name));
    } else if (sorted.length) say(pick(WIN_LINES).replace('{n}', sorted[0].name));
    const T = 14000;
    const t0 = Date.now();
    const bar = document.getElementById('rbar');
    const iv = setInterval(() => {
      bar.style.width = `${Math.min(100, ((Date.now() - t0) / T) * 100)}%`;
      if (Date.now() - t0 > T) done();
    }, 100);
    let fin = false;
    function done() {
      if (fin) return;
      fin = true;
      clearInterval(iv);
      sysHandler = null;
      speechSynthesis?.cancel();
      resolve();
    }
    sysHandler = {
      ev: (pid, t, d, isVip) => {
        if (!isVip) return;
        if (t === 'sys:next') done();
        if (t === 'sys:lobby') { quitToLobby = true; done(); }
      },
      skip: done,
    };
  });
}

function finalScreen(opts = {}) {
  return new Promise(async (resolve) => {
    await setState({ phase: 'final', finalOrder: opts.list ? opts.list.map((p) => p.id) : null });
    const ps = opts.list || allPlayers().sort((a, b) => (b.score || 0) - (a.score || 0));
    const label = opts.label || ((p) => `${p.score || 0} pts`);
    const [p1, p2, p3] = ps;
    const slot = (p, n, h) => p ? `
      <div class="pod p${n}">
        <div class="pav">${avatarHtml(p, n === 1 ? 140 : 100)}</div>
        <div class="pname">${esc(p.name)}</div>
        <div class="ppts">${esc(label(p))}</div>
        <div class="pblock" style="height:${h}px">${n}</div>
      </div>` : '<div class="pod"></div>';
    app.innerHTML = `
      <div class="final">
        <h1>${opts.title || '🏆 Fin de la fiesta 🏆'}</h1>
        <div class="podium">${slot(p2, 2, 160)}${slot(p1, 1, 240)}${slot(p3, 3, 110)}</div>
        <div class="rest">${ps.slice(3).map((p, i) => `<span>${i + 4}. ${esc(p.name)} · ${esc(label(p))}</span>`).join('')}</div>
        <p class="small">Espacio o 👑 para volver al menú</p>
      </div>`;
    sfx.fanfare();
    confetti(200);
    if (p1) {
      const last = ps[ps.length - 1];
      say(`El ganador de la noche es... ${p1.name}! ${ps.length > 2 ? `Y en último lugar, con todo el cariño del mundo, ${last.name}. Tú invitas a la siguiente ronda.` : ''}`, { rate: 1 });
    }
    let fin = false;
    const done = () => { if (fin) return; fin = true; sysHandler = null; resolve(); };
    setTimeout(done, 45000);
    sysHandler = { ev: (pid, t, d, isVip) => { if (isVip && (t === 'sys:next' || t === 'sys:lobby')) done(); }, skip: done };
  });
}

startScreen();
