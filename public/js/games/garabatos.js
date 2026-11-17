import { rankScores, esc, shuffle, norm, lev, avatarHtml, pick } from '../util.js';
import { D } from '../fb.js';

const WORDS = ['Condón', 'Striptease', 'Esposas', 'Trío', 'Borrachera', 'Vibrador', 'Beer pong', 'Lencería', 'Kamasutra', 'Pezón', 'Nude', 'Ligue', 'Embudo', 'Resaca', 'Cuñado', 'Despedida de soltero', 'Selfie', 'Ex tóxico', 'Hacienda', 'Suegra', 'Botellón', 'Mojito', 'Influencer', 'Atasco', 'Michelín', 'Paella', 'Torero', 'Vampiro', 'Fontanero', 'Calvo', 'Sirena', 'Tiburón', 'Unicornio', 'Cerveza', 'Bigote', 'Barbacoa', 'Gimnasio', 'Pirata', 'Ovni', 'Kebab', 'Karaoke', 'Tanga', 'Lunes', 'Siesta', 'Ikea', 'Papá Noel', 'Momia', 'Rodilla', 'Sobaco', 'Tinder', 'Vecina', 'Fantasma', 'Zombi', 'Piscina', 'Hamaca', 'Volcán', 'Abuela', 'Dentista', 'Chupito', 'Pañal', 'Moño', 'Bañador', 'Mariachi', 'Discoteca', 'Taxi', 'Croqueta', 'Churros', 'Pulpo', 'Ninja', 'Cohete', 'Botox', 'Tupper', 'Patinete'];
const COLORS = ['#111111', '#ffffff', '#ff3b3b', '#2f6bff', '#1fcc55', '#ffd500', '#ff7a2e', '#b36bff', '#8b5a2b', '#ff9ccf'];
const ROUND_S = 75;

