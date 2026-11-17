// Mando: el móvil de cada jugador. Se une a la sala, envía toques y sensores, y
// muestra la parte privada de cada minijuego.
import { r, D, now } from './fb.js';
import { AVATARS, COLORS, MAX_PLAYERS, esc, el, uid, clamp, avatarHtml, pick } from './util.js';
import { GAMES, GAME_LIST, TAGS } from './games/index.js';
import { ITEMS } from './board.js';

const app = document.getElementById('app');
const top = document.getElementById('top');
const qs = new URLSearchParams(location.search);
let code = (qs.get('c') || localStorage.getItem('jaleo_code') || '').toUpperCase();
let pid = sessionStorage.getItem('jaleo_pid');
if (!pid) { pid = uid(); sessionStorage.setItem('jaleo_pid', pid); }

let players = {};
let state = {};
let hostOn = true;
let renderedKey = '';
let mounted = null;
let kicked = false;
const unsubs = [];

// ---------------- Sensores ----------------
const sensor = { motionSeen: false, orientSeen: false, o: { a: 0, b: 0, g: 0 } };
const motionSubs = new Set();
const orientSubs = new Set();
let lastMotionT = 0;

function onMotion(e) {
  const t = performance.now();
  const dt = lastMotionT ? Math.min(0.1, (t - lastMotionT) / 1000) : 0.016;
  lastMotionT = t;
  const a = e.acceleration;
  const ag = e.accelerationIncludingGravity;
  let mag = 0;
  if (a && a.x != null) mag = Math.hypot(a.x, a.y, a.z);
  else if (ag && ag.x != null) mag = Math.abs(Math.hypot(ag.x, ag.y, ag.z) - 9.81);
  else return;
  const rr = e.rotationRate;
  const rot = rr && rr.alpha != null ? Math.hypot(rr.alpha, rr.beta, rr.gamma) : 0;
  sensor.motionSeen = true;
  const m = { mag, rot, dt, ax: a?.x ?? 0, ay: a?.y ?? 0, az: a?.z ?? 0 };
  motionSubs.forEach((f) => f(m));
}
function onOrient(e) {
  if (e.beta == null) return;
  sensor.orientSeen = true;
  sensor.o = { a: e.alpha || 0, b: e.beta, g: e.gamma || 0 };
  orientSubs.forEach((f) => f(sensor.o));
}
addEventListener('devicemotion', onMotion);
addEventListener('deviceorientation', onOrient);

// En iOS hay que pedir permiso desde un toque del usuario.
function askSensors() {
  const ps = [];
  try {
    if (typeof DeviceMotionEvent?.requestPermission === 'function') ps.push(DeviceMotionEvent.requestPermission().catch(() => 'denied'));
    if (typeof DeviceOrientationEvent?.requestPermission === 'function') ps.push(DeviceOrientationEvent.requestPermission().catch(() => 'denied'));
  } catch { /* navegador sin soporte */ }
  return Promise.all(ps);
}

// Micrófono (para los juegos de gritar). Se pide desde un toque del usuario.
const mic = { analyser: null, buf: null, denied: false };
async function askMic() {
  if (mic.analyser || mic.denied) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    await ac.resume();
    const src = ac.createMediaStreamSource(stream);
    mic.analyser = ac.createAnalyser();
    mic.analyser.fftSize = 1024;
    mic.buf = new Float32Array(mic.analyser.fftSize);
    src.connect(mic.analyser);
  } catch (e) {
    console.warn('micro', e);
    mic.denied = true;
  }
}
// Volumen actual en decibelios (aprox. -100 silencio absoluto, 0 saturación).
function micDb() {
  if (!mic.analyser) return null;
  mic.analyser.getFloatTimeDomainData(mic.buf);
  let s = 0;
  for (let i = 0; i < mic.buf.length; i++) s += mic.buf[i] * mic.buf[i];
  return 20 * Math.log10(Math.sqrt(s / mic.buf.length) + 1e-6);
}

