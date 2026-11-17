import { rankScores, esc, shuffle, avatarHtml } from '../util.js';

const PROMPTS = [
  'acabe en el calabozo antes de los 40',
  'mande un audio de más de 5 minutos',
  'se líe con alguien en una boda… de un desconocido',
  'vomite en un taxi',
  'tenga una cuenta secreta de OnlyFans',
  'se case en Las Vegas sin acordarse',
  'acabe viviendo en una secta y feliz',
  'llore viendo un anuncio de la lotería de Navidad',
  'se pierda en un festival y aparezca el lunes',
  'responda al ex a las 4 de la mañana',
  'se gaste el sueldo en criptomonedas de un perro',
  'acabe en un reality de la tele',
  'tenga más plantas que amigos',
  'finja una llamada para escapar de una conversación',
  'se haga un tatuaje del que se arrepienta',
  'robe una copa de un bar "de recuerdo"',
  'se quede dormido en el baño de una discoteca',
  'pida perdón por algo que no recuerda haber hecho',
  'se haga influencer de algo absurdo',
  'tenga un perfil falso para stalkear',
  'acabe peleándose con un portero de discoteca',
  'se apunte al gimnasio y vaya dos veces',
  'diga "esta noche solo una" y vuelva a las 8',
  'deje en visto a su madre',
  'acabe haciendo karaoke de reguetón sin que nadie se lo pida',
  'se compre un coche que no puede pagar',
  'cuente un secreto ajeno borracho',
  'sobreviva menos en un apocalipsis zombi',
  'tenga un hijo con un nombre ridículo',
  'se líe con el ex de un amigo',
  'pague la cena entera para fardar',
  'se pase un año sin lavar la toalla',
  'se meta en política',
  'cante en la ducha como si fuera Eurovisión',
  'se olvide del cumpleaños de su pareja',
  'acabe de rodillas pidiendo kebab a las 6',
  'se ponga a hablar inglés después de dos copas',
  'cobre por ver sus fotos de pies',
  'tenga un álbum de capturas de conversaciones ajenas',
  'se emocione en una despedida… de un compañero que odia',
  'sea expulsado de un país',
  'dé un discurso épico en una boda y la arruine',
  'acabe siendo millonario por pura suerte',
  'se crea los horóscopos al 100%',
  'conteste "jaja" sin reírse',
  'se duerma en mitad de su propia fiesta',
  'haga un simpa',
  'pase de las 3 citas de Tinder en una noche',
  'mienta en el currículum y le pillen',
  'sea el primero en morir en una peli de terror',
  'haya hecho un trío (o lo haya intentado)',
  'se haya liado con alguien de esta sala',
  'tenga fotos picantes en la nube sin contraseña',
  'haya mandado un nude a la persona equivocada',
  'se haya despertado sin saber dónde estaba',
  'haya fingido un orgasmo y lo siga haciendo',
  'tenga un fetiche que nadie se imagina',
  'haya tenido sexo en un sitio público',
  'acabe la noche besando a un desconocido',
  'beba directamente de la botella en una boda',
  'se haya meado encima de borracho',
  'haya vomitado en la cama de otra persona',
  'tenga el historial del navegador más turbio',
  'se haya acostado con su ex "por última vez" más de tres veces',
  'haya ligado con alguien solo por la casa que tenía',
  'sea el peor en la cama de esta sala',
  'tenga juguetitos escondidos en el armario',
  'haya hecho un striptease a alguien',
  'se presente en la boda de su ex sin invitación',
  'haya bebido tanto que se perdió su propia fiesta',
  'termine liándose con el camarero esta noche',
  'haya llamado a alguien por el nombre de su ex en la cama',
  'se haya dejado algo puesto en casa de un ligue y no volviera a por ello',
  'pague por un OnlyFans y lo niegue',
  'tenga más parejas en su historial que años',
  'haya pillado una borrachera con agua de Valencia y acabado en urgencias',
  'haya hecho el walk of shame un domingo a mediodía',
  'se apunte a una orgía si se la ofrecen',
  'haya tenido una cita de Tinder con su primo sin saberlo',
  'beba más de diez cubatas y siga en pie',
  'se haya colado en el baño de chicas o de chicos de un bar con un ligue',
  'haya grabado un vídeo picante y se arrepienta',
  'se haya enrollado con dos personas de este grupo',
  'diga "no bebo más" y pida un chupito a los cinco minutos',
];

