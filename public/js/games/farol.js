import { rankScores, esc, shuffle, norm, lev, avatarHtml, uid } from '../util.js';

// Datos curiosos reales con un hueco. `a` es la verdad; `alt` acepta otras formas de escribirla.
const FACTS = [
  { q: 'El animal nacional de Escocia es el ____.', a: 'unicornio' },
  { q: 'Los flamencos son rosas porque comen ____.', a: 'gambas', alt: ['camarones', 'crustaceos', 'artemias'] },
  { q: 'Los wombats hacen cacas con forma de ____.', a: 'cubo', alt: ['cubos', 'dado', 'cuadrado'] },
  { q: 'En Suiza es ilegal tener solo un ____, porque se sentiría solo.', a: 'cobaya', alt: ['conejillo de indias', 'cuy'] },
  { q: 'Los pulpos tienen ____ corazones.', a: 'tres', alt: ['3'] },
  { q: 'En 1932, el ejército de Australia le declaró la guerra a los ____… y perdió.', a: 'emus', alt: ['emues', 'emu'] },
  { q: 'Las nutrias marinas duermen ____ para no separarse.', a: 'de la mano', alt: ['cogidas de la mano', 'agarradas de la mano'] },
  { q: 'Lo primero que se vendió escaneando un código de barras fue un paquete de ____.', a: 'chicles', alt: ['chicle'] },
  { q: 'Antes de que existiera la goma de borrar, se borraba el lápiz con ____.', a: 'miga de pan', alt: ['pan'] },
  { q: 'En el siglo XIX, el kétchup se vendía en farmacias como ____.', a: 'medicina', alt: ['medicamento', 'remedio'] },
  { q: 'En Venus, un día dura más que ____.', a: 'un año', alt: ['su año', 'un ano', 'el año'] },
  { q: 'La lengua de las jirafas es de color ____.', a: 'azul', alt: ['negro', 'morado', 'azul oscuro'] },
  { q: 'Los koalas tienen ____ casi idénticas a las de los humanos.', a: 'huellas dactilares', alt: ['huellas', 'huellas digitales'] },
  { q: 'En la antigua Roma, la gente usaba ____ como enjuague bucal.', a: 'orina', alt: ['pis', 'meado', 'pipi'] },
  { q: 'En un bar de Canadá sirven un chupito que lleva dentro un ____ humano de verdad.', a: 'dedo del pie', alt: ['dedo'] },
  { q: 'La palabra «robot» viene de una palabra checa que significa ____.', a: 'trabajo forzado', alt: ['trabajo', 'esclavo', 'servidumbre'] },
  { q: 'Las cenizas del inventor del envase de Pringles fueron enterradas en ____.', a: 'una lata de pringles', alt: ['un bote de pringles', 'una lata', 'un bote', 'lata de pringles'] },
  { q: 'En la Tierra hay más ____ que estrellas en la Vía Láctea.', a: 'arboles', alt: ['árboles'] },
  { q: 'Los tiburones ya existían antes que los ____.', a: 'arboles', alt: ['árboles'] },
  { q: 'La primera webcam de la historia vigilaba ____.', a: 'una cafetera', alt: ['cafetera', 'la cafetera'] },
  { q: 'Durante la Segunda Guerra Mundial, la reina Isabel II trabajó como ____.', a: 'mecanica', alt: ['mecánica', 'mecanica de camiones', 'conductora'] },
  { q: 'El récord de hipo más largo duró ____.', a: '68 años', alt: ['68', 'sesenta y ocho años'] },
  { q: 'La sangre de los pulpos es de color ____.', a: 'azul' },
  { q: 'En Japón hay una isla habitada casi solo por ____.', a: 'conejos', alt: ['gatos'] },
  { q: 'Las abejas son capaces de reconocer ____ humanas.', a: 'caras', alt: ['rostros'] },
  { q: 'En Las Vegas hay un restaurante donde los clientes que pesan más de 160 kilos ____.', a: 'comen gratis', alt: ['no pagan', 'gratis'] },
  { q: 'Napoleón fue atacado una vez por una horda de ____.', a: 'conejos' },
  { q: 'Un rayo es unas cinco veces más caliente que ____.', a: 'la superficie del sol', alt: ['el sol', 'sol'] },
  { q: 'Los caracoles pueden pasarse hasta ____ durmiendo.', a: 'tres años', alt: ['3 años', 'tres anos'] },
  { q: 'Los plátanos son ligeramente ____.', a: 'radiactivos', alt: ['radioactivos'] },
];
const HOUSE = ['una tostadora', 'su propio peso en queso', 'un pato con gafas', 'dientes de leche', 'un concierto de Bisbal', 'Paquirrín', 'un notario', 'mayonesa', 'siete pianos', 'pelo de axila'];

