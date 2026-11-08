import { rankPoints, esc, randInt, avatarHtml } from '../util.js';

const LIMIT = 90;
const N = 40;

export default {
  id: 'atraco',
  name: 'El Atraco',
  emoji: '💰',
  tag: 'vs',
  min: 1,
  sensors: true,
  desc: 'Cada uno tiene una caja fuerte con una combinación de 3 números. Gira el móvil como si fuera la rueda de la caja: cuanto más cerca del número, más caliente se pone y más vibra. Pero si pruebas un número equivocado, salta la alarma.',
  say: 'Girad el móvil como la rueda de una caja fuerte. Cuando esté caliente, probad. Si falláis, salta la alarma.',
  how: ['🔄 <b>Gira el móvil</b> (plano, como una ruleta) o arrastra la rueda con el dedo', '🔥 Cuanto más <b>caliente</b> y más vibra, más cerca del número', '🔓 Pulsa <b>PROBAR</b>: si fallas, alarma y 2,5 s bloqueado'],

  async host(H) {
    const prog = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const fails = Object.fromEntries(H.players.map((p) => [p.id, 0]));
    const order = [];
    let open = false;
    const root = H.html(`
      <div class="atraco">
        <div class="ahead"><span>💰 EL ATRACO</span><span id="atime"></span></div>
        <div class="safes">${H.players.map((p) => `
          <div class="safe" id="sf-${p.id}" style="--c:${p.color}">
            <div class="sdoor"><div class="swheel">⚙️</div><div class="slights"><i></i><i></i><i></i></div></div>
            <div class="sname">${avatarHtml(p, 34)} ${esc(p.name)}</div>
          </div>`).join('')}</div>
      </div>`);
    const $ = (s) => root.querySelector(s);
    const paint = (id) => {
      const el = $(`#sf-${id}`);
      el.querySelectorAll('.slights i').forEach((l, i) => l.classList.toggle('on', i < prog[id]));
      if (prog[id] >= 3) el.classList.add('open');
    };
    const combos = {};
    for (const p of H.players) {
      const a = randInt(0, N - 1);
      const b = (a + randInt(8, 32)) % N;
      const c = (b + randInt(8, 32)) % N;
      combos[p.id] = [a, b, c];
    }
    H.privMany(Object.fromEntries(H.players.map((p) => [p.id, { combo: combos[p.id] }])));

    H.on((pid, type, d) => {
      if (!open || prog[pid] >= 3) return;
      const el = $(`#sf-${pid}`);
      if (type === 'digit' && d.i === prog[pid]) {
        prog[pid]++;
        paint(pid);
        H.sfx.blip();
        if (prog[pid] >= 3) {
          order.push(pid);
          H.sfx.coin();
          H.banner(`💰 ${esc(H.player(pid).name)} ha abierto su caja${order.length === 1 ? ' ¡la primera!' : ''}`, 1600, 'small');
          if (order.length === 1) H.say(`${H.player(pid).name} ya tiene el botín.`);
        }
      } else if (type === 'fail') {
        fails[pid]++;
        el.classList.remove('alarm');
        void el.offsetWidth;
        el.classList.add('alarm');
        H.sfx.bad();
      }
    });

    H.pub({ go: false });
    await H.wait(1000);
    await H.countdown();
    open = true;
    const t0 = Date.now();
    H.pub({ go: true });
    let siren = false;
    await H.waitUntil(LIMIT * 1000, (done) => {
      const iv = H.every(250, () => {
        const left = Math.max(0, LIMIT - (Date.now() - t0) / 1000);
        $('#atime').textContent = `⏱ ${Math.ceil(left)}`;
        if (left < 15 && !siren) { siren = true; root.classList.add('siren'); H.say('¡Viene la policía! Daos prisa.'); }
        if (H.players.every((p) => prog[p.id] >= 3 || !H.online(p.id))) { clearInterval(iv); done(); }
      });
    });
    open = false;
    H.pub({ go: false, over: true });
    const rest = H.players.filter((p) => !order.includes(p.id)).sort((a, b) => prog[b.id] - prog[a.id] || fails[a.id] - fails[b.id]);
    const groups = [...order.map((id) => [id]), ...rest.map((p) => [p.id])];
    const clumsy = Object.entries(fails).sort((a, b) => b[1] - a[1])[0];
    if (!order.length) H.say('Nadie ha abierto nada. Os han pillado a todos.');
    await H.wait(1500);
    H.end(rankPoints(groups), clumsy && clumsy[1] ? `Más alarmas disparadas: ${esc(H.player(clumsy[0]).name)} (${clumsy[1]} 🚨)` : 'Ni una alarma. Profesionales.');
  },

  ctrl(C) {
    C.html(`
      <div class="safec">
        <div class="heat" id="heat">❄️ Frío</div>
        <div class="dialwrap" id="dw">
          <div class="mark">▼</div>
          <div class="dial" id="dial">${Array.from({ length: N }, (_, i) => `<span style="transform:rotate(${i * 9}deg)"><b>${i % 5 === 0 ? i : '·'}</b></span>`).join('')}</div>
          <div class="dnum" id="dnum">0</div>
        </div>
        <div class="dots" id="dots"><i></i><i></i><i></i></div>
        <button class="act" id="try" disabled>🔓 PROBAR</button>
        <p class="small" id="hint">Gira el móvil plano o arrastra la rueda</p>
      </div>`);
    const dial = C.$('#dial'), dnum = C.$('#dnum'), heat = C.$('#heat'), tryB = C.$('#try');
    let combo = null;
    let idx = 0;
    let go = false;
    let locked = 0;
    let angle = 0;
    let gyroBase = null;
    let touchOff = 0;
    let last = -1;
    const cur = () => (((Math.round(angle / 9)) % N) + N) % N;
    const dist = () => { if (!combo || idx >= 3) return 99; const d = Math.abs(cur() - combo[idx]); return Math.min(d, N - d); };
    const paint = () => {
      dial.style.transform = `rotate(${-angle}deg)`;
      const n = cur();
      dnum.textContent = n;
      const d = dist();
      const lvl = d === 0 ? 4 : d <= 2 ? 3 : d <= 5 ? 2 : d <= 10 ? 1 : 0;
      heat.textContent = ['❄️ Helado', '🧊 Frío', '🌤️ Templado', '🔥 ¡Caliente!', '🔥🔥 ¡¡ARDIENDO!!'][lvl];
      heat.className = `heat h${lvl}`;
      if (n !== last) {
        last = n;
        if (go && d <= 5) C.vibrate(d === 0 ? 70 : 12 + (5 - d) * 8);
      }
    };
    C.orient((o) => {
      if (gyroBase === null) gyroBase = o.a;
      let a = gyroBase - o.a;
      a = ((a % 360) + 360) % 360;
      angle = a + touchOff;
      paint();
    });
    const dw = C.$('#dw');
    let dragA = null;
    const angOf = (e) => { const b = dw.getBoundingClientRect(); return (Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)) * 180) / Math.PI; };
    dw.addEventListener('pointerdown', (e) => { dragA = angOf(e); try { dw.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } });
    dw.addEventListener('pointermove', (e) => {
      if (dragA === null) return;
      const a = angOf(e);
      let d = a - dragA;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      dragA = a;
      touchOff -= d;
      angle -= d;
      paint();
    });
    dw.addEventListener('pointerup', () => { dragA = null; });
    C.tap(tryB, () => {
      if (!go || !combo || idx >= 3 || Date.now() < locked) return;
      if (dist() === 0) {
        C.send('digit', { i: idx });
        idx++;
        C.$$('#dots i').forEach((d, i) => d.classList.toggle('on', i < idx));
        C.vibrate([80, 50, 80]);
        if (idx >= 3) { tryB.disabled = true; C.$('#hint').textContent = '💰 ¡Caja abierta! Disfruta del botín.'; heat.textContent = '💰💰💰'; }
        else paint();
      } else {
        C.send('fail');
        locked = Date.now() + 2500;
        tryB.disabled = true;
        tryB.textContent = '🚨 ¡ALARMA!';
        C.vibrate(500);
        C.after(2500, () => { tryB.disabled = !go; tryB.textContent = '🔓 PROBAR'; });
      }
    });
    C.onPriv((s) => { if (s.combo) { combo = s.combo; paint(); } });
    C.onPub((p) => {
      go = !!p.go;
      if (go && idx < 3 && Date.now() >= locked) tryB.disabled = false;
      if (p.over) { tryB.disabled = true; C.$('#hint').textContent = idx >= 3 ? '💰 ¡Lo conseguiste!' : '🚓 Se acabó el tiempo.'; }
    });
    paint();
  },
};
