import { esc, pick, shuffle, avatarHtml } from '../util.js';

const ING = {
  ron: '🏝️ Ron', ginebra: '🍸 Ginebra', vodka: '🐻‍❄️ Vodka', tequila: '🌵 Tequila', cachaza: '🦜 Cachaza', vino: '🍷 Vino tinto',
  cava: '🍾 Cava', brandy: '🥃 Brandy', melocoton: '🍑 Licor melocotón', triple: '🟠 Triple seco', lima: '🍋 Lima', azucar: '🍬 Azúcar',
  menta: '🌿 Hierbabuena', soda: '🫧 Soda', cola: '🥤 Cola', tonica: '💧 Tónica', sal: '🧂 Sal', pina: '🍍 Piña', coco: '🥥 Coco',
  naranja: '🍊 Naranja', granadina: '🍒 Granadina', arandano: '🫐 Arándano', ginger: '🍺 Ginger beer', tomate: '🍅 Tomate',
  tabasco: '🌶️ Tabasco', cafe: '☕ Café', hielo: '🧊 Hielo',
};
const RECIPES = [
  { n: 'Mojito', i: ['ron', 'lima', 'azucar', 'menta', 'soda'] },
  { n: 'Cubata', i: ['hielo', 'ron', 'cola'] },
  { n: 'Gin-tonic', i: ['hielo', 'ginebra', 'tonica', 'lima'] },
  { n: 'Margarita', i: ['sal', 'tequila', 'triple', 'lima'] },
  { n: 'Caipiriña', i: ['lima', 'azucar', 'cachaza', 'hielo'] },
  { n: 'Calimocho', i: ['vino', 'cola'] },
  { n: 'Piña colada', i: ['ron', 'pina', 'coco'] },
  { n: 'Tequila sunrise', i: ['tequila', 'naranja', 'granadina'] },
  { n: 'Destornillador', i: ['hielo', 'vodka', 'naranja'] },
  { n: 'Cosmopolitan', i: ['vodka', 'triple', 'arandano', 'lima'] },
  { n: 'Moscow mule', i: ['vodka', 'ginger', 'lima'] },
  { n: 'Agua de Valencia', i: ['cava', 'naranja', 'vodka', 'ginebra'] },
  { n: 'Bloody Mary', i: ['vodka', 'tomate', 'tabasco', 'sal'] },
  { n: 'Carajillo', i: ['cafe', 'brandy'] },
  { n: 'Sangría', i: ['vino', 'naranja', 'azucar', 'soda'] },
  { n: 'Sex on the beach', i: ['vodka', 'melocoton', 'naranja', 'arandano'] },
  { n: 'Chupito del Diablo', i: ['tequila', 'tabasco'] },
  { n: 'Tinto de verano', i: ['hielo', 'vino', 'soda'] },
];
const LIMIT = 100;
const PATIENCE = 40;
const INSULTS = ['¡Eso no lleva {x}, animal!', '¿{x}? ¿En serio?', 'El cliente ha visto {x} y se ha ido a vomitar', '{x}… Te despido.'];