export default {
  id: 'farol',
  name: 'Farol',
  emoji: '🤥',
  tag: 'social',
  min: 3,
  desc: 'Sale un dato curioso REAL con un hueco. Cada uno se inventa una respuesta falsa que suene creíble. Luego todos votan cuál creen que es la verdad. Ganas puntos por acertar… y por engañar a tus amigos.',
  say: 'Inventad una respuesta falsa creíble. Luego buscad la verdad. Engañar da puntos.',
  how: ['✍️ Escribe una <b>mentira creíble</b> para rellenar el hueco', '🔍 Luego <b>elige cuál es la verdad</b> entre todas', '💰 Acertar: +2 · Cada amigo que cae en tu mentira: +1'],

  async host(H) {
    const ROUNDS = 3;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const facts = shuffle(FACTS).slice(0, ROUNDS);
    const root = H.html('<div class="social" id="soc"></div>');
    let phase = '';
    let lies = {};
    let votes = {};
    let fact = null;
    let opts = [];
    const truthOk = (txt) => {
      const n = norm(txt);
      return [fact.a, ...(fact.alt || [])].some((x) => { const m = norm(x); return n === m || (m.length > 4 && lev(n, m) <= 1); });
    };
    const paintStatus = (map) => {
      const v = root.querySelector('#voters');
      if (v) v.innerHTML = H.players.map((p) => `<span class="vchip ${map[p.id] ? 'ok' : ''}">${avatarHtml(p, 40)}</span>`).join('');
    };
    H.on((pid, type, d) => {
      if (type === 'lie' && phase === 'write' && !lies[pid]) {
        const txt = String(d.text || '').trim().slice(0, 40);
        if (!txt) return;
        if (truthOk(txt)) { H.priv(pid, { reject: '😱 ¡Esa es la verdad! Inventa otra cosa.', n: Date.now() }); return; }
        lies[pid] = txt;
        H.priv(pid, { sent: true });
        H.sfx.blip();
        paintStatus(lies);
      } else if (type === 'pick' && phase === 'vote' && !votes[pid]) {
        const o = opts.find((x) => x.id === d.id);
        if (!o || o.authors.includes(pid)) return;
        votes[pid] = d.id;
        H.sfx.blip();
        paintStatus(votes);
      }
    });

    for (let round = 1; round <= ROUNDS; round++) {
      fact = facts[round - 1];
      lies = {};
      votes = {};
      phase = 'write';
      const qHtml = esc(fact.q).replace('____', '<u>&nbsp;?&nbsp;</u>');
      root.innerHTML = `
        <div class="qnum">Ronda ${round} de ${ROUNDS} · Escribid vuestra mentira</div>
        <h1 class="q">${qHtml}</h1>
        <div class="voters" id="voters"></div>
        <div class="bar"><i id="qbar"></i></div>`;
      paintStatus(lies);
      H.say(fact.q.replace('____', 'algo'));
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, {}])));
      H.pub({ ph: 'write', r: round, q: fact.q });
      let t0 = Date.now();
      await H.waitUntil(70000, (done) => {
        const iv = H.every(200, () => {
          root.querySelector('#qbar').style.width = `${Math.min(100, ((Date.now() - t0) / 70000) * 100)}%`;
          if (H.players.every((p) => lies[p.id] || !H.online(p.id))) { clearInterval(iv); H.after(400, done); }
        });
      });
      phase = 'vote';
      const byText = {};
      for (const [pid, txt] of Object.entries(lies)) {
        const k = norm(txt);
        if (!byText[k]) byText[k] = { id: uid(), text: txt, authors: [], truth: false };
        byText[k].authors.push(pid);
      }
      opts = Object.values(byText);
      for (const h of shuffle(HOUSE)) {
        if (opts.length >= Math.max(4, H.players.length)) break;
        if (!byText[norm(h)]) opts.push({ id: uid(), text: h, authors: [], truth: false, house: true });
      }
      opts.push({ id: uid(), text: fact.a, authors: [], truth: true });
      opts = shuffle(opts);
      root.innerHTML = `
        <div class="qnum">Ronda ${round} · ¿Cuál es la verdad?</div>
        <h2 class="q small">${qHtml}</h2>
        <div class="opts">${opts.map((o, i) => `<div class="opt" id="o-${o.id}"><b>${String.fromCharCode(65 + i)}</b> ${esc(o.text)}<div class="who"></div><div class="tagline"></div></div>`).join('')}</div>
        <div class="voters" id="voters"></div>
        <div class="bar"><i id="qbar"></i></div>`;
      paintStatus(votes);
      H.say('¿Cuál es la verdad?');
      H.pub({ ph: 'vote', r: round, q: fact.q, opts: opts.map((o) => ({ id: o.id, text: o.text })) });
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { own: opts.filter((o) => o.authors.includes(p.id)).map((o) => o.id) }])));
      t0 = Date.now();
      await H.waitUntil(40000, (done) => {
        const iv = H.every(200, () => {
          root.querySelector('#qbar').style.width = `${Math.min(100, ((Date.now() - t0) / 40000) * 100)}%`;
          if (H.players.every((p) => votes[p.id] || !H.online(p.id))) { clearInterval(iv); H.after(400, done); }
        });
      });
      phase = 'reveal';
      H.pub({ ph: 'reveal', r: round });
      const order = [...opts.filter((o) => !o.truth), ...opts.filter((o) => o.truth)];
      for (const o of order) {
        const voters = Object.entries(votes).filter(([, v]) => v === o.id).map(([pid]) => pid);
        if (!voters.length && !o.truth) continue;
        const box = root.querySelector(`#o-${o.id}`);
        box.classList.add('focus');
        box.querySelector('.who').innerHTML = voters.map((v) => avatarHtml(H.player(v), 34)).join('');
        await H.wait(1500);
        if (o.truth) {
          box.classList.add('truth');
          box.querySelector('.tagline').textContent = '✅ ¡LA VERDAD!';
          voters.forEach((v) => { score[v] += 2; });
          H.sfx.good();
          H.say(`La verdad era: ${o.text}.`);
        } else {
          box.classList.add('lie');
          const names = o.house ? 'la casa 🏠' : o.authors.map((a) => esc(H.player(a).name)).join(' y ');
          box.querySelector('.tagline').innerHTML = `😈 Mentira de ${names}`;
          o.authors.forEach((a) => { score[a] += voters.length; });
          H.sfx.bad();
        }
        await H.wait(2200);
        box.classList.remove('focus');
      }
      await H.wait(2500);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    let ph = '';
    let r = 0;
    let own = [];
    C.html('<div class="wait"><h2>Mira la tele 👀</h2></div>');
    const write = (q, msg = '') => {
      C.html(`
        <div class="vote">
          <h3>${esc(q).replace('____', '<u>&nbsp;?&nbsp;</u>')}</h3>
          <p class="small">Inventa una respuesta falsa que cuele:</p>
          <input id="lie" maxlength="40" autocomplete="off" enterkeyhint="send" placeholder="Tu mentira…">
          <button class="btn" id="go">Enviar mentira 😈</button>
          <p class="err">${esc(msg)}</p>
        </div>`);
      const inp = C.$('#lie');
      const go = () => { const v = inp.value.trim(); if (v) { C.send('lie', { text: v }); C.$('#go').disabled = true; } };
      C.$('#go').onclick = go;
      inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
      inp.focus();
    };
    let lastQ = '';
    C.onPriv((s) => {
      if (s.reject && ph === 'write') write(lastQ, s.reject);
      if (s.sent && ph === 'write') C.html('<div class="wait"><div class="big">😈</div><h2>Mentira enviada</h2><p>Pon cara de póker.</p></div>');
      if (s.own) own = s.own;
    });
    C.onPub((p) => {
      if (!p.ph || (p.ph === ph && p.r === r)) return;
      ph = p.ph;
      r = p.r;
      if (ph === 'write') { lastQ = p.q; write(p.q); }
      else if (ph === 'vote') {
        C.html(`
          <div class="vote">
            <h3>¿Cuál es la verdad?</h3>
            <div class="optlist">${p.opts.map((o, i) => `<button class="optb" data-id="${o.id}"><b>${String.fromCharCode(65 + i)}</b> ${esc(o.text)}</button>`).join('')}</div>
          </div>`);
        C.after(300, () => C.$$('.optb').forEach((b) => { if (own.includes(b.dataset.id)) { b.disabled = true; b.innerHTML += ' <i>(la tuya)</i>'; } }));
        C.$$('.optb').forEach((b) => C.tap(b, () => {
          if (b.disabled) return;
          C.send('pick', { id: b.dataset.id });
          C.vibrate(30);
          C.html('<div class="wait"><div class="big">🤞</div><h2>Voto enviado</h2></div>');
        }));
      } else if (ph === 'reveal') C.html('<div class="wait"><div class="big">👀</div><h2>¡Mira la tele!</h2></div>');
    });
  },
};
