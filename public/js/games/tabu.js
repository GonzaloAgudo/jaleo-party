import { rankScores, esc, shuffle, avatarHtml } from '../util.js';

const CARDS = [
  ['Resaca', 'alcohol', 'dolor', 'cabeza', 'mañana'], ['Cuñado', 'familia', 'hermano', 'pareja', 'Navidad'],
  ['Tinder', 'app', 'ligar', 'cita', 'deslizar'], ['Paella', 'arroz', 'Valencia', 'marisco', 'domingo'],
  ['Hacienda', 'impuestos', 'dinero', 'renta', 'pagar'], ['Gimnasio', 'pesas', 'músculo', 'ejercicio', 'cuota'],
  ['Despedida de soltero', 'boda', 'amigos', 'fiesta', 'novio'], ['Kebab', 'carne', 'comida', 'noche', 'salsa'],
  ['Karaoke', 'cantar', 'canción', 'micrófono', 'bar'], ['Suegra', 'madre', 'pareja', 'familia', 'casa'],
  ['Siesta', 'dormir', 'tarde', 'sofá', 'España'], ['Selfie', 'foto', 'móvil', 'cara', 'Instagram'],
  ['Lunes', 'semana', 'día', 'trabajo', 'domingo'], ['Discoteca', 'bailar', 'música', 'noche', 'portero'],
  ['Chupito', 'vaso', 'beber', 'alcohol', 'tequila'], ['Mojito', 'ron', 'menta', 'cóctel', 'lima'],
  ['Botellón', 'calle', 'beber', 'amigos', 'parque'], ['Influencer', 'redes', 'seguidores', 'Instagram', 'famoso'],
  ['Ex', 'pareja', 'antiguo', 'novio', 'relación'], ['Ikea', 'muebles', 'sueco', 'montar', 'albóndigas'],
  ['Mercadona', 'supermercado', 'compra', 'Hacendado', 'comida'], ['Tatuaje', 'tinta', 'piel', 'aguja', 'dibujo'],
  ['WhatsApp', 'mensaje', 'móvil', 'app', 'grupo'], ['Bizum', 'dinero', 'pagar', 'móvil', 'enviar'],
  ['Ligar', 'gustar', 'cita', 'beso', 'tontear'], ['Cita a ciegas', 'conocer', 'quedar', 'desconocido', 'pareja'],
  ['Atasco', 'coche', 'tráfico', 'carretera', 'parado'], ['Casero', 'alquiler', 'piso', 'pagar', 'dueño'],
  ['Jefe', 'trabajo', 'oficina', 'mandar', 'empresa'], ['Vecino', 'casa', 'piso', 'al lado', 'edificio'],
  ['Vomitar', 'estómago', 'comida', 'borracho', 'devolver'], ['Taxi', 'coche', 'conductor', 'pagar', 'Uber'],
  ['Boda', 'casarse', 'novios', 'iglesia', 'banquete'], ['Playa', 'arena', 'mar', 'sol', 'verano'],
  ['Fútbol', 'balón', 'gol', 'partido', 'equipo'], ['Netflix', 'series', 'ver', 'plataforma', 'película'],
  ['Calvo', 'pelo', 'cabeza', 'sin', 'injerto'], ['Barriga', 'tripa', 'gordo', 'cerveza', 'cuerpo'],
  ['Pizza', 'Italia', 'queso', 'masa', 'horno'], ['Ronquido', 'dormir', 'ruido', 'nariz', 'noche'],
  ['Funeral', 'muerte', 'entierro', 'negro', 'tanatorio'], ['Cerveza', 'beber', 'caña', 'bar', 'rubia'],
  ['Pedo', 'gas', 'olor', 'culo', 'ruido'], ['Policía', 'multa', 'agente', 'detener', 'sirena'],
  ['Bigote', 'pelo', 'labio', 'cara', 'barba'], ['Fiesta sorpresa', 'cumpleaños', 'secreto', 'regalo', 'celebrar'],
  ['Spoiler', 'serie', 'final', 'contar', 'película'], ['Piscina', 'agua', 'nadar', 'verano', 'bañador'],
  ['Divorcio', 'separarse', 'matrimonio', 'abogado', 'pareja'], ['Tupper', 'comida', 'madre', 'plástico', 'táper'],
  ['Michelín', 'grasa', 'tripa', 'gordo', 'neumático'], ['Ibiza', 'isla', 'fiesta', 'discoteca', 'verano'],
  ['Condón', 'sexo', 'protección', 'goma', 'farmacia'], ['Resacón', 'alcohol', 'cabeza', 'domingo', 'beber'],
  ['Striptease', 'desnudar', 'bailar', 'ropa', 'barra'], ['Despedida de soltera', 'boda', 'novia', 'amigas', 'fiesta'],
  ['Sexting', 'mensajes', 'móvil', 'fotos', 'picante'], ['Orgasmo', 'sexo', 'placer', 'fingir', 'cama'],
  ['Trío', 'tres', 'sexo', 'personas', 'cama'], ['Lencería', 'ropa interior', 'sexy', 'encaje', 'sujetador'],
  ['Borracho', 'alcohol', 'beber', 'mareo', 'pedo'], ['Nude', 'foto', 'desnudo', 'móvil', 'mandar'],
  ['Kamasutra', 'posturas', 'sexo', 'libro', 'India'], ['Walk of shame', 'mañana', 'volver', 'casa', 'ropa'],
  ['Calimocho', 'vino', 'cola', 'beber', 'mezcla'], ['Vibrador', 'juguete', 'pilas', 'placer', 'sexo'],
  ['Afterhours', 'fiesta', 'mañana', 'discoteca', 'seguir'], ['Beer pong', 'vasos', 'pelota', 'cerveza', 'mesa'],
];
const TURN_S = 60;