export default {
  id: 'barra',
  name: 'Barra Libre',
  emoji: '🍹',
  tag: 'coop',
  min: 1,
  sensors: true,
  desc: 'Sois los camareros de un bar a reventar. Cada uno tiene solo algunas botellas en su móvil, así que hay que gritarse: «¡¿Quién tiene la ginebra?!». Echad los ingredientes EN ORDEN y agitad la coctelera.',
  say: 'Echad los ingredientes de cada cóctel en orden. Cada uno tiene unas botellas distintas. Gritad. Y al final, agitad.',
  how: ['🍹 Mira el cóctel y su receta en la tele', '👆 Si tienes el siguiente ingrediente, <b>púlsalo</b>. El orden importa', '🫨 Con todo dentro: <b>agitad un móvil</b> para servir', '🔀 Cada 30 s se cambian las botellas de sitio'],

  async host(H) {
    const n = H.players.length;
    const recipes = shuffle(RECIPES).slice(0, Math.min(RECIPES.length, 8 + n));
    const pool = [...new Set(recipes.flatMap((r) => r.i))];
    const contrib = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    let orders = [];
    let shaker = [];
    let needShake = false;
    let served = 0;
    let lost = 0;
    let ruined = 0;
    let t = 0;
    let running = false;
    let swapT = 30;
    let ownerOf = {};

    const root = H.html(`
      <div class="barra">
        <div class="bhead"><span id="btime"></span><span id="bscore"></span></div>
        <div class="orders" id="orders"></div>
        <div class="shaker" id="shaker"></div>
        <div class="owners" id="owners"></div>
      </div>`);
    const $ = (s) => root.querySelector(s);

    const deal = () => {
      ownerOf = {};
      const ids = shuffle(H.players.map((p) => p.id));
      const map = Object.fromEntries(ids.map((id) => [id, []]));
      shuffle(pool).forEach((ing, i) => { map[ids[i % ids.length]].push(ing); ownerOf[ing] = ids[i % ids.length]; });
      H.privMany(Object.fromEntries(Object.entries(map).map(([id, list]) => [id, { ings: list, v: Date.now() }])));
      $('#owners').innerHTML = H.players.map((p) => `<span>${avatarHtml(p, 28)} ${map[p.id].length} botellas</span>`).join('');
    };
    const newOrder = () => {
      const r = pick(recipes.filter((x) => !orders.some((o) => o.n === x.n))) || pick(recipes);
      orders.push({ ...r, left: PATIENCE });
    };
    const paint = () => {
      $('#btime').textContent = `⏱ ${Math.max(0, Math.ceil(LIMIT - t))}`;
      $('#bscore').textContent = `🍹 ${served} servidos · 😡 ${lost} perdidos`;
      $('#orders').innerHTML = orders.map((o, k) => `
        <div class="order ${k === 0 ? 'cur' : ''}">
          <h3>${esc(o.n)}</h3>
          <ol>${o.i.map((x, j) => `<li class="${k === 0 && j < shaker.length ? 'in' : ''}">${ING[x]}</li>`).join('')}</ol>
          <div class="pat"><i style="width:${(o.left / PATIENCE) * 100}%"></i></div>
        </div>`).join('');
      $('#shaker').innerHTML = needShake ? '<div class="shk">🫨 ¡AGITAD UN MÓVIL!</div>' : `🍸 ${shaker.map((x) => ING[x].split(' ')[0]).join(' ') || 'Coctelera vacía'}`;
    };

    const syncPub = () => H.pub({ cur: orders[0]?.n || '', next: orders[0]?.i[shaker.length] || null, shake: needShake, step: shaker.length, total: orders[0]?.i.length || 0 });

    H.on((pid, type, d) => {
      if (!running || !orders.length) return;
      const o = orders[0];
      if (type === 'add' && !needShake) {
        if (ownerOf[d.ing] !== pid) return;
        if (o.i[shaker.length] === d.ing) {
          shaker.push(d.ing);
          contrib[pid]++;
          H.sfx.blip();
          if (shaker.length === o.i.length) { needShake = true; H.sfx.good(); H.players.forEach((p) => H.buzz(p.id, [60, 40, 60])); }
        } else {
          shaker = [];
          ruined++;
          H.sfx.bad();
          H.buzz(pid, 300);
          H.banner(`${esc(H.player(pid).name)}: ${pick(INSULTS).replace('{x}', ING[d.ing].split(' ').slice(1).join(' ').toLowerCase())}`, 1700, 'small');
        }
        syncPub();
        paint();
      } else if (type === 'shake' && needShake) {
        needShake = false;
        shaker = [];
        served++;
        contrib[pid] += 2;
        orders.shift();
        H.sfx.coin();
        H.banner(`🍹 ¡${esc(o.n)} servido!`, 1100, 'small');
        if (orders.length < 3) newOrder();
        syncPub();
        paint();
      }
    });

    newOrder(); newOrder(); newOrder();
    deal();
    paint();
    await H.wait(1500);
    await H.countdown();
    running = true;
    syncPub();
    H.loop((dt) => {
      if (!running) return;
      t += dt;
      swapT -= dt;
      for (const o of orders) o.left -= dt * (o === orders[0] ? 1 : 0.5);
      const gone = orders.filter((o) => o.left <= 0);
      if (gone.length) {
        if (gone.includes(orders[0])) { shaker = []; needShake = false; }
        orders = orders.filter((o) => o.left > 0);
        lost += gone.length;
        H.sfx.bad();
        H.banner('😡 Un cliente se ha ido sin pagar', 1300, 'small');
        while (orders.length < 3) newOrder();
        syncPub();
      }
      if (swapT <= 0 && t < LIMIT - 5) {
        swapT = 30;
        deal();
        H.banner('🔀 ¡Cambio de turno! Botellas nuevas', 1600);
        H.say('Cambio de botellas.');
        H.players.forEach((p) => H.buzz(p.id, [200, 80, 200]));
      }
      paint();
      if (t >= LIMIT) {
        running = false;
        H.pub({ over: true });
        H.say(served >= 8 ? `${served} cócteles. Sois unos profesionales.` : served >= 4 ? `${served} cócteles. Aprobado raspado.` : `${served} cócteles. Os despido a todos.`);
        H.after(2500, () => {
          const top = Object.entries(contrib).sort((a, b) => b[1] - a[1])[0];
          const pts = {};
          for (const p of H.players) pts[p.id] = Math.min(90, served * 11) + (p.id === top[0] && top[1] > 0 ? 20 : 0);
          H.end(pts, `${served} cócteles servidos (+11 c/u a todos) · ${ruined} destrozados · Empleado del mes: ${esc(H.player(top[0]).name)} (+20)`);
        });
      }
    });
  },

  ctrl(C) {
    C.html(`
      <div class="bctl">
        <div class="bnow" id="bnow">Mira la tele</div>
        <div class="ings" id="ings"></div>
        <button class="act hidden" id="shk">🫨 AGITAR (o agita el móvil)</button>
      </div>`);
    let ings = [];
    let pub = {};
    let lastShake = 0;
    const shk = C.$('#shk');
    const doShake = () => {
      if (!pub.shake || performance.now() - lastShake < 800) return;
      lastShake = performance.now();
      C.send('shake');
      C.vibrate(100);
    };
    const paintIngs = () => {
      C.$('#ings').innerHTML = ings.map((x) => `<button class="ing" data-i="${x}">${ING[x]}</button>`).join('');
      C.$$('.ing').forEach((b) => C.tap(b, () => { C.send('add', { ing: b.dataset.i }); C.vibrate(20); b.classList.add('push'); C.after(150, () => b.classList.remove('push')); }));
    };
    const paintHead = () => {
      C.$('#bnow').innerHTML = pub.cur ? `Preparando: <b>${esc(pub.cur)}</b> · ${pub.step}/${pub.total}` : 'Mira la tele';
      shk.classList.toggle('hidden', !pub.shake);
    };
    C.onPriv((s) => { if (s.ings) { ings = s.ings; paintIngs(); C.vibrate(80); } });
    C.onPub((p) => {
      if (p.over) return C.html('<div class="wait"><div class="big">🍻</div><h2>Fin del turno</h2></div>');
      pub = p;
      paintHead();
    });
    C.tap(shk, doShake);
    C.motion((m) => { if (m.mag > 14) doShake(); });
  },
};