export default {
  id: 'garabatos',
  name: 'Garabatos',
  emoji: '✏️',
  tag: 'social',
  min: 2,
  desc: 'Por turnos, uno dibuja en su móvil una palabra secreta mientras se ve en directo en la tele. Los demás escriben lo que creen que es. Cuanto antes aciertes, más puntos. Las respuestas fallidas salen en pantalla, para vergüenza pública.',
  say: 'Uno dibuja en el móvil, los demás adivinan escribiendo. Cuanto antes, más puntos.',
  how: ['✏️ Si te toca, <b>dibuja</b> la palabra en el móvil (sin letras, tramposo)', '⌨️ Si no, <b>escribe</b> lo que crees que es', '⚡ Acertar pronto da más puntos · el dibujante gana por cada acierto'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const drawers = shuffle(H.players).slice(0, Math.min(H.players.length, 5));
    const words = shuffle(WORDS);
    const root = H.html(`
      <div class="garab">
        <div class="gleft">
          <div class="ghead" id="ghead"></div>
          <div class="gcanvas"><canvas id="gc" width="1000" height="1000"></canvas></div>
          <div class="ghint" id="ghint"></div>
        </div>
        <div class="gright">
          <div class="gtime" id="gtime"></div>
          <div class="gfeed" id="gfeed"></div>
          <div class="gscore" id="gscore"></div>
        </div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    const cv = $('#gc');
    const ctx = cv.getContext('2d');
    let word = '';
    let drawer = null;
    let solved = [];
    let open = false;
    let wi = 0;
    let unsub = null;

    const clearCanvas = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, 1000); };
    const stroke = (s) => {
      if (s.clear) return clearCanvas();
      const pts = s.p || [];
      ctx.strokeStyle = s.c || '#111';
      ctx.lineWidth = s.w || 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo(pts[i], pts[i + 1]) : ctx.moveTo(pts[i], pts[i + 1]));
      if (pts.length === 2) ctx.lineTo(pts[0] + 0.1, pts[1]);
      ctx.stroke();
    };
    const feed = (html, cls = '') => {
      const f = $('#gfeed');
      f.insertAdjacentHTML('afterbegin', `<div class="gf ${cls}">${html}</div>`);
      while (f.children.length > 14) f.lastChild.remove();
    };
    const paintScore = () => {
      $('#gscore').innerHTML = H.players.slice().sort((a, b) => score[b.id] - score[a.id]).map((p) => `
        <div class="gs ${solved.includes(p.id) ? 'ok' : ''} ${p.id === drawer?.id ? 'dr' : ''}">${avatarHtml(p, 30)}<b>${esc(p.name)}</b><span>${score[p.id]}</span></div>`).join('');
    };
    const hintOf = (w, reveal) => [...w].map((ch, i) => (ch === ' ' ? '  ' : reveal.includes(i) ? ch.toUpperCase() : '_')).join(' ');

    H.on((pid, type, d) => {
      if (type === 'skip' && open && pid === drawer.id && !solved.length) {
        word = words[wi++ % words.length];
        H.privUp(drawer.id, { word });
        clearCanvas();
        feed(`🔄 ${esc(drawer.name)} ha cambiado de palabra`, 'sys');
        return;
      }
      if (type !== 'guess' || !open || pid === drawer.id || solved.includes(pid)) return;
      const g = String(d.text || '').trim().slice(0, 30);
      if (!g) return;
      const p = H.player(pid);
      const a = norm(g), b = norm(word);
      if (a === b || (b.length >= 6 && lev(a, b) <= 1)) {
        solved.push(pid);
        const gain = Math.max(3, 10 - (solved.length - 1) * 2);
        score[pid] += gain;
        score[drawer.id] += 3;
        feed(`✅ <b>${esc(p.name)}</b> lo ha adivinado (+${gain})`, 'ok');
        H.privUp(pid, { solved: true });
        H.sfx.coin();
      } else {
        const close = b.length >= 4 && lev(a, b) <= 2;
        feed(`${avatarHtml(p, 22)} <b>${esc(p.name)}:</b> ${esc(g)}${close ? ' 🔥' : ''}`);
        if (close) H.privUp(pid, { hot: Date.now() });
      }
      paintScore();
    });

    for (let round = 0; round < drawers.length; round++) {
      drawer = drawers[round];
      word = words[wi++ % words.length];
      solved = [];
      clearCanvas();
      await D.remove(H.ref('strokes'));
      $('#gfeed').innerHTML = '';
      $('#ghead').innerHTML = `${avatarHtml(drawer, 40)} Dibuja <b>${esc(drawer.name)}</b> · ${round + 1}/${drawers.length}`;
      const map = {};
      for (const p of H.players) map[p.id] = p.id === drawer.id ? { draw: true, word, r: round + 1 } : { draw: false, r: round + 1 };
      H.privMany(map);
      H.pub({ r: round + 1, drawer: drawer.id, len: word.length });
      paintScore();
      H.say(`Le toca dibujar a ${drawer.name}.`);
      open = true;
      unsub = D.onChildAdded(H.ref('strokes'), (s) => stroke(s.val()));
      const t0 = Date.now();
      const reveal = [];
      const others = H.players.filter((p) => p.id !== drawer.id);
      await H.waitUntil(ROUND_S * 1000, (done) => {
        const iv = H.every(250, () => {
          const el = (Date.now() - t0) / 1000;
          const left = Math.max(0, ROUND_S - el);
          $('#gtime').textContent = `⏱ ${Math.ceil(left)}`;
          const letters = [...word].map((ch, i) => (ch !== ' ' ? i : -1)).filter((i) => i >= 0);
          const want = el > 55 ? 2 : el > 35 ? 1 : 0;
          while (reveal.length < Math.min(want, letters.length - 1)) {
            const c = pick(letters.filter((i) => !reveal.includes(i)));
            reveal.push(c);
          }
          $('#ghint').textContent = hintOf(word, reveal);
          if (others.length && others.every((p) => solved.includes(p.id) || !H.online(p.id))) { clearInterval(iv); done(); }
        });
      });
      open = false;
      unsub?.();
      unsub = null;
      $('#ghint').textContent = word.toUpperCase();
      feed(`La palabra era <b>${esc(word)}</b>`, 'sys');
      H.pub({ r: round + 1, drawer: drawer.id, over: true, word });
      if (solved.length) H.sfx.good(); else { H.sfx.sad(); H.say(`Nadie. Era ${word}. ${drawer.name}, dibujas fatal.`); }
      await H.wait(4500);
    }
    H.onEnd(() => unsub?.());
    H.end(rankScores(score));
  },

  ctrl(C) {
    let drawing = false;
    let word = '';
    let r = 0;
    const strokesRef = C.ref('strokes');
    const guessUI = (msg = '') => {
      C.html(`
        <div class="vote">
          <h3>¿Qué está dibujando?</h3>
          <input id="gi" maxlength="30" autocomplete="off" enterkeyhint="send" placeholder="Escribe y envía…">
          <button class="btn" id="gb">Probar</button>
          <p class="small" id="gm">${msg}</p>
        </div>`);
      const gi = C.$('#gi');
      const go = () => { const v = gi.value.trim(); if (v) { C.send('guess', { text: v }); gi.value = ''; C.$('#gm').textContent = `Último intento: ${v}`; } gi.focus(); };
      C.$('#gb').onclick = go;
      gi.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    };
    const drawUI = () => {
      C.html(`
        <div class="draw">
          <div class="drawword">Dibuja: <b>${esc(word)}</b></div>
          <canvas id="dc" width="1000" height="1000"></canvas>
          <div class="dpal">${COLORS.map((c, i) => `<button data-c="${c}" style="background:${c}" class="${i === 0 ? 'sel' : ''}"></button>`).join('')}</div>
          <div class="dtools"><button data-w="8" class="sel">Fino</button><button data-w="22">Gordo</button><button data-w="60">Brocha</button><button id="dclr">🗑️ Borrar</button><button id="dskip">🔄 Otra</button></div>
        </div>`);
      const cv = C.$('#dc');
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 1000, 1000);
      let col = COLORS[0];
      let w = 8;
      let pts = null;
      let last = null;
      let flushT = null;
      const flush = () => {
        flushT = null;
        if (!pts || pts.length < 2) return;
        D.push(strokesRef, { c: col, w, p: pts });
        pts = pts.slice(-2);
      };
      const pos = (e) => {
        const b = cv.getBoundingClientRect();
        return [Math.round(((e.clientX - b.left) / b.width) * 1000), Math.round(((e.clientY - b.top) / b.height) * 1000)];
      };
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ }
        last = pos(e);
        pts = [...last];
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(last[0], last[1]);
        ctx.lineTo(last[0] + 0.1, last[1]);
        ctx.stroke();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!pts) return;
        const p = pos(e);
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return;
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(last[0], last[1]);
        ctx.lineTo(p[0], p[1]);
        ctx.stroke();
        last = p;
        pts.push(...p);
        if (!flushT) flushT = setTimeout(flush, 70);
      });
      const end = () => {
        if (!pts) return;
        if (flushT) { clearTimeout(flushT); flushT = null; }
        if (pts.length >= 2) D.push(strokesRef, { c: col, w, p: pts });
        pts = null;
      };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      C.$$('.dpal button').forEach((b) => { b.onclick = () => { col = b.dataset.c; C.$$('.dpal button').forEach((x) => x.classList.toggle('sel', x === b)); }; });
      C.$$('.dtools [data-w]').forEach((b) => { b.onclick = () => { w = +b.dataset.w; C.$$('.dtools [data-w]').forEach((x) => x.classList.toggle('sel', x === b)); }; });
      C.$('#dclr').onclick = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, 1000); D.push(strokesRef, { clear: 1 }); };
      C.$('#dskip').onclick = (e) => { C.send('skip'); e.target.disabled = true; };
    };
    C.html('<div class="wait"><h2>Mira la tele 👀</h2></div>');
    let hot = 0;
    C.onPriv((s) => {
      if (!s.r) return;
      if (s.r !== r) {
        r = s.r;
        drawing = !!s.draw;
        word = s.word || '';
        if (drawing) drawUI(); else guessUI();
        return;
      }
      if (drawing && s.word && s.word !== word) { word = s.word; drawUI(); }
      if (s.solved && !C.$('.solved')) C.html('<div class="wait solved"><div class="big">✅</div><h2>¡Acertaste!</h2><p>Ahora disfruta viendo sufrir al resto.</p></div>');
      else if (s.hot && s.hot !== hot) {
        hot = s.hot;
        const m = C.$('#gm');
        if (m) m.textContent = '🔥 ¡Caliente! Casi lo tienes';
        C.vibrate([30, 30, 30]);
      }
    });
    C.onPub((p) => {
      if (p.over && p.r === r) C.html(`<div class="wait"><div class="big">🖼️</div><h2>Era: ${esc(p.word)}</h2></div>`);
    });
  },
};