let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* sin soporte */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wakeLock) keepAwake(); });

const screenAngle = () => ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;

// ---------------- Unirse ----------------
let joinWatch = null;
function joinScreen(msg = '') {
  const savedName = localStorage.getItem('jaleo_name') || '';
  let avatar = localStorage.getItem('jaleo_av') || pick(AVATARS);
  let taken = {};
  top.innerHTML = '';
  app.innerHTML = `
    <div class="join">
      <div class="logo">JALEO<small>party</small></div>
      <label>Código de sala</label>
      <input id="jc" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${esc(code)}">
      <label>Tu nombre</label>
      <input id="jn" maxlength="12" autocomplete="nickname" placeholder="Paco el del 5º" value="${esc(savedName)}">
      <div class="jhead"><label>Tu careto</label><button class="lnk" id="jrnd">🎲 Al azar</button></div>
      <div class="jprev"><span class="av" id="jpav" style="--c:#b36bff;--s:72px">${esc(avatar)}</span><b id="jpn"></b></div>
      <div class="avgrid">${AVATARS.map((a) => `<button class="avb" data-a="${a}">${a}<i></i></button>`).join('')}</div>
      <button class="btn huge" id="jgo">¡Entrar!</button>
      <p class="err" id="jerr">${esc(msg)}</p>
    </div>`;
  const jc = document.getElementById('jc');
  const jn = document.getElementById('jn');
  const paint = () => {
    if (taken[avatar]) avatar = AVATARS.find((a) => !taken[a]) || avatar;
    app.querySelectorAll('.avb').forEach((b) => {
      const who = taken[b.dataset.a];
      b.classList.toggle('sel', b.dataset.a === avatar);
      b.classList.toggle('taken', !!who);
      b.disabled = !!who;
      b.querySelector('i').textContent = who || '';
    });
    document.getElementById('jpav').textContent = avatar;
    document.getElementById('jpn').textContent = jn.value.trim() || '¿Quién eres?';
  };
  // Marca los caretos que ya tienen otros jugadores de esa sala.
  const watch = () => {
    joinWatch?.();
    joinWatch = null;
    taken = {};
    if (/^[A-Z]{4}$/.test(jc.value)) {
      joinWatch = D.onValue(r(`rooms/${jc.value}/players`), (s) => {
        taken = {};
        const all = s.val() || {};
        for (const [id, p] of Object.entries(all)) if (id !== pid && p.on && p.name && p.avatar) taken[p.avatar] = p.name;
        const back = all[localStorage.getItem(`jaleo_pid_${jc.value}`)];
        const go = document.getElementById('jgo');
        if (back?.name && !back.on) {
          go.textContent = `🔄 Volver como ${back.name}`;
          if (!jn.value.trim()) jn.value = back.name;
          if (back.avatar && !taken[back.avatar]) avatar = back.avatar;
        } else if (!go.disabled) go.textContent = '¡Entrar!';
        paint();
      });
    }
    paint();
  };
  app.querySelectorAll('.avb').forEach((b) => {
    b.onclick = () => { if (!taken[b.dataset.a]) { avatar = b.dataset.a; paint(); } };
  });
  document.getElementById('jrnd').onclick = () => { avatar = pick(AVATARS.filter((a) => !taken[a])) || avatar; paint(); };
  jc.oninput = () => { jc.value = jc.value.toUpperCase().replace(/[^A-Z]/g, ''); watch(); };
  jn.oninput = paint;
  document.getElementById('jgo').onclick = () => join(jc.value, jn.value, avatar);
  watch();
}

