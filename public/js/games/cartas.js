import { rankScores, esc, shuffle, avatarHtml } from '../util.js';

// Cartas propias. Las preguntas llevan un hueco (____) que se rellena con una respuesta.
const QUESTIONS = [
  'Lo que de verdad me pone a cien es ____.',
  'Mi última relación terminó por culpa de ____.',
  'En la despedida de soltero acabamos con ____.',
  'El secreto de un buen matrimonio es ____.',
  'Lo primero que hago al despertarme con resaca es ____.',
  'Mi abuela no sabe que guardo ____ en el cajón de la mesilla.',
  'El nuevo sabor de Kas: ____.',
  'En mi Tinder pone que me gusta ____.',
  'Lo peor que se puede oír en la cama es ____.',
  'Mi plan perfecto para un domingo: ____.',
  'Hacienda me ha pillado declarando ____.',
  'Esta noche voy a triunfar gracias a ____.',
  'El regalo de cumpleaños más raro que me han hecho: ____.',
  'En la cena de Navidad, mi cuñado no paró de hablar de ____.',
  'Mi superpoder secreto: ____.',
  'El próximo reality de la tele: «Supervivientes: ____».',
  'Me he despertado en un hotel con ____ y sin cartera.',
  'Lo que nunca debes llevar a una primera cita: ____.',
  'La nueva asignatura obligatoria del colegio: ____.',
  'Mis padres me pillaron con ____.',
  'En el grupo de WhatsApp de la familia alguien mandó ____.',
  'El lema de mi vida: «Antes muerto que sin ____».',
  'Lo que hace falta en esta fiesta es más ____.',
  'Mi ex me dejó por ____.',
  'El ingrediente secreto de mi tortilla: ____.',
  'Mi médico me ha recetado ____ dos veces al día.',
  'Lo más caro que me he gastado borracho: ____.',
  'Si fuera presidente, prohibiría ____.',
  '¿Qué escondo en el historial del navegador? ____.',
  'Para conquistar a alguien no hay nada como ____.',
  'Llegó la policía y solo encontró ____.',
  'El nuevo deporte olímpico: ____.',
  'Lo único que me queda en la nevera: ____.',
  'He perdido la virginidad tres veces gracias a ____.',
  'Mi jefe me ha despedido por ____.',
  'En la luna de miel lo único que hicimos fue ____.',
  'Mi película porno favorita se llama «____».',
  'Lo que más me arrepiento de esta noche: ____.',
  'La app que de verdad necesitamos: una para ____.',
  'Así es como acaban todas mis fiestas: ____.',
  'Mi vecino de abajo se queja de ____.',
  'Cuando nadie me ve, me dedico a ____.',
  'El mejor consejo que me dio mi padre: nunca te fíes de ____.',
  'En mi funeral quiero que suene ____.',
  'La razón por la que no me dejan entrar en Ikea: ____.',
];
const ANSWERS = [
  'Un trío con el del butano', 'Mi suegra en tanga', 'Un chupito de Jägermeister a las 9 de la mañana', 'El Satisfyer de mi tía', 'Vomitar en un taxi',
  'Un calvo con mucha autoestima', 'Llorar con un anuncio de Navidad', 'Un condón caducado', 'Un cuñado con opiniones', 'Fingir un orgasmo por educación',
  'Mear en la piscina', 'Un tatuaje de mi ex en el culo', 'Hacer el walk of shame un lunes', 'Un kebab a las 6 de la mañana', 'Una resaca de tres días',
  'Mandar un nude al grupo de la familia', 'Una orgía en el Mercadona', 'Bizums de 50 céntimos', 'Un audio de 9 minutos', 'El sudor de un portero de discoteca',
  'Mis fotos de pies en OnlyFans', 'Tinder en modo desesperado', 'Un pezón rebelde', 'Botellón en el tanatorio', 'Un ligue que resulta ser mi primo',
  'Hacer cucharita con un desconocido', 'Pedir perdón por WhatsApp a las 4 de la mañana', 'Un striptease con el pijama del Atleti', 'Una almohada con nombre', 'Un vibrador sin pilas',
  'La lengua de un perro', 'Gemir muy fuerte en un Ikea', 'Un señor de Murcia muy cariñoso', 'Unos calzoncillos de la suerte sin lavar desde 2019', 'Un pedo silencioso en el ascensor',
  'Agua de Valencia en vena', 'Las uñas de los pies de mi abuelo', 'Pagar la cena con tarjetas regalo', 'Ligar en un velatorio', 'Un masaje con final feliz',
  'Despertarme abrazado a un cono de tráfico', 'Un mojito con demasiada hierbabuena', 'Unas esposas con pelito rosa', 'Mi madre leyendo mis mensajes', 'Hacer topless en Benidorm',
  'Un calimocho caliente', 'Comprar un coche estando borracho', 'Llamar a mi ex por el nombre de mi perro', 'Un suspiro durante el sexo', 'Mi colección de sujetadores robados',
  'El olor de un gimnasio en agosto', 'Cobrarle a mi madre por hacerle la cena', 'Que me tiemble la pierna al besar', 'Hacer cosplay de Belén Esteban', 'Cantar Bisbal en la ducha a todo pulmón',
  'Un afterhours en Fuenlabrada', 'La regla de los tres segundos', 'Mi tío borracho bailando reguetón', 'Una piscina de gelatina', 'Unas bragas de abuela muy cómodas',
  'Pelos en el jabón', 'Un selfie en el baño del avión', 'Que me pille Hacienda', 'Mi historial de búsqueda', 'Un gemido de Pato Donald',
  'Despertarme sin ropa en el portal', 'Un camarero con tatuajes en el cuello', 'Robar cubiertos en las bodas', 'Hacer pis de pie en un festival', 'Un chupetón en la frente',
  'Los pelos de la espalda de mi padre', 'Un jacuzzi con desconocidos', 'Pedirle matrimonio a una farola', 'Enamorarme del de Glovo', 'Un sujetador de leopardo',
  'Un pepino demasiado grande', 'Lamer una batería de 9 voltios', 'Los audios de mi abuela', 'Una despedida de soltera en Albacete', 'Mi tanga de la suerte',
  'Vino de tetrabrik', 'Una tortilla sin cebolla', 'Morder en el cuello sin avisar', 'Un helicóptero con el pene', 'Esconderme en el armario del ligue',
  'Lubricante de fresa', 'Ver porno en el móvil del trabajo', 'Un hombre de 40 con patinete', 'Ir al gimnasio solo a mirar', 'Que me hagan ghosting en mi propia boda',
  'Una cita con la tarotista', 'Mi ex con su nueva pareja en mi cumpleaños', 'Un chupito de aceite de oliva', 'Las tetas de mi cuñado', 'Que me vean llorando en el Burger King',
  'Bailar la Macarena en un funeral', 'Masturbarse con el modo vibración', 'Las criptomonedas de mi primo', 'Una cucaracha voladora', 'Ronquidos de oso',
  'El aliento después de un kebab', 'Un beso con lengua a mi jefe', 'Una noche loca en Benidorm', 'El pantalón cagado', 'Que me pongan los cuernos con un influencer',
  'Una suegra que se queda a vivir', 'Pedir la cuenta y salir corriendo', 'Un trío que se convierte en dúo', 'Mis fotos de la comunión', 'Despertarme con un tatuaje de Shrek',
  'Usar los calzoncillos del revés para no lavarlos', 'Una paella con kétchup', 'Hacer sexting con autocorrector', 'El chándal de los domingos', 'Pagar 30 euros por un gin-tonic',
  'Esnifar Cola Cao', 'Correr desnudo por la playa de noche', 'Un gemido en mitad de una videollamada', 'Mi ex cantando en un karaoke', 'Las tetas de Hacienda',
  'Ir de empalmada a trabajar', 'Un primo de Cuenca', 'Una barba con restos de comida', 'Tener 8 gatos', 'La resaca emocional del domingo',
];

