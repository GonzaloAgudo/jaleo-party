import { rankPoints, esc, shuffle, avatarHtml } from '../util.js';

const QS = [
  ['¿Playa o montaña?', '🏖️ Playa', '🏔️ Montaña'], ['¿Cerveza o vino?', '🍺 Cerveza', '🍷 Vino'], ['¿Perro o gato?', '🐶 Perro', '🐱 Gato'],
  ['¿Tortilla con o sin cebolla?', '🧅 Con', '🚫 Sin'], ['¿Madrugar o trasnochar?', '🌅 Madrugar', '🌙 Trasnochar'],
  ['¿Primera cita: cena o copas?', '🍝 Cena', '🍸 Copas'], ['¿Fiesta en casa o discoteca?', '🏠 Casa', '🪩 Discoteca'],
  ['¿Rico y feo o pobre y guapo?', '💰 Rico y feo', '😍 Pobre y guapo'], ['¿Saber cuándo vas a morir o cómo?', '📅 Cuándo', '⚰️ Cómo'],
  ['¿Viajar al pasado o al futuro?', '🦖 Pasado', '🚀 Futuro'], ['¿Pizza con piña?', '🍍 Sí, claro', '🤮 Ni muerto'],
  ['¿Mentir o que te mientan?', '🤥 Mentir', '🙈 Que me mientan'], ['¿Vivir sin música o sin series?', '🎵 Sin música', '📺 Sin series'],
  ['¿Resaca de 2 días o un año sin beber?', '🤢 Resaca', '🚱 Un año sin beber'], ['¿Leer mentes o ser invisible?', '🧠 Leer mentes', '👻 Invisible'],
  ['¿Vacaciones con tus suegros o trabajar en agosto?', '👵 Suegros', '💼 Trabajar'], ['¿Ducha por la mañana o por la noche?', '☀️ Mañana', '🌙 Noche'],
  ['¿Ver el móvil de tu pareja o que vea el tuyo?', '🔍 Ver el suyo', '📱 Que vea el mío'], ['¿Karaoke o bailar?', '🎤 Karaoke', '💃 Bailar'],
  ['¿Tinder o conocer a alguien en un bar?', '📲 Tinder', '🍻 En un bar'], ['¿Dulce o salado?', '🍰 Dulce', '🧂 Salado'],
  ['¿Coche o moto?', '🚗 Coche', '🏍️ Moto'], ['¿Ser famoso o anónimo y rico?', '🌟 Famoso', '🕶️ Anónimo y rico'],
  ['¿Calor o frío?', '🔥 Calor', '❄️ Frío'], ['¿Pelis de miedo o comedias?', '👻 Miedo', '😂 Comedia'],
  ['¿Luz encendida o apagada?', '💡 Encendida', '🌑 Apagada'], ['¿Por la mañana o por la noche?', '🌅 Mañanero', '🌙 Nocturno'],
  ['¿Ligar en la discoteca o en Tinder?', '🪩 Discoteca', '📲 Tinder'], ['¿Ducha juntos o cada uno solo?', '🚿 Juntos', '🧍 Solo'],
  ['¿Despertar con resaca o con alguien al lado?', '🤢 Resaca', '🛏️ Alguien al lado'], ['¿Primera cita en casa o fuera?', '🏠 En casa', '🍽️ Fuera'],
  ['¿Chupitos de tequila o de Jäger?', '🌵 Tequila', '🦌 Jäger'], ['¿Pijama o en pelotas?', '👕 Pijama', '🍑 En pelotas'],
  ['¿Quedarte en la fiesta hasta el final o irte con alguien?', '🎉 Hasta el final', '💋 Irme con alguien'],
  ['¿Sexting o llamada picante?', '💬 Sexting', '📞 Llamada'], ['¿Lencería o nada?', '👙 Lencería', '🙈 Nada'],
  ['¿Borrachera de cerveza o de vino?', '🍺 Cerveza', '🍷 Vino'], ['¿Tu ex o un desconocido?', '💔 Mi ex', '🎲 Desconocido'],
  ['¿Hacerlo en el coche o en la playa?', '🚗 Coche', '🏖️ Playa'], ['¿Dormir abrazados o cada uno en su lado?', '🤗 Abrazados', '↔️ Cada uno a lo suyo'],
];
const ROUNDS = 6;