async function join(c, name, avatar) {
  const perm = askSensors(); // primero, mientras dura el gesto del usuario
  keepAwake();
  const err = (m) => { document.getElementById('jerr').textContent = m; };
  c = c.trim().toUpperCase();
  name = name.trim().slice(0, 12);
  if (!/^[A-Z]{4}$/.test(c)) return err('El código son 4 letras. Míralo en la tele.');
  if (!name) return err('Ponte un nombre, aunque sea feo.');
  const btn = document.getElementById('jgo');
  btn.disabled = true;
  btn.textContent = 'Entrando…';
  try {
    await perm;
    const meta = await D.get(r(`rooms/${c}/meta`));
    if (!meta.exists()) { btn.disabled = false; btn.textContent = '¡Entrar!'; return err('Esa sala no existe. ¿Seguro que no has bebido?'); }
    const ps = (await D.get(r(`rooms/${c}/players`))).val() || {};
    const saved = localStorage.getItem(`jaleo_pid_${c}`);
    if (!ps[pid]?.name && saved && saved !== pid && ps[saved]?.name && !ps[saved].on) {
      pid = saved;
      sessionStorage.setItem('jaleo_pid', pid);
    }
    const mine = ps[pid];
    if (!mine?.name && Object.values(ps).filter((p) => p.on && p.name).length >= MAX_PLAYERS) {
      btn.disabled = false; btn.textContent = '¡Entrar!';
      return err('La sala está llena. Te toca mirar.');
    }
    const twin = Object.entries(ps).find(([id, p]) => id !== pid && p.on && p.name && p.avatar === avatar);
    if (twin) { btn.disabled = false; btn.textContent = '¡Entrar!'; return err(`Ese careto ya lo tiene ${twin[1].name}. Elige otro.`); }
    const used = new Set(Object.entries(ps).filter(([id, p]) => id !== pid && p.on && p.name).map(([, p]) => p.color));
    const color = mine?.color && !used.has(mine.color) ? mine.color : (COLORS.find((x) => !used.has(x)) || pick(COLORS));
    await D.update(r(`rooms/${c}/players/${pid}`), {
      name, avatar, color, on: true,
      joined: mine?.joined || D.serverTimestamp(),
      score: mine?.score || 0,
    });
    code = c;
    joinWatch?.();
    joinWatch = null;
    localStorage.setItem('jaleo_name', name);
    localStorage.setItem('jaleo_av', avatar);
    localStorage.setItem('jaleo_code', c);
    localStorage.setItem(`jaleo_pid_${c}`, pid);
    history.replaceState(null, '', `?c=${c}`);
    guardBack();
    connect();
  } catch (e) {
    console.error(e);
    btn.disabled = false;
    btn.textContent = '¡Entrar!';
    err('No hay conexión. Revisa el wifi.');
  }
}

// Evita salir del juego por un gesto de «atrás» sin querer.
let guarded = false;
function guardBack() {
  const push = () => { if (!history.state?.jaleo) history.pushState({ jaleo: 1 }, ''); };
  push();
  if (guarded) return;
  guarded = true;
  addEventListener('popstate', () => {
    if (!code || kicked) return;
    push();
    toast('Para salir del juego, cierra la pestaña. Si te sales, vuelve a escanear el QR y recuperarás tu jugador.');
  });
  // Chrome solo respeta la entrada del historial si la creó un toque: la rehacemos al tocar.
  document.addEventListener('pointerdown', push, { capture: true });
  addEventListener('beforeunload', (e) => { if (code && state.phase && state.phase !== 'lobby') { e.preventDefault(); e.returnValue = ''; } });
}
function toast(msg) {
  const t = el(`<div class="toast">${esc(msg)}</div>`);
  document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}

