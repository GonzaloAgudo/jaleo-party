import { rankScores, esc, pick, shuffle, avatarHtml } from '../util.js';

const CATS = {
  'Bebidas': ['Mojito', 'Tequila', 'Calimocho', 'Sangría', 'Absenta', 'Gin-tonic', 'Cerveza', 'Jägermeister', 'Champán', 'Vermú', 'Orujo', 'Kalimotxo'],
  'Sitios': ['Ikea', 'Mercadona', 'Discoteca', 'Gimnasio', 'Hospital', 'Aeropuerto', 'Cárcel', 'Iglesia', 'Sauna', 'Tanatorio', 'Notaría', 'Camping'],
  'Profesiones': ['Fontanero', 'Stripper', 'Dentista', 'Político', 'Influencer', 'Cura', 'Policía', 'Youtuber', 'Taxista', 'Tatuador', 'Notario', 'Payaso'],
  'Cosas de fiesta': ['Resaca', 'Karaoke', 'Afterparty', 'Chupito', 'Portero', 'Ligue', 'Taxi', 'Kebab', 'Guardarropa', 'Reguetón', 'Purpurina', 'Cotillón'],
  'Comida': ['Paella', 'Croqueta', 'Sushi', 'Tortilla', 'Pizza', 'Churros', 'Gazpacho', 'Pulpo', 'Fabada', 'Torrezno', 'Callos', 'Salmorejo'],
  'Apps': ['Tinder', 'WhatsApp', 'Instagram', 'TikTok', 'Wallapop', 'Glovo', 'Spotify', 'Bizum', 'LinkedIn', 'Google Maps', 'Idealista', 'Duolingo'],
  'Deportes': ['Pádel', 'Fútbol', 'Golf', 'Boxeo', 'Curling', 'Petanca', 'Esquí', 'Surf', 'Ajedrez', 'Yoga', 'Dardos', 'Sumo'],
  'Momentos incómodos': ['Primera cita', 'Entrevista de trabajo', 'Boda', 'Funeral', 'Cena de Navidad', 'Reunión de vecinos', 'Despedida de soltero', 'Revisión médica', 'Mudanza', 'Divorcio', 'Bautizo', 'Ruptura'],
  'Famosos de la tele': ['Belén Esteban', 'Jesús Calleja', 'Chicote', 'Pedro Piqueras', 'Ibai', 'Paz Padilla', 'Risto Mejide', 'Jorge Javier', 'Arguiñano', 'Bertín Osborne', 'Broncano', 'Ana Obregón'],
  'Animales': ['Pulpo', 'Hámster', 'Jirafa', 'Mosquito', 'Pingüino', 'Cocodrilo', 'Perezoso', 'Paloma', 'Cucaracha', 'Delfín', 'Camello', 'Mapache'],
  'En la cama': ['Esposas', 'Lencería', 'Vibrador', 'Condón', 'Masaje', 'Fusta', 'Antifaz', 'Nata', 'Kamasutra', 'Gemido', 'Bata', 'Espejo'],
  'Para emborracharse': ['Tequila', 'Calimocho', 'Absenta', 'Chupito', 'Litrona', 'Ron', 'Botellón', 'Agua de Valencia', 'Jarra', 'Embudo', 'Beer pong', 'Kalimotxo'],
  'Sitios para liarse': ['Ascensor', 'Probador', 'Coche', 'Playa', 'Baño de bar', 'Portal', 'Piscina', 'Cine', 'Tienda de campaña', 'Despacho', 'Azotea', 'Avión'],
};