export default {
  id: 'almas',
  name: 'Almas Gemelas',
  emoji: '💞',
  tag: 'social',
  min: 2,
  desc: 'Se forman parejas al azar. A cada pregunta del tipo «¿playa o montaña?», cada uno contesta en secreto. Si tu pareja ha elegido lo mismo que tú, sumáis. La pareja más compenetrada gana. Las rupturas, por vuestra cuenta.',
  say: 'Por parejas. Contestad en secreto. Si coincidís con vuestra pareja, sumáis.',
  how: ['💞 Te toca una <b>pareja al azar</b>', '🤫 Contesta en secreto cada pregunta', '✅ Si coincidís, sumáis los dos'],

  async host(H) {
    const ids = shuffle(H.players.map((p) => p.id));
    const pairs = [];
    for (let i = 0; i + 1 < ids.length; i += 2) pairs.push([ids[i], ids[i + 1]]);
    if (ids.length % 2 === 1) pairs.push([ids[ids.length - 1], ids.length > 1 ? ids[0] : null]);
    const pts = pairs.map(() => 0);
    const qs = shuffle(QS).slice(0, ROUNDS);
    const root = H.html('<div class="social almas" id="al"></div>');
    let ans = {};
    let open = false;
    let r = 0;
    H.on((pid, type, d) => {
      if (type !== 'ans' || !open || d.r !== r || ans[pid] !== undefined) return;
      ans[pid] = d.c;
      H.sfx.blip();
      paintVoters();
    });
    const pairHtml = (pr, k, reveal = false) => {
      const [a, b] = pr.map((id) => (id ? H.player(id) : null));
      const match = reveal && b && ans[a.id] !== undefined && ans[a.id] === ans[b.id];
      const lbl = (p) => (reveal && p ? `<i>${ans[p.id] === undefined ? '💤' : esc(qs[r - 1][ans[p.id] + 1])}</i>` : '');
      return `<div class="pair ${reveal ? (match ? 'match' : 'nomatch') : ''}">
        <div>${avatarHtml(a, 54)}<b>${esc(a.name)}</b>${lbl(a)}</div>
        <span class="heart">${reveal ? (match ? '💞' : '💔') : '❔'}</span>
        <div>${b ? `${avatarHtml(b, 54)}<b>${esc(b.name)}</b>${lbl(b)}` : '<b>(solo/a)</b>'}</div>
        <em>${pts[k]} pts</em></div>`;
    };
    const paintVoters = () => {
      const v = root.querySelector('#voters');
      if (v) v.innerHTML = H.players.map((p) => `<span class="vchip ${ans[p.id] !== undefined ? 'ok' : ''}">${avatarHtml(p, 40)}</span>`).join('');
    };
    root.innerHTML = `<h1 class="q">💞 Las parejas</h1><div class="pairs">${pairs.map((pr, k) => pairHtml(pr, k)).join('')}</div>`;
    H.say('Estas son las parejas. Que el amor os acompañe.');
    await H.wait(4000);
    for (r = 1; r <= ROUNDS; r++) {
      const [q, A, B] = qs[r - 1];
      ans = {};
      open = true;
      root.innerHTML = `
        <div class="qnum">Pregunta ${r} de ${ROUNDS}</div>
        <h1 class="q">${esc(q)}</h1>
        <div class="abopts"><span>${esc(A)}</span><span>${esc(B)}</span></div>
        <div class="voters" id="voters"></div>`;
      paintVoters();
      H.say(q);
      H.pub({ r, q, A, B, open: true });
      await H.waitUntil(20000, (done) => {
        const iv = H.every(150, () => { if (H.players.every((p) => ans[p.id] !== undefined || !H.online(p.id))) { clearInterval(iv); H.after(400, done); } });
      });
      open = false;
      H.pub({ r, q, A, B, open: false });
      pairs.forEach((pr, k) => {
        const [a, b] = pr;
        if (b && ans[a] !== undefined && ans[a] === ans[b]) pts[k]++;
      });
      root.innerHTML = `<div class="qnum">Pregunta ${r} · ${esc(q)}</div><div class="pairs">${pairs.map((pr, k) => pairHtml(pr, k, true)).join('')}</div>`;
      H.sfx.good();
      await H.wait(4500);
    }
    // Ranking por parejas: los dos miembros quedan en el mismo puesto.
    const order = pairs.map((pr, k) => ({ pr, s: pts[k] })).sort((a, b) => b.s - a.s);
    const groups = [];
    for (const o of order) {
      const members = o.pr.filter((id) => id && !groups.flat().includes(id));
      const last = groups[groups.length - 1];
      if (last && last.s === o.s) last.push(...members); else { const g = [...members]; g.s = o.s; groups.push(g); }
    }
    const best = order[0];
    H.end(rankPoints(groups), best ? `Pareja más compenetrada: ${best.pr.filter(Boolean).map((id) => esc(H.player(id).name)).join(' y ')} (${best.s}/${ROUNDS}) 💞` : '');
  },

  ctrl(C) {
    let r = 0;
    C.html('<div class="wait"><div class="big">💞</div><h2>Mira quién es tu pareja</h2></div>');
    C.onPub((p) => {
      if (!p.r) return;
      if (!p.open) { C.html('<div class="wait"><div class="big">👀</div><h2>¿Habéis coincidido?</h2></div>'); r = p.r; return; }
      if (p.r === r) return;
      r = p.r;
      C.html(`<div class="vote"><h3>${esc(p.q)}</h3><div class="optlist"><button class="optb ab" data-c="0">${esc(p.A)}</button><button class="optb ab" data-c="1">${esc(p.B)}</button></div></div>`);
      C.$$('.optb').forEach((b) => C.tap(b, () => {
        C.send('ans', { r, c: Number(b.dataset.c) });
        C.vibrate(30);
        C.html(`<div class="wait"><div class="big">🤞</div><h2>${esc(b.textContent)}</h2><p>A ver si tu pareja piensa igual…</p></div>`);
      }));
    });
  },
};