export default {
  id: 'tabu',
  name: 'Palabra Prohibida',
  emoji: '🤐',
  tag: 'social',
  min: 3,
  desc: 'Por turnos, uno explica en voz alta las palabras de su móvil sin decir las prohibidas, y el resto grita respuestas. Otro jugador hace de censor: ve la tarjeta y pita en cuanto se te escapa una prohibida. 60 segundos por turno.',
  say: 'Explicad la palabra sin decir las prohibidas. El censor pitará si se os escapa una.',
  how: ['🗣️ Si explicas: describe la palabra <b>sin decir las prohibidas</b> ni gestos de deletreo', '✅ Cuando alguien acierte, pulsa quién ha sido (+2 a cada uno)', '🚨 El <b>censor</b> ve la tarjeta y pita si dices una prohibida (−1)'],

  async host(H) {
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const turns = shuffle(H.players).slice(0, Math.min(H.players.length, 5));
    const deck = shuffle(CARDS);
    let di = 0;
    const root = H.html('<div class="social tabu" id="tb"></div>');
    let cur = null;

    const nextCard = () => {
      cur.card = deck[di++ % deck.length];
      cur.k++;
      H.priv(cur.exp.id, { role: 'exp', card: cur.card, k: cur.k, passes: cur.passes });
      if (cur.cen) H.priv(cur.cen.id, { role: 'cen', card: cur.card, k: cur.k });
    };
    const paint = () => {
      root.innerHTML = `
        <div class="qnum">Turno ${cur.n} de ${turns.length}</div>
        <h1 class="q">${avatarHtml(cur.exp, 70)} Explica <span>${esc(cur.exp.name)}</span></h1>
        ${cur.cen ? `<p class="lead">🚨 Censor: ${avatarHtml(cur.cen, 34)} <b>${esc(cur.cen.name)}</b></p>` : ''}
        <div class="tbig" id="tt">⏱ ${TURN_S}</div>
        <p class="lead">Aciertos en este turno: <b>${cur.hits}</b></p>
        <div class="tlog" id="tlog">${cur.log.slice(-6).reverse().join('')}</div>`;
    };

    H.on((pid, type, d) => {
      if (!cur || !cur.open || d.k !== cur.k) return;
      if (type === 'ok' && pid === cur.exp.id && H.player(d.who) && d.who !== pid) {
        score[pid] += 2;
        score[d.who] += 2;
        cur.hits++;
        cur.log.push(`<div class="gf ok">✅ <b>${esc(cur.card[0])}</b> · lo ha acertado ${esc(H.player(d.who).name)}</div>`);
        H.sfx.coin();
        nextCard();
        paint();
      } else if (type === 'skip' && pid === cur.exp.id && cur.passes > 0) {
        cur.passes--;
        cur.log.push(`<div class="gf sys">⏭ Pasada: ${esc(cur.card[0])}</div>`);
        H.sfx.whoosh();
        nextCard();
        paint();
      } else if (type === 'buzz' && cur.cen && pid === cur.cen.id) {
        score[cur.exp.id] -= 1;
        score[pid] += 1;
        cur.log.push(`<div class="gf bad">🚨 ¡Prohibida! Era <b>${esc(cur.card[0])}</b></div>`);
        H.sfx.bad();
        H.banner('🚨 ¡PALABRA PROHIBIDA!', 1200);
        H.buzz(cur.exp.id, 400);
        nextCard();
        paint();
      }
    });

    for (let n = 0; n < turns.length; n++) {
      const exp = turns[n];
      const others = H.players.filter((p) => p.id !== exp.id);
      const cen = others.length >= 2 ? others[n % others.length] : null;
      cur = { n: n + 1, exp, cen, k: 0, hits: 0, passes: 3, log: [], open: false, card: null };
      const map = {};
      for (const p of H.players) map[p.id] = { role: p.id === exp.id ? 'wait-exp' : 'guess', k: 0, exp: exp.id };
      H.privMany(map);
      paint();
      H.say(`Le toca explicar a ${exp.name}.${cen ? ` ${cen.name} hace de censor.` : ''}`);
      await H.wait(3500);
      cur.open = true;
      nextCard();
      H.sfx.go();
      const t0 = Date.now();
      await H.waitUntil(TURN_S * 1000, (done) => {
        const iv = H.every(250, () => {
          const left = Math.max(0, TURN_S - (Date.now() - t0) / 1000);
          const tt = root.querySelector('#tt');
          if (tt) { tt.textContent = `⏱ ${Math.ceil(left)}`; tt.classList.toggle('hurry', left < 10); }
          if (left <= 0) { clearInterval(iv); done(); }
        });
      });
      cur.open = false;
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { role: 'end', k: -1, hits: cur.hits, exp: exp.id }])));
      H.sfx.tock();
      H.say(cur.hits >= 5 ? `${cur.hits} palabras. Nada mal.` : `${cur.hits} palabras. Hay que explicar mejor.`);
      root.innerHTML = `<div class="qnum">Fin del turno</div><h1 class="q">${esc(exp.name)}: <span>${cur.hits}</span> acierto${cur.hits === 1 ? '' : 's'}</h1><div class="tlog">${cur.log.reverse().join('')}</div>`;
      await H.wait(4000);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    let k = 0;
    let s = {};
    const others = () => C.roster.filter((p) => p.id !== C.me.id);
    const render = () => {
      if (s.role === 'exp') {
        C.html(`
          <div class="tcard">
            <div class="tword">${esc(s.card[0])}</div>
            <div class="tban">${s.card.slice(1).map((w) => `<span>🚫 ${esc(w)}</span>`).join('')}</div>
            <button class="act alt" id="tok">✅ ¡Acertado!</button>
            <button class="btn ghost" id="tsk" ${s.passes > 0 ? '' : 'disabled'}>⏭ Pasar (${s.passes})</button>
          </div>`);
        C.$('#tok').onclick = () => {
          C.html(`<div class="vote"><h3>¿Quién lo ha acertado?</h3><div class="targets">${others().map((p) => `
            <button class="tgt" data-id="${p.id}" style="--c:${p.color}">${avatarHtml(p, 44)}<b>${esc(p.name)}</b></button>`).join('')}</div>
            <button class="btn ghost" id="back">← Volver</button></div>`);
          C.$$('.tgt').forEach((b) => C.tap(b, () => { C.send('ok', { k, who: b.dataset.id }); C.vibrate(40); }));
          C.$('#back').onclick = render;
        };
        C.$('#tsk').onclick = () => C.send('skip', { k });
      } else if (s.role === 'cen') {
        C.html(`
          <div class="tcard">
            <p class="small">Eres el censor 🕵️ · que no se le escape ninguna:</p>
            <div class="tword">${esc(s.card[0])}</div>
            <div class="tban">${s.card.slice(1).map((w) => `<span>🚫 ${esc(w)}</span>`).join('')}</div>
            <button class="act buzz" id="tbz">🚨 ¡PROHIBIDA!</button>
          </div>`);
        C.tap(C.$('#tbz'), () => { C.send('buzz', { k }); C.vibrate(200); });
      } else if (s.role === 'wait-exp') {
        C.html('<div class="wait"><div class="big">🗣️</div><h2>¡Te toca explicar!</h2><p>Prepárate. Sin decir las prohibidas.</p></div>');
      } else if (s.role === 'guess') {
        const exp = C.player(s.exp);
        C.html(`<div class="wait"><div class="big">🗣️</div><h2>¡Grita las respuestas!</h2><p>Explica ${esc(exp.name)}. Adivina en voz alta.</p></div>`);
      } else if (s.role === 'end') {
        C.html(`<div class="wait"><div class="big">⏱</div><h2>Fin del turno</h2><p>${s.hits} acierto${s.hits === 1 ? '' : 's'}</p></div>`);
      }
    };
    C.onPriv((v) => {
      if (!v.role) return;
      const changed = v.k !== k || v.role !== s.role;
      s = v;
      k = v.k;
      if (changed) { render(); if (v.role === 'exp' || v.role === 'cen') C.vibrate(40); }
    });
  },
};