function connect() {
  const base = `rooms/${code}`;
  unsubs.push(D.onValue(r('.info/connected'), (s) => {
    if (s.val() && !kicked) {
      D.onDisconnect(r(`${base}/players/${pid}/on`)).set(false);
      D.set(r(`${base}/players/${pid}/on`), true);
    }
  }));
  unsubs.push(D.onValue(r(`${base}/players`), (s) => {
    players = s.val() || {};
    if (!players[pid]?.name) return getKicked();
    renderTop();
    render();
  }));
  unsubs.push(D.onValue(r(`${base}/state`), (s) => { state = s.val() || {}; render(); }));
  unsubs.push(D.onValue(r(`${base}/meta/hostOn`), (s) => {
    hostOn = s.val() !== false;
    document.body.classList.toggle('hostoff', !hostOn);
  }));
  let lastBuzz = 0;
  unsubs.push(D.onValue(r(`${base}/g/buzz/${pid}`), (s) => {
    const v = s.val();
    if (v && v.n !== lastBuzz) { lastBuzz = v.n; navigator.vibrate?.(v.p); }
  }));
}

function getKicked() {
  if (kicked) return;
  kicked = true;
  unsubs.forEach((u) => u());
  unmount();
  D.onDisconnect(r(`rooms/${code}/players/${pid}/on`)).cancel();
  sessionStorage.removeItem('jaleo_pid');
  pid = uid();
  sessionStorage.setItem('jaleo_pid', pid);
  kicked = false;
  joinScreen('Te han echado de la sala. Algo habrás hecho.');
}

const send = (t, d = {}) => D.push(r(`rooms/${code}/ev`), { p: pid, t, d });
const isVip = () => state.vip === pid;
const meP = () => ({ id: pid, ...players[pid] });

function renderTop() {
  const p = players[pid];
  if (!p) return;
  top.innerHTML = `
    <div class="me" style="--c:${p.color}">${avatarHtml(p, 30)}<b>${esc(p.name)}</b></div>
    <div class="mescore">${p.score || 0} pts${isVip() && state.phase === 'play' ? ' <button id="abort" title="Terminar minijuego">⏹</button>' : ''}</div>`;
  top.style.setProperty('--c', p.color);
  const ab = document.getElementById('abort');
  if (ab) ab.onclick = () => { if (confirm('¿Terminar este minijuego sin puntos?')) send('sys:abort'); };
}

// ---------------- Pantallas según la fase ----------------
function render() {
  if (!players[pid]) return;
  const ph = state.phase || 'lobby';
  const vip = isVip();
  const nOn = Object.values(players).filter((p) => p.on && p.name).length;
  let key = `${ph}|${state.seq}|${vip}`;
  if (ph === 'lobby') key += `|${nOn}|${players[pid].score}`;
  if (ph === 'results' || ph === 'final') key += `|${players[pid].score}`;
  if (ph === 'board') key += `|${state.board?.k}`;
  if (key === renderedKey) return;
  renderedKey = key;
  renderTop();
  if (ph !== 'play') unmount();
  if (ph === 'lobby') return lobby(vip, nOn);
  if (ph === 'intro') return intro();
  if (ph === 'play') return mountGame();
  if (ph === 'results') return results(vip);
  if (ph === 'final') return final(vip);
  if (ph === 'board') return boardView(vip);
}