export default {
  id: 'impostor',
  name: 'El Impostor',
  emoji: '🕵️',
  tag: 'social',
  min: 3,
  desc: 'Todos reciben la misma palabra secreta… menos uno, que solo sabe el tema. Por turnos, decid en voz alta UNA palabra relacionada sin ser demasiado obvios. Luego, a votar quién es el impostor. Si el impostor sobrevive, o adivina la palabra, gana.',
  say: 'Mirad vuestra palabra en secreto. Por turnos, decid una palabra relacionada. Luego votad al impostor.',
  how: ['🤫 <b>Mantén pulsado</b> el móvil para ver tu palabra (¡que nadie mire!)', '🗣️ Por turnos, di en voz alta <b>una palabra</b> relacionada. Dos vueltas', '🗳️ Votad al impostor. Si le pilláis, aún puede ganar adivinando la palabra'],

  async host(H) {
    const ROUNDS = H.players.length >= 5 ? 3 : 2;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const imps = shuffle(H.players.map((p) => p.id));
    const cats = shuffle(Object.keys(CATS));
    const root = H.html('<div class="social" id="soc"></div>');
    let phase = '';
    let ready = new Set();
    let votes = {};
    let guess = null;
    const paintStatus = (has) => {
      const v = root.querySelector('#voters');
      if (v) v.innerHTML = H.players.map((p) => `<span class="vchip ${has(p.id) ? 'ok' : ''}">${avatarHtml(p, 40)}</span>`).join('');
    };
    H.on((pid, type, d) => {
      if (type === 'tovote' && phase === 'talk') { ready.add(pid); H.sfx.blip(); paintStatus((id) => ready.has(id)); }
      if (type === 'vote' && phase === 'vote' && !votes[pid] && H.player(d.who) && d.who !== pid) { votes[pid] = d.who; H.sfx.blip(); paintStatus((id) => votes[id]); }
      if (type === 'guess' && phase === 'guess' && pid === curImp) { guess = d.word; }
    });
    let curImp = null;

    for (let round = 1; round <= ROUNDS; round++) {
      const cat = cats[round - 1];
      const word = pick(CATS[cat]);
      curImp = imps[(round - 1) % imps.length];
      ready = new Set();
      votes = {};
      guess = null;
      const order = shuffle(H.players);
      phase = 'talk';
      H.privMany(Object.fromEntries(H.players.map((p) => [p.id, p.id === curImp ? { role: 'imp', cat, r: round } : { role: 'civ', cat, word, r: round }])));
      H.pub({ ph: 'talk', r: round, cat });
      root.innerHTML = `
        <div class="qnum">Ronda ${round} de ${ROUNDS} · Tema: <b>${esc(cat)}</b></div>
        <h1 class="q">Mirad vuestra palabra en secreto 🤫</h1>
        <p class="lead">Por turnos, decid <b>una palabra</b> relacionada. Dos vueltas. Empieza:</p>
        <div class="torder">${order.map((p, i) => `<span>${i + 1}. ${avatarHtml(p, 44)} ${esc(p.name)}</span>`).join('')}</div>
        <p class="small">Cuando terminéis, pulsad «¡A votar!» en el móvil</p>
        <div class="voters" id="voters"></div>
        <div class="bar"><i id="qbar"></i></div>`;
      paintStatus((id) => ready.has(id));
      H.say(`El tema es: ${cat}. Empieza ${order[0].name}.`);
      let t0 = Date.now();
      await H.waitUntil(150000, (done) => {
        const iv = H.every(250, () => {
          root.querySelector('#qbar').style.width = `${Math.min(100, ((Date.now() - t0) / 150000) * 100)}%`;
          if (ready.size >= Math.ceil(H.players.length / 2 + 0.01)) { clearInterval(iv); done(); }
        });
      });
      phase = 'vote';
      H.pub({ ph: 'vote', r: round, cat });
      H.say('¡A votar! ¿Quién es el impostor?');
      root.innerHTML = `
        <div class="qnum">Ronda ${round} · Tema: <b>${esc(cat)}</b></div>
        <h1 class="q">🗳️ ¿Quién es el impostor?</h1>
        <div class="voters" id="voters"></div>
        <div class="bar"><i id="qbar"></i></div>`;
      paintStatus((id) => votes[id]);
      t0 = Date.now();
      await H.waitUntil(40000, (done) => {
        const iv = H.every(200, () => {
          root.querySelector('#qbar').style.width = `${Math.min(100, ((Date.now() - t0) / 40000) * 100)}%`;
          if (H.players.every((p) => votes[p.id] || !H.online(p.id))) { clearInterval(iv); H.after(400, done); }
        });
      });
      const count = {};
      for (const w of Object.values(votes)) count[w] = (count[w] || 0) + 1;
      const max = Math.max(0, ...Object.values(count));
      const top = Object.keys(count).filter((id) => count[id] === max);
      const caught = top.length === 1 && top[0] === curImp;
      const imp = H.player(curImp);
      phase = 'reveal';
      root.innerHTML = `
        <div class="qnum">Ronda ${round} · La palabra era <b>${esc(word)}</b></div>
        <div class="reveal">${Object.entries(count).sort((a, b) => b[1] - a[1]).map(([id, n]) => `
          <div class="rv ${id === curImp ? 'win' : ''}">${avatarHtml(H.player(id), 70)}<b>${esc(H.player(id).name)}</b><span class="cnt">${n} voto${n > 1 ? 's' : ''}</span></div>`).join('') || '<p>Nadie ha votado.</p>'}</div>
        <h1 class="q" id="verdict">El impostor era… </h1>`;
      H.pub({ ph: 'reveal', r: round });
      await H.wait(2200);
      root.querySelector('#verdict').innerHTML = `El impostor era… ${avatarHtml(imp, 60)} <span>${esc(imp.name)}</span>`;
      H.sfx.boom();
      H.say(`El impostor era ${imp.name}.`);
      await H.wait(2500);
      let impWins = !caught;
      if (caught) {
        phase = 'guess';
        const opts = shuffle([word, ...shuffle(CATS[cat].filter((w) => w !== word)).slice(0, 7)]);
        H.priv(curImp, { role: 'imp', cat, r: round, guess: opts });
        H.pub({ ph: 'guess', r: round });
        root.querySelector('#verdict').innerHTML = `¡Pillado! Pero ${esc(imp.name)} puede salvarse adivinando la palabra… 🤔`;
        H.say(`${imp.name}, te hemos pillado. Pero si adivinas la palabra, ganas.`);
        await H.waitUntil(25000, (done) => { const iv = H.every(200, () => { if (guess) { clearInterval(iv); done(); } }); });
        impWins = guess === word;
        root.querySelector('#verdict').innerHTML = impWins
          ? `😱 ¡${esc(imp.name)} ha adivinado «${esc(word)}»! Gana el impostor`
          : `${esc(imp.name)} ha dicho «${esc(guess || 'nada')}». ¡Ganan los demás! 🎉`;
      } else {
        root.querySelector('#verdict').innerHTML = `😈 ${esc(imp.name)} se ha librado. ¡Gana el impostor!`;
      }
      if (impWins) { score[curImp] += 5; H.sfx.sad(); H.say('Gana el impostor. Sois muy malos.'); }
      else {
        for (const p of H.players) if (p.id !== curImp) score[p.id] += 2 + (votes[p.id] === curImp ? 1 : 0);
        H.sfx.fanfare();
        H.say('Ganan los inocentes.');
      }
      H.pub({ ph: 'end', r: round, impWins, word, imp: curImp });
      await H.wait(5000);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    let priv = {};
    let ph = '';
    let r = 0;
    C.html('<div class="wait"><h2>Mira la tele 👀</h2></div>');
    const talk = () => {
      C.html(`
        <div class="imp">
          <p class="small">Tema: <b>${esc(priv.cat || '')}</b></p>
          <div class="secret" id="sec"><span>👆 Mantén pulsado para ver tu palabra</span><b id="sw"></b></div>
          <button class="btn" id="tv">¡A votar!</button>
        </div>`);
      const sec = C.$('#sec'), sw = C.$('#sw');
      const show = () => { sec.classList.add('on'); sw.innerHTML = priv.role === 'imp' ? '🕵️ ERES EL IMPOSTOR<br><small>Disimula. Escucha y adivina.</small>' : esc(priv.word); };
      const hide = () => { sec.classList.remove('on'); sw.textContent = ''; };
      sec.addEventListener('pointerdown', (e) => { e.preventDefault(); show(); });
      sec.addEventListener('pointerup', hide);
      sec.addEventListener('pointerleave', hide);
      sec.addEventListener('pointercancel', hide);
      C.$('#tv').onclick = (e) => { C.send('tovote'); e.target.disabled = true; e.target.textContent = '✅ Esperando a los demás'; };
    };
    const vote = () => {
      C.html(`
        <div class="vote">
          <h3>¿Quién es el impostor?</h3>
          <div class="targets">${C.roster.filter((p) => p.id !== C.me.id).map((p) => `
            <button class="tgt" data-id="${p.id}" style="--c:${p.color}">${avatarHtml(p, 48)}<b>${esc(p.name)}</b></button>`).join('')}</div>
        </div>`);
      C.$$('.tgt').forEach((b) => C.tap(b, () => {
        C.send('vote', { who: b.dataset.id });
        C.vibrate(30);
        C.html(`<div class="wait"><div class="big">🗳️</div><h2>Has votado a ${esc(C.player(b.dataset.id).name)}</h2></div>`);
      }));
    };
    const guess = () => {
      C.html(`
        <div class="vote">
          <h3>Te han pillado. ¿Cuál era la palabra?</h3>
          <div class="optlist">${priv.guess.map((w) => `<button class="optb" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div>
        </div>`);
      C.$$('.optb').forEach((b) => C.tap(b, () => { C.send('guess', { word: b.dataset.w }); C.html('<div class="wait"><div class="big">🤞</div><h2>A ver si aciertas…</h2></div>'); }));
    };
    C.onPriv((s) => {
      const newRound = s.r !== priv.r;
      priv = s;
      if (s.guess && ph === 'guess') guess();
      else if (newRound && ph === 'talk') talk();
    });
    C.onPub((p) => {
      if (!p.ph || (p.ph === ph && p.r === r)) return;
      ph = p.ph;
      r = p.r;
      if (ph === 'talk') { if (priv.r === r) talk(); }
      else if (ph === 'vote') vote();
      else if (ph === 'reveal') C.html('<div class="wait"><div class="big">🥁</div><h2>Mira la tele…</h2></div>');
      else if (ph === 'guess') { if (priv.guess) guess(); else C.html('<div class="wait"><div class="big">🤔</div><h2>El impostor está pensando…</h2></div>'); }
      else if (ph === 'end') {
        const won = p.imp === C.me.id ? p.impWins : !p.impWins;
        C.html(`<div class="wait"><div class="big">${won ? '🎉' : '💀'}</div><h2>${won ? '¡Has ganado esta ronda!' : 'Has perdido esta ronda'}</h2><p>La palabra era <b>${esc(p.word)}</b></p></div>`);
      }
    });
  },
};