export default {
  id: 'probable',
  name: '¿Quién es Más Probable?',
  emoji: '🫵',
  tag: 'social',
  min: 3,
  desc: 'La tele hace una pregunta incómoda y cada uno vota en secreto a quien mejor encaje. Ganas puntos si votas con la mayoría. Las amistades se resienten; los puntos, no.',
  say: 'Votad en secreto a quien mejor encaje. Ganáis puntos si coincidís con la mayoría.',
  how: ['🫵 Lee la pregunta y <b>vota a un jugador</b> en el móvil (puedes votarte)', '👥 Si votas a quien acaba <b>más votado</b>: +1', '🔥 Ser el más votado también da +1. La fama es la fama'],

  async host(H) {
    const ROUNDS = 7;
    const score = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const fame = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const prompts = shuffle(PROMPTS).slice(0, ROUNDS);
    const root = H.html('<div class="social" id="soc"></div>');
    let votes = {};
    let open = false;
    let round = 0;
    H.on((pid, type, d) => {
      if (type !== 'vote' || !open || d.r !== round || votes[pid]) return;
      if (!H.player(d.who)) return;
      votes[pid] = d.who;
      H.sfx.blip();
      paintVoters();
    });
    const paintVoters = () => {
      const v = root.querySelector('#voters');
      if (v) v.innerHTML = H.players.map((p) => `<span class="vchip ${votes[p.id] ? 'ok' : ''}">${avatarHtml(p, 40)}</span>`).join('');
    };

    for (round = 1; round <= ROUNDS; round++) {
      votes = {};
      const q = prompts[round - 1];
      root.innerHTML = `
        <div class="qnum">Pregunta ${round} de ${ROUNDS}</div>
        <h1 class="q">¿Quién es más probable que <span>${esc(q)}</span>?</h1>
        <div class="voters" id="voters"></div>
        <div class="bar"><i id="qbar"></i></div>`;
      paintVoters();
      H.say(`¿Quién es más probable que ${q}?`);
      open = true;
      H.pub({ r: round, q, open: true });
      const t0 = Date.now();
      const bar = root.querySelector('#qbar');
      await H.waitUntil(25000, (done) => {
        const iv = H.every(150, () => {
          bar.style.width = `${Math.min(100, ((Date.now() - t0) / 25000) * 100)}%`;
          if (H.players.every((p) => votes[p.id] || !H.online(p.id))) { clearInterval(iv); H.after(500, done); }
        });
      });
      open = false;
      H.pub({ r: round, q, open: false });
      const count = {};
      for (const w of Object.values(votes)) count[w] = (count[w] || 0) + 1;
      const max = Math.max(0, ...Object.values(count));
      const winners = Object.keys(count).filter((id) => count[id] === max);
      for (const [voter, w] of Object.entries(votes)) if (winners.includes(w)) score[voter]++;
      for (const w of winners) { score[w]++; fame[w] += max; }
      const ranked = Object.entries(count).sort((a, b) => b[1] - a[1]);
      root.innerHTML = `
        <div class="qnum">Pregunta ${round} de ${ROUNDS}</div>
        <h2 class="q small">¿Quién es más probable que <span>${esc(q)}</span>?</h2>
        <div class="reveal">${ranked.map(([id, n]) => {
          const p = H.player(id);
          const who = Object.entries(votes).filter(([, w]) => w === id).map(([v]) => H.player(v));
          return `<div class="rv ${winners.includes(id) ? 'win' : ''}">
            ${avatarHtml(p, winners.includes(id) ? 110 : 70)}<b>${esc(p.name)}</b><span class="cnt">${n} voto${n > 1 ? 's' : ''}</span>
            <div class="who">${who.map((w) => avatarHtml(w, 30)).join('')}</div></div>`;
        }).join('') || '<p>Nadie ha votado. Cobardes.</p>'}</div>`;
      if (winners.length === 1) {
        const p = H.player(winners[0]);
        H.say(`${p.name}. No nos sorprende.`);
      } else if (winners.length > 1) H.say('Empate. Sois todos igual de lamentables.');
      H.sfx.good();
      await H.wait(6000);
    }
    const top = Object.entries(fame).sort((a, b) => b[1] - a[1])[0];
    H.end(rankScores(score), top && top[1] ? `Persona con peor reputación de la noche: ${esc(H.player(top[0]).name)} (${top[1]} votos)` : '');
  },

  ctrl(C) {
    let r = 0;
    C.html('<div class="wait"><h2>Mira la tele 👀</h2></div>');
    C.onPub((p) => {
      if (!p.r) return;
      if (!p.open) { C.html('<div class="wait"><div class="big">👀</div><h2>Mira la tele…</h2></div>'); r = p.r; return; }
      if (p.r === r) return;
      r = p.r;
      C.html(`
        <div class="vote">
          <p class="small">¿Quién es más probable que…</p>
          <h3>${esc(p.q)}?</h3>
          <div class="targets">${C.roster.map((pl) => `
            <button class="tgt" data-id="${pl.id}" style="--c:${pl.color}">${avatarHtml(pl, 48)}<b>${esc(pl.name)}${pl.id === C.me.id ? ' (tú)' : ''}</b></button>`).join('')}</div>
        </div>`);
      C.$$('.tgt').forEach((b) => C.tap(b, () => {
        C.send('vote', { r, who: b.dataset.id });
        C.vibrate(30);
        C.html(`<div class="wait"><div class="big">🤫</div><h2>Voto secreto enviado</h2><p>Has votado a ${esc(C.player(b.dataset.id).name)}. Que no se entere.</p></div>`);
      }));
    });
  },
};