function lobby(vip, nOn) {
  const p = meP();
  if (!vip) {
    app.innerHTML = `
      <div class="wait">
        <div class="bigav">${avatarHtml(p, 120)}</div>
        <h2>¡Estás dentro, ${esc(p.name)}!</h2>
        <p>Mira la pantalla grande. El 👑 elige a qué se juega.</p>
        <p class="small">${nOn} jugador${nOn === 1 ? '' : 'es'} en la sala</p>
        <button class="btn ghost" id="exit">Cambiar nombre / careto</button>
      </div>`;
  } else {
    app.innerHTML = `
      <div class="vip">
        <h2>👑 Mandas tú</h2>
        <p class="small">${nOn} jugador${nOn === 1 ? '' : 'es'} · elige qué jugar</p>
        <div class="vmodes">
          <button class="btn" data-f="5">🎉 Fiesta rápida (5)</button>
          <button class="btn" data-f="8">🔥 Fiesta larga (8)</button>
          <button class="btn" data-f="99">💀 Maratón (todos)</button>
          <button class="btn alt" data-b="6">🎲 Tablero corto (6 rondas)</button>
          <button class="btn alt" data-b="10">🎲 Tablero (10 rondas)</button>
          <button class="btn alt" data-b="15">🎲 Tablero largo (15 rondas)</button>
        </div>
        <h3>O un juego suelto</h3>
        <div class="vlist">
          ${GAME_LIST.map((g) => `
            <button class="vg" data-g="${g.id}" ${nOn < g.min ? 'disabled' : ''} style="--tc:${TAGS[g.tag].color}">
              <span>${g.emoji}</span><b>${esc(g.name)}</b><i>${TAGS[g.tag].label}${nOn < g.min ? ` · mín. ${g.min}` : ''}</i>
            </button>`).join('')}
        </div>
        <button class="btn ghost" id="exit">Cambiar nombre / careto</button>
      </div>`;
    app.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { send('sys:pick', { fiesta: +b.dataset.f }); b.textContent = '⏳'; }; });
    app.querySelectorAll('[data-b]').forEach((b) => { b.onclick = () => { send('sys:pick', { board: +b.dataset.b }); b.textContent = '⏳'; }; });
    app.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { send('sys:pick', { game: b.dataset.g }); }; });
  }
  document.getElementById('exit').onclick = () => {
    unsubs.forEach((u) => u());
    unsubs.length = 0;
    renderedKey = '';
    joinScreen();
  };
}

function intro() {
  const g = GAMES[state.game];
  if (!g) return;
  const inRoster = (state.roster || []).includes(pid);
  app.innerHTML = `
    <div class="pintro" style="--tc:${TAGS[g.tag].color}">
      ${state.total > 1 ? `<div class="small">Juego ${state.idx + 1} de ${state.total}</div>` : ''}
      <div class="ie">${g.emoji}</div>
      <div class="itag">${TAGS[g.tag].label}</div>
      <h2>${esc(g.name)}</h2>
      <ul class="how">${g.how.map((h) => `<li>${h}</li>`).join('')}</ul>
      ${g.sensors && !sensor.motionSeen && !sensor.orientSeen ? '<p class="warn">⚠️ Tu móvil no está mandando sensores. Se usarán botones de emergencia.</p>' : ''}
      ${g.mic ? '<p class="warn">🎤 Este juego usa el micrófono: al pulsar «¡Listo!», permítelo.</p>' : ''}
      ${inRoster ? '<button class="btn huge" id="rdy">¡Listo!</button>' : '<p>Esta ronda te toca mirar 👀</p>'}
    </div>`;
  const b = document.getElementById('rdy');
  if (b) b.onclick = () => {
    if (g.mic) askMic();
    send('sys:ready');
    b.disabled = true;
    b.textContent = '✅ Esperando al resto…';
    navigator.vibrate?.(30);
  };
}

function results(vip) {
  const pts = state.last || {};
  const ranking = Object.entries(pts).sort((a, b) => b[1] - a[1]);
  const pos = ranking.findIndex(([id]) => id === pid) + 1;
  const mine = pts[pid];
  app.innerHTML = `
    <div class="wait">
      ${mine == null ? '<h2>Has mirado desde el banquillo</h2>' : `
        <div class="bigpts">+${mine}</div>
        <h2>${pos === 1 ? '¡Has ganado! 🏆' : pos === ranking.length && ranking.length > 1 ? 'Último. Qué vergüenza 🫣' : `Puesto ${pos} de ${ranking.length}`}</h2>`}
      <p>Total: <b>${players[pid].score || 0}</b> pts</p>
      ${vip ? `<button class="btn huge" id="nx">▶ Seguir</button><button class="btn ghost" id="lb">Volver al menú</button>` : ''}
    </div>`;
  if (vip) {
    document.getElementById('nx').onclick = () => send('sys:next');
    document.getElementById('lb').onclick = () => send('sys:lobby');
  }
}