export default {
  id: 'cartas',
  name: 'Sin Vergüenza',
  emoji: '🃏',
  tag: 'social',
  min: 3,
  desc: 'Cartas para gente sin vergüenza. En cada ronda hay un juez y una frase con un hueco. Los demás eligen en secreto de su mano la carta que mejor (o peor) la complete. El juez elige su favorita sin saber de quién es. Gana quien más rondas se lleve.',
  say: 'Completad la frase con la carta más bestia de vuestra mano. El juez elige su favorita.',
  how: ['🃏 Si no eres juez, elige de tu mano la carta que <b>complete la frase</b>', '⚖️ El juez lee todas (anónimas) y elige su favorita', '🏆 Cada ronda ganada: +1 · el juez va rotando'],

  async host(H) {
    const ids = shuffle(H.players.map((p) => p.id));
    const score = Object.fromEntries(ids.map((id) => [id, 0]));
    let deck = shuffle(ANSWERS);
    const draw = () => { if (!deck.length) deck = shuffle(ANSWERS); return deck.pop(); };
    const hands = Object.fromEntries(ids.map((id) => [id, Array.from({ length: 6 }, draw)]));
    const qs = shuffle(QUESTIONS);
    const ROUNDS = Math.min(10, Math.max(ids.length, 6));
    const root = H.html('<div class="social cartas" id="ct"></div>');
    let plays = {};
    let ph = '';
    let judge = null;
    let opts = [];
    let pickI = null;
    H.on((pid, type, d) => {
      if (type === 'play' && ph === 'play' && pid !== judge && plays[pid] === undefined && hands[pid]?.includes(d.card)) {
        plays[pid] = d.card;
        H.sfx.blip();
        paintVoters();
      } else if (type === 'win' && ph === 'judge' && pid === judge && opts[d.i]) pickI = d.i;
    });
    const fill = (q, a) => q.replace('____', `<u>${esc(a)}</u>`);
    const paintVoters = () => {
      const v = root.querySelector('#voters');
      if (v) v.innerHTML = ids.filter((id) => id !== judge).map((id) => `<span class="vchip ${plays[id] !== undefined ? 'ok' : ''}">${avatarHtml(H.player(id), 40)}</span>`).join('');
    };
    for (let r = 0; r < ROUNDS; r++) {
      judge = ids[r % ids.length];
      const q = qs[r % qs.length];
      const J = H.player(judge);
      plays = {};
      pickI = null;
      ph = 'play';
      root.innerHTML = `
        <div class="qnum">Ronda ${r + 1} de ${ROUNDS} · Juez: ${avatarHtml(J, 30)} ${esc(J.name)}</div>
        <div class="blackcard">${esc(q).replace('____', '<u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u>')}</div>
        <div class="voters" id="voters"></div>`;
      paintVoters();
      H.say(q.replace('____', 'tal'));
      H.privMany(Object.fromEntries(ids.map((id) => [id, id === judge ? { judge: true, r } : { hand: hands[id], r }])));
      H.pub({ ph: 'play', r, q, judge });
      await H.waitUntil(50000, (done) => {
        H.every(200, () => { if (ids.every((id) => id === judge || plays[id] !== undefined || !H.online(id))) done(); });
      });
      for (const [id, card] of Object.entries(plays)) { hands[id] = hands[id].filter((c) => c !== card); hands[id].push(draw()); }
      opts = shuffle(Object.entries(plays).map(([id, card]) => ({ id, card })));
      if (!opts.length) continue;
      ph = 'judge';
      root.innerHTML = `
        <div class="qnum">⚖️ ${esc(J.name)} está eligiendo…</div>
        <div class="whites">${opts.map((o, i) => `<div class="whitecard" id="w${i}">${fill(q, o.card)}</div>`).join('')}</div>`;
      H.pub({ ph: 'judge', r, q, judge, opts: opts.map((o) => o.card) });
      for (let i = 0; i < opts.length; i++) {
        root.querySelector(`#w${i}`).classList.add('read');
        H.say(q.replace('____', opts[i].card), { rate: 1.05 });
        await H.wait(Math.max(1800, 900 + opts[i].card.length * 60));
        root.querySelector(`#w${i}`).classList.remove('read');
      }
      await H.waitUntil(30000, (done) => { H.every(200, () => { if (pickI !== null || !H.online(judge)) done(); }); });
      ph = 'reveal';
      const wi = pickI ?? Math.floor(Math.random() * opts.length);
      const w = opts[wi];
      score[w.id]++;
      opts.forEach((o, i) => {
        const el = root.querySelector(`#w${i}`);
        el.insertAdjacentHTML('beforeend', `<small>${avatarHtml(H.player(o.id), 24)} ${esc(H.player(o.id).name)}</small>`);
        if (i === wi) el.classList.add('win');
      });
      H.pub({ ph: 'reveal', r, winner: w.id, card: w.card });
      H.sfx.fanfare();
      H.say(`${H.player(w.id).name} se lleva la ronda.`);
      await H.wait(5000);
    }
    H.end(rankScores(score));
  },

  ctrl(C) {
    let priv = {};
    let r = -1;
    let played = false;
    C.html('<div class="wait"><h2>Mira la tele 👀</h2></div>');
    const handView = (q) => {
      C.html(`
        <div class="vote">
          <h3>${esc(q).replace('____', '<u>&nbsp;&nbsp;&nbsp;&nbsp;</u>')}</h3>
          <div class="optlist">${(priv.hand || []).map((c, i) => `<button class="optb white" data-i="${i}">${esc(c)}</button>`).join('')}</div>
        </div>`);
      C.$$('.optb').forEach((b) => C.tap(b, () => {
        if (played) return;
        played = true;
        const card = priv.hand[+b.dataset.i];
        C.send('play', { card });
        C.vibrate(30);
        C.html(`<div class="wait"><div class="big">🃏</div><h2>Has jugado:</h2><p class="whiteq">${esc(card)}</p></div>`);
      }));
    };
    let lastQ = null;
    // La mano puede llegar antes o después que la pregunta: se pinta cuando están las dos.
    C.onPriv((s) => {
      priv = s;
      if (lastQ && s.hand && s.r === r && !played) handView(lastQ);
    });
    C.onPub((p) => {
      if (!p.ph) return;
      const judge = p.judge === C.me.id;
      if (p.ph === 'play' && p.r !== r) {
        r = p.r;
        played = false;
        if (judge) C.html(`<div class="wait"><div class="big">⚖️</div><h2>Eres el juez</h2><p>Espera a que los demás jueguen sus cartas.</p></div>`);
        else { lastQ = p.q; if (priv.hand && priv.r === r) handView(p.q); else C.html('<div class="wait"><h2>Repartiendo cartas…</h2></div>'); }
      } else if (p.ph === 'judge') {
        if (judge) {
          C.html(`<div class="vote"><h3>⚖️ Elige tu favorita</h3><div class="optlist">${p.opts.map((c, i) => `<button class="optb white" data-i="${i}">${esc(c)}</button>`).join('')}</div></div>`);
          C.$$('.optb').forEach((b) => C.tap(b, () => { C.send('win', { i: +b.dataset.i }); C.vibrate(40); C.html('<div class="wait"><div class="big">⚖️</div><h2>Veredicto enviado</h2></div>'); }));
        } else C.html('<div class="wait"><div class="big">🤞</div><h2>El juez está decidiendo…</h2></div>');
      } else if (p.ph === 'reveal') {
        const me = p.winner === C.me.id;
        C.html(`<div class="wait"><div class="big">${me ? '🏆' : '🃏'}</div><h2>${me ? '¡Ronda para ti!' : `Gana ${esc(C.player(p.winner).name)}`}</h2><p class="whiteq">${esc(p.card)}</p></div>`);
      }
    });
  },
};