// Tablero: tirar el dado (tocando o agitando) y elegir con quién cambiarse.
let rollArmed = false;
const doRoll = () => {
  if (!rollArmed) return;
  rollArmed = false;
  send('sys:roll');
  navigator.vibrate?.([60, 40, 60]);
  const b = document.getElementById('broll');
  if (b) { b.disabled = true; b.textContent = '🎲 …'; }
};
motionSubs.add((m) => { if (rollArmed && m.mag > 14) doRoll(); });

function boardView(vip) {
  const b = state.board || {};
  const me = b.stats?.[pid] || { c: 0, b: 0, items: [], pos: 0 };
  const turnP = players[b.turn];
  const myTurn = b.turn === pid;
  rollArmed = false;
  const stats = `<div class="bstats"><span>🍾 <b>${me.b}</b></span><span>💰 <b>${me.c}</b></span><span>${(me.items || []).map((it) => ITEMS[it]?.e || '').join(' ') || '—'}${me.sh ? ' 🛡️' : ''}</span></div>`;
  const foot = `<p class="small">Ronda ${b.round || 1} de ${b.rounds || '?'} · casilla ${me.pos}</p>${vip ? '<button class="btn ghost" id="bq">Salir al menú</button>' : ''}`;
  const pickPlayer = (title) => {
    const opts = (b.choose || []).filter((id) => players[id]);
    app.innerHTML = `
      <div class="vote">${stats}
        <h3>${esc(title)}</h3>
        <div class="targets">${opts.map((id) => `
          <button class="tgt" data-id="${id}" style="--c:${players[id].color}">${avatarHtml({ id, ...players[id] }, 44)}<b>${esc(players[id].name)}</b><small>🍾 ${b.stats?.[id]?.b ?? 0} · 💰 ${b.stats?.[id]?.c ?? 0}</small></button>`).join('')}</div>
        ${foot}
      </div>`;
    app.querySelectorAll('.tgt').forEach((t) => { t.onclick = () => { send('sys:choose', { target: t.dataset.id }); app.querySelector('h3').textContent = '✅ Elegido'; }; });
  };
  if (myTurn && (b.step === 'roll' || b.step === 'menu')) {
    const items = me.items || [];
    app.innerHTML = `
      <div class="wait">${stats}
        <h2>🎲 ¡Tu turno!</h2>
        <button class="cashbtn" id="broll">🎲<br>¡TIRAR!</button>
        <p>${sensor.motionSeen ? 'O agita el móvil como un cubilete' : ''}</p>
        ${b.step === 'menu' && items.length ? `<h3>…o usa un objeto antes:</h3><div class="itemlist">${items.map((it) => `<button class="itemb" data-it="${it}"><span>${ITEMS[it].e}</span><b>${ITEMS[it].n}</b><small>${ITEMS[it].d}</small></button>`).join('')}</div>` : ''}
        ${foot}
      </div>`;
    rollArmed = true;
    navigator.vibrate?.([100, 60, 100]);
    document.getElementById('broll').onclick = doRoll;
    app.querySelectorAll('.itemb').forEach((x) => { x.onclick = () => { rollArmed = false; send('sys:item', { item: x.dataset.it }); app.querySelector('h2').textContent = `${ITEMS[x.dataset.it].e} ¡Usado!`; }; });
  } else if (myTurn && b.step === 'target') pickPlayer(b.msg || '¿A quién?');
  else if (myTurn && b.step === 'pick') {
    app.innerHTML = `<div class="vote">${stats}<h3>🎯 ¿Qué número quieres sacar?</h3><div class="nums">${Array.from({ length: 10 }, (_, i) => `<button data-n="${i + 1}">${i + 1}</button>`).join('')}</div>${foot}</div>`;
    app.querySelectorAll('[data-n]').forEach((x) => { x.onclick = () => { send('sys:choose', { n: +x.dataset.n }); app.querySelector('h3').textContent = `🎯 Sacarás un ${x.dataset.n}`; }; });
  } else if (myTurn && b.step === 'shop') {
    const full = (me.items || []).length >= 3;
    app.innerHTML = `
      <div class="vote">${stats}
        <h3>🏪 Tienda ${full ? '(llevas 3 objetos, no caben más)' : ''}</h3>
        <div class="itemlist">${Object.entries(ITEMS).map(([k, it]) => `<button class="itemb" data-it="${k}" ${full || me.c < it.p ? 'disabled' : ''}><span>${it.e}</span><b>${it.n} · ${it.p} 💰</b><small>${it.d}</small></button>`).join('')}</div>
        <button class="btn ghost" id="nobuy">No compro nada</button>
        ${foot}
      </div>`;
    app.querySelectorAll('.itemb').forEach((x) => { x.onclick = () => { send('sys:buy', { item: x.dataset.it }); app.querySelector('h3').textContent = `✅ ${ITEMS[x.dataset.it].n} comprado`; }; });
    document.getElementById('nobuy').onclick = () => send('sys:buy', {});
  } else if (myTurn && b.step === 'bottle') {
    app.innerHTML = `
      <div class="wait">${stats}
        <div class="big">🍾</div>
        <h2>¿Compras la botella de oro?</h2>
        <p>Cuesta 20 pelas. Tienes ${me.c}.</p>
        <button class="btn huge" id="by">🍾 ¡Sí, la compro!</button>
        <button class="btn ghost" id="bn">No, paso</button>
        ${foot}
      </div>`;
    document.getElementById('by').onclick = () => send('sys:buy', { yes: true });
    document.getElementById('bn').onclick = () => send('sys:buy', { yes: false });
  } else {
    app.innerHTML = `
      <div class="wait">${stats}
        <div class="bigav">${turnP ? avatarHtml({ id: b.turn, ...turnP }, 90) : '<div class="big">🎲</div>'}</div>
        <h2>${b.turn ? (myTurn ? 'Tu turno' : `Turno de ${esc(turnP?.name || '?')}`) : 'El Barrio del Jaleo'}</h2>
        <p>${esc(b.msg || 'Mira el tablero en la tele')}</p>
        ${foot}
      </div>`;
  }
  const q = document.getElementById('bq');
  if (q) q.onclick = () => { if (confirm('¿Terminar la partida de tablero?')) send('sys:lobby'); };
}

function final(vip) {
  const order = state.finalOrder;
  const ps = order ? order.filter((id) => players[id]).map((id) => [id, players[id]])
    : Object.entries(players).filter(([, p]) => p.name).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));
  const pos = ps.findIndex(([id]) => id === pid) + 1;
  app.innerHTML = `
    <div class="wait">
      <div class="bigpts">${pos === 1 ? '🏆' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : pos === ps.length ? '🤡' : '😐'}</div>
      <h2>${pos === 1 ? '¡Campeón de la noche!' : `Has quedado ${pos}º de ${ps.length}`}</h2>
      <p>${pos === ps.length && ps.length > 2 ? 'Te toca pagar la siguiente ronda. Son las normas.' : order ? '' : `${players[pid].score || 0} puntos`}</p>
      ${vip ? '<button class="btn" id="lb">Volver al menú</button>' : ''}
    </div>`;
  if (vip) document.getElementById('lb').onclick = () => send('sys:next');
}

// ---------------- Montaje del mando de cada minijuego ----------------
function unmount() {
  if (!mounted) return;
  mounted.cleanup();
  mounted = null;
}

function mountGame() {
  unmount();
  const g = GAMES[state.game];
  if (!g) return;
  if (!(state.roster || []).includes(pid)) {
    app.innerHTML = '<div class="wait"><h2>👀 Esta ronda miras</h2><p>Has entrado a mitad. Juegas en el siguiente.</p></div>';
    return;
  }
  const cleanups = [];
  const timers = new Set();
  const root = el(`<div class="ctl ctl-${g.id}"></div>`);
  app.replaceChildren(root);
  const base = `rooms/${code}/g`;
  const roster = (state.roster || []).map((id) => ({ id, ...players[id] })).filter((p) => p.name);
  let pending = null;
  let lastSent = 0;
  let flushT = null;
  const flush = () => {
    flushT = null;
    if (!pending) return;
    lastSent = performance.now();
    D.set(r(`rooms/${code}/in/${pid}`), pending);
    pending = null;
  };
  const C = {
    me: meP(),
    roster,
    player: (id) => roster.find((p) => p.id === id) || { id, name: '?', avatar: '❔', color: '#888' },
    root,
    now,
    sensor,
    html(s) { root.innerHTML = s; },
    $: (s) => root.querySelector(s),
    $$: (s) => [...root.querySelectorAll(s)],
    onPub(fn) { cleanups.push(D.onValue(r(`${base}/pub`), (s) => fn(s.val() || {}))); },
    onPriv(fn) { cleanups.push(D.onValue(r(`${base}/priv/${pid}`), (s) => fn(s.val() || {}))); },
    ref: (p) => r(`${base}/${p}`),
    send,
    input(o) {
      pending = o;
      const since = performance.now() - lastSent;
      if (since > 70) flush();
      else if (!flushT) flushT = setTimeout(flush, 70 - since);
    },
    vibrate: (p) => navigator.vibrate?.(p),
    after(ms, fn) { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; },
    every(ms, fn) { const t = setInterval(fn, ms); timers.add(t); return t; },
    onCleanup: (fn) => cleanups.push(fn),
    motion(fn) { motionSubs.add(fn); cleanups.push(() => motionSubs.delete(fn)); },
    orient(fn) { orientSubs.add(fn); cleanups.push(() => orientSubs.delete(fn)); },
    // Llama a fn(db) unas 25 veces por segundo mientras haya micrófono.
    mic(fn) { C.every(40, () => { const db = micDb(); if (db !== null) fn(db); }); },
    hasMic: () => !!mic.analyser,
    askMic,
    // Inclinación calibrada: x/y entre -1 y 1, como una canica sobre la mesa.
    tilt(fn, sens = 22) {
      let b0 = null;
      let g0 = null;
      const h = (o) => {
        if (b0 === null) { b0 = o.b; g0 = o.g; }
        const dx = o.g - g0;
        const dy = o.b - b0;
        const ang = screenAngle();
        let x = dx, y = dy;
        if (ang === 90) { x = dy; y = -dx; } else if (ang === 270) { x = -dy; y = dx; }
        fn({ x: clamp(x / sens), y: clamp(y / sens) });
      };
      C.orient(h);
      return { calibrate() { b0 = null; } };
    },
    // Joystick táctil de emergencia (y para probar en ordenador).
    stick(pad, fn) {
      let active = false;
      const move = (e) => {
        if (!active) return;
        const b = pad.getBoundingClientRect();
        const x = clamp(((e.clientX - b.left) / b.width) * 2 - 1);
        const y = clamp(((e.clientY - b.top) / b.height) * 2 - 1);
        fn({ x, y, touch: true });
      };
      pad.addEventListener('pointerdown', (e) => { active = true; try { pad.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } move(e); });
      pad.addEventListener('pointermove', move);
      const up = () => { if (active) { active = false; fn({ x: 0, y: 0, touch: false }); } };
      pad.addEventListener('pointerup', up);
      pad.addEventListener('pointercancel', up);
    },
    tap(elm, fn) {
      elm.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(e); });
    },
  };
  mounted = {
    cleanup() {
      timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
      if (flushT) clearTimeout(flushT);
      cleanups.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    },
  };
  try { g.ctrl(C); } catch (e) { console.error(e); root.innerHTML = `<p class="err">Error: ${esc(e.message)}</p>`; }
}

// Evitar zoom y desplazamientos raros mientras se juega.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

joinScreen();
