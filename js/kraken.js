// El kraken: el jefe del Holandés Laburante. Llega cuando hay 8 mirando el mar: se va el agua, salen ocho tentáculos y
// una cabeza con un solo ojo, y hay que pelearle en tres etapas (los tentáculos, el ojo y la deidad). Solo se pierde si
// agarra a todos a la vez. Por ahora solo aparece en el modo de prueba: ?demo&gente=8&nivel=6
window.KRAKEN = (function () {
  'use strict';
  const MIN = 8, LIBERAR = 100;
  const POR = { tent: 30, ojo: 175, dios: 170 }; // vida por persona (cuenta como mínimo 8)
  const CADA = { e3: 7000, e4: 10000, e5: 8000 }; // cada cuánto agarra a alguien (con 8; con más, más seguido)
  const PELEA = 44000; // de que llegan los 8 a "¡Colonia al ataque!"
  const TRANS = { e4: 6000, e5: 7000 }; // lo que tarda en enfurecerse y en subir al cielo
  const TENT = [0, 1, 2, 3, 4, 5, 6, 7], ORDEN = [2, 5, 0, 7, 3, 4, 1, 6]; // en qué orden salen del agujero
  const CLAVES = ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 'ojo', 'dios'];
  const POEMA = [
    'El mar se quedó callado, como quien escucha.',
    'No hay gaviotas. El viento se olvidó de soplar.',
    'La arena está fría, aunque el sol nunca se fue.',
    'Allá lejos, el agua respira: sube, baja, sube.',
    'Y de golpe, el mar entero se escurre por un agujero.',
    'Nadie dice nada. Una mano busca otra mano.',
    'Allá abajo, en lo más hondo, algo abre un ojo.',
    'Son ocho. Ya no hay vuelta atrás.',
  ];
  const VOCES = [[22500, 'Mi laburante volvió con las manos vacías.', false], [26500, 'Ya tengo sus mascotas.', false], [29500, 'DENME SUS VACACIONES.', true]];
  const SUSTOS = ['😱', '😨', '😰', '🫣', '😳', '‼️'], GRITOS = ['¡Ayuda!', '¡Suéltenme!', '😵', '¡Auxilio!'];
  const VIOLETA = ['#b48ae0', '#7a3fb0', '#e9d8ff', '#ffe39a'], AMARILLO = ['#fff2c8', '#ffe39a', '#ffc857', '#ffffff'], GRIS = ['#8a8494', '#5d5866', '#c9c4d1'];
  const BORDE = '#2a2133', BORDE2 = 'rgba(72, 60, 88, .55)', BRILLO = 'rgba(92, 78, 112, .45)', NEGRO = '#0b090f';
  const PUNTO = 'rgba(212, 186, 88, .85)', PUNTO_C = 'rgba(255, 255, 255, .9)';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const suave = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  // Las formas salen de una semilla fija: en todos los celus el kraken es el mismo.
  let semilla = 7;
  const rnd = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646;
  const FORMA = TENT.map((i) => ({ fase: rnd() * 6.28, vel: 0.55 + rnd() * 0.4, amp: 0.75 + rnd() * 0.35, largo: 0.85 + rnd() * 0.3, curl: i < 4 ? -1 : 1 }));
  const MANCHAS = Array.from({ length: 80 }, () => [rnd(), rnd(), 0.6 + rnd() * 1.5]);

  let A = null, k = null;
  const toca = () => !!A && !!A.prueba && A.nivelPrueba === 6;
  const yo = () => A.yo();
  const gente = () => [...A.escena.keys()];
  const capa = () => document.querySelector('.mirar-capa');
  const cielo = () => document.getElementById('sky');
  const enviar = (m) => { try { A.S.enviarMar(Object.assign({ pi: k && k.pi }, m)); } catch (e) { /* sin red */ } };
  const son = (fn, ...a) => { try { return window.KSON && KSON[fn] ? KSON[fn](...a) : null; } catch (e) { return null; } };
  const callar = (si) => { try { if (window.INICIO && INICIO.callar) INICIO.callar(si); } catch (e) { /* nada */ } };
  const contar = (c, n) => { try { A.S.contar(c, n); } catch (e) { /* nada */ } };
  const cero = () => Object.fromEntries(CLAVES.map((c) => [c, 0]));
  const maxi = (c) => (c === 'ojo' ? POR.ojo : c === 'dios' ? POR.dios : POR.tent) * k.n;
  const baseFrac = (i) => ((i - 3.5) / 3.5) * 0.92;
  const enPelea = () => !!k && ['e3', 'trans4', 'e4', 'trans5', 'e5'].includes(k.fase);
  const peleando = () => !!k && ['e3', 'e4', 'e5'].includes(k.fase);
  function luego(ms, fn) { const kk = k; setTimeout(() => { if (k && k === kk) fn(); }, ms); }
  function vida(c) {
    let v = maxi(c) - k.mios[c];
    for (const id in k.otros) v -= k.otros[id][c] || 0;
    return Math.max(0, v);
  }

  function iniciar(api) { A = api; }
  function revisar() {
    if (!toca()) return;
    if (!cielo() || !capa() || !A.escena.has(yo())) { salir(); return; }
    if (!k) armar();
  }
  function armar() {
    k = { fase: 'espera', contados: [], ultCuenta: 0, aguaT: 0, pi: 0, n: MIN, hechos: new Set(), mios: cero(), otros: {}, mandado: '', mandadoT: 0,
      agarres: new Map(), yoAtr: null, lib: {}, cap: { e3: -1, e4: -1, e5: -1 }, t4: 0, t5: 0, fin: 0, gano: false, muertos: {}, todosDesde: 0,
      sustos: {}, flash: 0, sacude: 0, rayoT: 0, geo: null, geoT: 0, espinas: [], cabeza: null, msg: null, musica: undefined, callado: false, golpes: 0, ultT: Date.now() };
    k.atras = lienzo('k-atras'); k.frente = lienzo('k-frente');
    document.body.classList.add('kraken'); // sin gaviotas desde que empieza a juntarse la gente
    k.reloj = setInterval(tick, 200);
    k.raf = requestAnimationFrame(dibujar);
    tick();
  }
  function lienzo(cls) { const c = document.createElement('canvas'); c.className = 'k-lienzo ' + cls; cielo().appendChild(c); return c; }
  function salir() {
    if (!k) return;
    clearInterval(k.reloj); cancelAnimationFrame(k.raf);
    if (k.golpes) contar('kraken.golpes', k.golpes);
    document.querySelectorAll('.k-lienzo, .k-cartel, .k-poema, .k-voz, .k-cuenta, .k-barra, .k-atrapado, .k-final').forEach((n) => n.remove());
    document.querySelectorAll('#sky .personita').forEach((el) => { el.classList.remove('k-oculta', 'k-agarrada', 'k-forceja'); el.querySelectorAll('.k-excl').forEach((n) => n.remove()); });
    document.body.classList.remove('kraken', 'k-solos', 'k-brava');
    if (k.callado) callar(false);
    son('parar');
    k = null;
  }

  // ---------- el reloj ----------
  function tick() {
    if (!k) return;
    if (!capa()) { salir(); return; }
    const t = Date.now(), dt = Math.min(1000, t - k.ultT);
    k.ultT = t;
    if (t - k.geoT > 500) medir();
    if (k.fase === 'espera') espera(t);
    else if (k.fase === 'previa') previa(t);
    if (enPelea()) pelear(t, dt);
    ambiente(t);
    pintarDom(t);
  }
  // Sin música de la app, todo lo que no sea gente se va, el cielo se oscurece; cada etapa con su música.
  function ambiente(t) {
    const activo = !!k.pi && !(k.fin && t - k.fin > 7000);
    document.body.classList.toggle('k-solos', activo);
    document.body.classList.toggle('k-brava', activo && !!k.t5);
    if (activo !== k.callado) { k.callado = activo; callar(activo); }
    const m = !activo || k.fin ? null : k.fase === 'previa' ? (t - k.pi < PELEA ? 'latido' : 'pelea') : k.fase === 'e3' ? 'pelea' : k.fase === 'trans4' || k.fase === 'e4' ? 'furia' : 'deidad';
    if (m !== k.musica) { k.musica = m; son('musica', m); }
    if (k.pi && !k.fin && ['previa', 'trans4', 'e4'].includes(k.fase) && t >= k.rayoT) { if (k.rayoT) { k.flash = t; son('relampago'); } k.rayoT = t + 8000 + Math.random() * 10000; }
  }

  // ---------- etapa 1: van llegando ----------
  function espera(t) {
    const hay = gente();
    k.contados = k.contados.filter((id) => A.escena.has(id));
    const nuevos = hay.filter((id) => !k.contados.includes(id));
    if (nuevos.includes(yo())) { nuevos.splice(nuevos.indexOf(yo()), 1); nuevos.unshift(yo()); }
    if (nuevos.length && k.contados.length < MIN && t - k.ultCuenta >= (k.contados.length ? 2600 : 500)) { k.contados.push(nuevos[0]); k.ultCuenta = t; llego(k.contados.length, nuevos[0], t); }
    // quien todavía no cuenta, todavía no se ve
    A.escena.forEach((p, id) => {
      const ve = k.contados.includes(id) || k.contados.length >= MIN;
      if (p.el.classList.contains('k-oculta') === ve) { p.el.classList.toggle('k-oculta', !ve); if (ve) aparecer(p.el); }
    });
    if (k.contados.length >= MIN && t - k.ultCuenta >= 3500) empezar(t, hay.length, true);
  }
  function aparecer(el) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  function llego(n, pid, t) {
    son('llegaUno');
    if (POEMA[n - 1]) poema(POEMA[n - 1]);
    if (n === 5 && !k.aguaT) seVaElAgua(t, pid);
  }
  function seVaElAgua(t, quinto) {
    k.aguaT = t;
    son('seVaElAgua');
    const habla = k.contados.includes('juli') ? 'juli' : quinto;
    const otros = k.contados.filter((id) => id !== habla && id !== yo());
    const responde = otros.includes('sofi') ? 'sofi' : otros[0] || k.contados.find((id) => id !== habla);
    luego(2600, () => { const p = A.escena.get(habla); if (p) { A.globito(p, '¿¡Vieron eso!?'); A.saludar(p); } son('vieronEso'); });
    luego(5000, () => { const p = A.escena.get(responde); if (p) A.globito(p, '¿Y el mar? ¿Dónde está el mar?'); });
  }
  function empezar(pi, n, mio) {
    k.pi = pi; k.n = Math.max(MIN, n || MIN); k.fase = 'previa';
    if (!k.aguaT) k.aguaT = pi - 8000;
    A.escena.forEach((p) => { if (p.el.classList.contains('k-oculta')) { p.el.classList.remove('k-oculta'); aparecer(p.el); } });
    if (mio) enviar({ t: 'k-pi', pi, n: k.n });
  }

  // ---------- etapa 2: sale ----------
  function previa(t) {
    const e = t - k.pi;
    una('solos', e, 0, () => { k.flash = t; son('relampago'); A.escena.forEach((p) => excl(p.el)); });
    ORDEN.forEach((i, j) => una('t' + i, e, 4000 + j * 1400, () => son('saleTentaculo')));
    una('cabeza', e, 15200, () => son('emergeCabeza'));
    una('ojo', e, 20500, () => son('abreElOjo'));
    VOCES.forEach(([ms, txt, grito], j) => una('voz' + j, e, ms, () => voz(txt, grito)));
    if (e >= 0 && e < 33000) sustos(t);
    for (let s = 10; s >= 1; s--) una('c' + s, e, PELEA - s * 1000, () => cuenta(s));
    una('ya', e, PELEA, () => cuenta(0));
    if (e >= PELEA) { k.fase = 'e3'; pista('¡Pegale a los tentáculos!', 4500); }
  }
  // Cada cosa de la cinemática pasa una sola vez (quien llega tarde no escucha todo junto).
  function una(clave, e, ms, fn) {
    if (e < ms || k.hechos.has(clave)) return;
    k.hechos.add(clave);
    if (e - ms < 1500) fn();
  }
  function excl(el) {
    const s = document.createElement('span');
    s.className = 'k-excl'; s.textContent = '!';
    el.appendChild(s);
    setTimeout(() => s.remove(), 3000);
  }
  function sustos(t) {
    A.escena.forEach((p, id) => {
      const s = k.sustos[id];
      if (!s) { k.sustos[id] = t + 3200 + (A.hash(id) % 3500); return; }
      if (t < s) return;
      k.sustos[id] = t + 5200 + Math.random() * 2600;
      A.globito(p, SUSTOS[Math.floor(Math.random() * SUSTOS.length)]);
    });
  }
  function poema(txt) {
    const cp = capa();
    if (!cp) return;
    cp.querySelectorAll('.k-poema').forEach((n) => { n.classList.add('fuera'); setTimeout(() => n.remove(), 900); });
    const el = document.createElement('p');
    el.className = 'k-poema'; el.textContent = txt;
    cp.appendChild(el);
    setTimeout(() => { el.classList.add('fuera'); setTimeout(() => el.remove(), 900); }, 9000);
  }
  function voz(txt, grito) {
    const cp = capa();
    if (!cp) return;
    const dur = son('voz', txt, grito) || 2.6;
    cp.querySelectorAll('.k-voz').forEach((n) => n.remove());
    const el = document.createElement('div');
    el.className = 'k-voz' + (grito ? ' grito' : ''); el.textContent = txt;
    cp.appendChild(el);
    setTimeout(() => { el.classList.add('fuera'); setTimeout(() => el.remove(), 800); }, Math.max(2800, dur * 1000 + 900));
  }
  function cuenta(s) {
    const cp = capa();
    if (!cp) return;
    let el = cp.querySelector('.k-cuenta');
    if (!el) { el = document.createElement('div'); el.className = 'k-cuenta'; el.innerHTML = '<b></b>'; cp.appendChild(el); }
    const b = el.querySelector('b');
    b.className = s === 0 ? 'ya' : s <= 3 ? 'rojo' : '';
    b.textContent = s === 0 ? '¡COLONIA AL ATAQUE!' : String(s);
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    if (s === 0) { son('alAtaque'); el.classList.add('sale'); setTimeout(() => el.remove(), 1900); } else son(s <= 3 ? 'alarma' : 'tic');
  }
  function pista(txt, ms) { k.msg = txt ? { txt, hasta: Date.now() + ms } : null; }

  // ---------- etapas 3, 4 y 5: la pelea ----------
  function pelear(t, dt) {
    TENT.forEach((i) => { if (!k.muertos[i] && vida('t' + i) <= 0) { k.muertos[i] = t; son('cortaTentaculo'); soltarDe(i); } });
    if (k.fase === 'e3' && TENT.every((i) => k.muertos[i])) pasarA('e4', t);
    if (k.fase === 'trans4' && t >= k.t4 + TRANS.e4) { k.fase = 'e4'; pista('¡Al ojo! Abierto, pega doble', 5000); }
    if (k.fase === 'e4' && vida('ojo') <= 0) pasarA('e5', t);
    if (k.fase === 'trans5' && t >= k.t5 + TRANS.e5) { k.fase = 'e5'; pista('¡Ahora o nunca!', 4000); }
    if (k.fase === 'e5' && vida('dios') <= 0) { terminar(true, t); return; }
    if (!peleando()) return;
    capturas(t);
    agarres(t);
    if (A.prueba) falsos(t, dt);
    mandarGolpes(t);
    perdida(t);
  }
  function pasarA(f, t, remoto) {
    soltarTodos();
    if (f === 'e4') { k.t4 = t; k.fase = 'trans4'; TENT.forEach((i) => { k.muertos[i] = k.muertos[i] || t; }); son('rugido'); }
    else { if (!k.t4) k.t4 = t - TRANS.e4 - 1; TENT.forEach((i) => { k.muertos[i] = k.muertos[i] || t; }); k.t5 = t; k.fase = 'trans5'; son('deidad'); }
    k.flash = Date.now();
    if (!remoto) enviar({ t: 'k-fase', f, ft: t });
  }
  function adoptarFase(f, ft) {
    if (!(ft > 0) || k.fin) return;
    if (f === 'e4') { if (k.fase === 'previa' || k.fase === 'e3') pasarA('e4', ft, true); else if (k.t4 && ft < k.t4 && !k.t5) k.t4 = ft; }
    if (f === 'e5') { if (['previa', 'e3', 'trans4', 'e4'].includes(k.fase)) pasarA('e5', ft, true); else if (k.t5 && ft < k.t5) k.t5 = ft; }
  }
  const inicioDe = (f) => (f === 'e3' ? k.pi + PELEA : f === 'e4' ? k.t4 + TRANS.e4 : k.t5 + TRANS.e5);
  const cada = (f) => Math.max(4500, Math.round((CADA[f] * Math.pow(MIN / k.n, 0.8)) / 100) * 100);
  const apertura = (t) => { const c = (((t - inicioDe('e4')) % 9000) + 9000) % 9000; return c >= 6000 ? Math.min(1, (c - 6000) / 250) : Math.max(0, 1 - c / 250); };
  const ojoAbierto = (t) => k.fase === 'e4' && (((t - inicioDe('e4')) % 9000) + 9000) % 9000 >= 6000;
  // Cada tanto agarra a alguien: todos los celus calculan a quién, pero el agarre lo confirma el celu de quien agarró.
  function capturas(t) {
    const f = k.fase, c = cada(f), s = inicioDe(f) + (f === 'e3' ? 5000 : 3000);
    if (t < s) return;
    const j = Math.floor((t - s) / c);
    if (j <= k.cap[f]) return;
    k.cap[f] = j;
    if (t - (s + j * c) < 1500) capturar(f, j, t);
  }
  function capturar(f, j, t) {
    const h = f + ':' + j;
    const libres = gente().filter((id) => !k.agarres.has(id)).sort((a, b) => A.hash(a + h) - A.hash(b + h));
    const v = libres[0], p = v && A.escena.get(v);
    if (!p) return;
    const a = { h, f, tipo: f === 'e3' ? 'b' : f === 'e4' ? 'x' : 'd', desde: t, visto: t, lado: p.x < 50 ? -1 : 1, n: 0, ayuda: 0, grito: t };
    if (f === 'e3') {
      const ocupados = new Set([...k.agarres.values()].map((x) => x.tent)), donde = (p.x - 50) / 50;
      const vivos = TENT.filter((i) => !k.muertos[i] && !ocupados.has(i)).sort((x, y) => Math.abs(baseFrac(x) * 0.88 - donde) - Math.abs(baseFrac(y) * 0.88 - donde));
      if (!vivos.length) return;
      a.tent = vivos[0];
    }
    if (v === yo()) {
      k.yoAtr = { h, por: {}, avise: 0, dije: -1 };
      poner(v, a);
      enviar({ t: 'k-agarre', h, f, tent: a.tent, n: 0 });
      try { if (navigator.vibrate) navigator.vibrate([120, 60, 220]); } catch (e) { /* sin vibrar */ }
      contar('kraken.atrapado');
    } else if (p.falsa) { a.falso = true; poner(v, a); }
  }
  function poner(pid, a) {
    const ya = k.agarres.has(pid);
    k.agarres.set(pid, a);
    if (ya) return;
    const p = A.escena.get(pid);
    if (p) { p.el.classList.add('k-agarrada'); if (pid !== yo()) A.globito(p, a.tipo === 'b' ? '¡Ayuda!' : '¡Suéltenme!'); }
    son('agarra');
    if (pid !== yo()) pista(a.tipo === 'b' ? `¡Agarró a ${A.nombre(pid)}! Pegale a ese tentáculo` : `¡Agarró a ${A.nombre(pid)}! Tocalo para soltarlo`, 3500);
  }
  function sacar(pid, conSonido = true) {
    const a = k.agarres.get(pid);
    if (!a) return;
    k.agarres.delete(pid);
    delete k.lib[pid];
    const p = A.escena.get(pid);
    if (p) p.el.classList.remove('k-agarrada', 'k-forceja');
    if (pid === yo()) { k.yoAtr = null; enviar({ t: 'k-libre', h: a.h }); }
    if (conSonido) { son('soltarAmigo'); if (p) A.corazon(p); }
  }
  function soltarDe(i) { k.agarres.forEach((a, pid) => { if (a.tent === i) sacar(pid); }); }
  function soltarTodos(conSonido) { [...k.agarres.keys()].forEach((pid) => sacar(pid, conSonido)); }
  function agarres(t) {
    const yoId = yo();
    k.agarres.forEach((a, pid) => {
      if (!A.escena.has(pid)) { sacar(pid, false); return; }
      if (pid !== yoId && !a.falso && t - a.visto > 6500) { sacar(pid, false); return; } // dejó de avisar
      if (pid !== yoId && t - a.grito > 5200) { a.grito = t; const p = A.escena.get(pid); if (p) A.globito(p, GRITOS[Math.floor(Math.random() * GRITOS.length)]); }
    });
    const y = k.yoAtr, a = k.agarres.get(yoId);
    if (y && a) {
      const n = Math.min(LIBERAR, Math.floor(Object.values(y.por).reduce((s, v) => s + v, 0)));
      if (a.tipo !== 'b' && n >= LIBERAR) { sacar(yoId); contar('kraken.liberado'); }
      else if (t - y.avise > (n !== y.dije ? 400 : 2000)) { y.avise = t; y.dije = n; a.n = n; enviar({ t: 'k-agarre', h: a.h, f: a.f, tent: a.tent, n }); }
    }
    k.agarres.forEach((x, pid) => { if (x.falso && x.tipo !== 'b' && x.ayuda + liberado(pid, x) >= LIBERAR) sacar(pid); });
    Object.entries(k.lib).forEach(([pid, l]) => { if (l.n !== l.mande && t - (l.mandeT || 0) >= 300) { l.mande = l.n; l.mandeT = t; enviar({ t: 'k-libera', a: pid, h: l.h, n: l.n }); } });
  }
  const liberado = (pid, a) => { const l = k.lib[pid]; return l && l.h === a.h ? l.n : 0; };
  // En el modo demo, las personitas de prueba pelean: cada una a su ritmo, a veces se distraen y la mitad ayuda a soltar.
  function falsos(t, dt) {
    const yoId = yo(), presos = [...k.agarres.entries()].filter(([, a]) => a.tipo !== 'b');
    const conAlguien = [...k.agarres.values()].map((a) => a.tent).filter((i) => i != null && !k.muertos[i]);
    const vivos = TENT.filter((i) => !k.muertos[i]);
    A.escena.forEach((p, id) => {
      if (!p.falsa || k.agarres.has(id)) return;
      const v6 = Math.floor(t / 6000);
      if (A.hash(id + v6) % 6 === 0) return; // se distrajo
      const ritmo = 3 + ((A.hash(id) % 100) / 100) * 2; // como la gente: de 3 a 5 toques por segundo
      const v5 = Math.floor(t / 5000);
      if (presos.length && A.hash(id + v5) % 3) { // dos de cada tres van a soltar a alguien
        const [pid, a] = presos[A.hash(id + 'x' + v5) % presos.length], n = (ritmo * dt) / 1000;
        if (pid === yoId) { if (k.yoAtr) k.yoAtr.por[id] = (k.yoAtr.por[id] || 0) + n; } else a.ayuda += n;
        return;
      }
      let c = 'dios', x = 1;
      if (k.fase === 'e3') {
        const lista = conAlguien.length ? conAlguien : vivos;
        if (!lista.length) return;
        const flojo = lista.reduce((m, i) => (vida('t' + i) < vida('t' + m) ? i : m), lista[0]);
        c = 't' + (A.hash(id + v6 * 7) % 5 ? flojo : lista[A.hash(id + v6) % lista.length]); // casi siempre al más golpeado
      }
      else if (k.fase === 'e4') { c = 'ojo'; x = ojoAbierto(t) ? 2 : 1; }
      const o = k.otros[id] || (k.otros[id] = cero());
      o[c] += (ritmo * dt * x) / 1000;
      chispaDe(id, t);
    });
  }
  function chispaDe(pid, t) {
    const p = A.escena.get(pid);
    if (!p || !p.el.isConnected || t - (p.chispaK || 0) < 480) return;
    p.chispaK = t;
    const r = p.el.getBoundingClientRect();
    A.chispas(r.left + r.width / 2, r.top - 4, 3, VIOLETA);
  }
  function mandarGolpes(t) {
    const s = JSON.stringify(k.mios);
    if (s === k.mandado || t - k.mandadoT < 300) return;
    k.mandado = s; k.mandadoT = t;
    enviar({ t: 'k-golpes', d: k.mios });
  }
  function perdida(t) {
    const todos = gente();
    if (todos.length >= 2 && todos.every((id) => k.agarres.has(id))) {
      if (!k.todosDesde) { k.todosDesde = t; pista('¡Los agarró a todos!', 3000); } else if (t - k.todosDesde > 3000) terminar(false, t);
    } else k.todosDesde = 0;
  }
  function terminar(gano, t, remoto) {
    if (k.fin) return;
    soltarTodos(false);
    k.fase = gano ? 'gano' : 'perdio'; k.fin = t; k.gano = gano; k.flash = t;
    son('musica', null); k.musica = null;
    son(gano ? 'victoria' : 'derrota');
    if (!remoto) enviar({ t: 'k-fin', g: gano ? 1 : 0 });
    contar(gano ? 'kraken.ganado' : 'kraken.perdido');
    if (k.golpes) { contar('kraken.golpes', k.golpes); k.golpes = 0; }
    document.querySelectorAll('.k-barra, .k-atrapado').forEach((n) => n.remove());
    luego(2600, () => final(gano));
  }
  function final(gano) {
    const cp = capa();
    if (!cp) return;
    const el = document.createElement('div');
    el.className = 'k-final ' + (gano ? 'gano' : 'perdio');
    el.innerHTML = gano ? '<b>Las vacaciones están a salvo.</b><span>Mañana, la costa.</span><em>Volvieron las mascotas ♥</em>' : '<b>El kraken se llevó las vacaciones…</b><span>El agua vuelve, como si nada.</span><em>Pero algo quedó mirando desde abajo.</em>';
    cp.appendChild(el);
    if (gano) A.escena.forEach((p) => { A.saludar(p); A.corazon(p); });
    setTimeout(() => { el.classList.add('fuera'); setTimeout(() => el.remove(), 1300); }, 11000);
  }

  // ---------- los toques ----------
  function tocar(x, y) {
    if (!toca() || !k) return false;
    const f = k.fase, t = Date.now();
    if (f === 'espera') return false;
    if (f === 'previa' || f === 'trans4' || f === 'trans5') return true;
    if (k.fin) return t - k.fin < 8000;
    if (k.yoAtr) { const p = A.escena.get(yo()); if (p) { p.el.classList.remove('k-forceja'); void p.el.offsetWidth; p.el.classList.add('k-forceja'); } return true; }
    const pid = agarradoEn(x, y);
    if (pid) {
      const a = k.agarres.get(pid);
      if (a.tipo === 'b') pegar('t' + a.tent, 1, x, y, t);
      else {
        let l = k.lib[pid];
        if (!l || l.h !== a.h) l = k.lib[pid] = { h: a.h, n: 0 };
        if (l.n < LIBERAR) l.n++;
        son('golpeTentaculo');
        A.chispas(x, y, 6, AMARILLO);
      }
      return true;
    }
    if (f === 'e3') {
      const i = tentEn(x, y);
      if (i != null) { pegar('t' + i, 1, x, y, t); return true; }
      if (enCabeza(x, y)) { son('ojoCerrado'); A.chispas(x, y, 4, GRIS); return true; } // a la cabeza todavía no le hace nada
      return false;
    }
    if (enCabeza(x, y)) { if (f === 'e4') pegar('ojo', ojoAbierto(t) ? 2 : 1, x, y, t); else pegar('dios', 1, x, y, t); return true; }
    return false;
  }
  function pegar(c, d, x, y, t) {
    k.mios[c] += d; k.sacude = t; k.golpes++;
    if (c === 'ojo') son(d > 1 ? 'ojoAbierto' : 'ojoCerrado'); else son('golpeTentaculo');
    A.chispas(x, y, d > 1 ? 14 : 7, d > 1 ? AMARILLO : VIOLETA);
  }
  function agarradoEn(x, y) {
    for (const [pid] of k.agarres) {
      if (pid === yo()) continue;
      const p = A.escena.get(pid);
      if (!p) continue;
      const r = p.el.getBoundingClientRect();
      if (x > r.left - 18 && x < r.right + 18 && y > r.top - 24 && y < r.bottom + 14) return pid;
    }
    return null;
  }
  function tentEn(x, y) {
    const g = k.geo;
    if (!g) return null;
    const px = x - g.sx, py = y - g.sy;
    let mejor = null, md = Infinity;
    k.espinas.forEach((pts, i) => {
      if (!pts || k.muertos[i]) return;
      for (let j = 0; j < pts.length; j++) { const q = pts[j], d = Math.hypot(q.x - px, q.y - py) - q.w / 2; if (d < md) { md = d; mejor = i; } }
    });
    return md < 20 ? mejor : null;
  }
  function enCabeza(x, y) {
    const c = k.cabeza, g = k.geo;
    if (!c || !g) return false;
    const px = x - g.sx, py = y - g.sy;
    return px > c.x0 - 16 && px < c.x1 + 16 && py > c.y0 - 16 && py < c.y1 + 16;
  }

  // ---------- lo que llega de los demás ----------
  function recibir(m) {
    if (!toca() || !k || !m) return;
    const t = Date.now();
    if (m.t === 'k-pi') {
      if (!(m.pi > 0)) return;
      if (!k.pi) empezar(m.pi, m.n);
      else if (k.fase === 'previa' && m.pi < k.pi) { k.pi = m.pi; k.n = Math.max(MIN, m.n || MIN); } // vale el que arrancó primero
      return;
    }
    if (!k.pi || m.pi == null || Math.abs(m.pi - k.pi) > 30000) return;
    if (m.t === 'k-golpes') {
      const o = k.otros[m.de] || (k.otros[m.de] = cero());
      CLAVES.forEach((c) => { o[c] = Math.max(o[c], +(m.d && m.d[c]) || 0); });
      chispaDe(m.de, t);
      return;
    }
    if (m.t === 'k-fase') { adoptarFase(m.f, m.ft); return; }
    if (m.t === 'k-agarre') {
      const p = A.escena.get(m.de);
      if (!enPelea() || !p) return;
      const ya = k.agarres.get(m.de);
      if (ya && ya.h === m.h) { ya.visto = t; ya.n = +m.n || 0; }
      else if (!ya) poner(m.de, { h: m.h, f: m.f, tipo: m.f === 'e3' ? 'b' : m.f === 'e4' ? 'x' : 'd', tent: m.tent, desde: t, visto: t, lado: p.x < 50 ? -1 : 1, n: +m.n || 0, ayuda: 0, grito: t });
      return;
    }
    if (m.t === 'k-libre') { const a = k.agarres.get(m.de); if (a && (!m.h || a.h === m.h)) sacar(m.de); return; }
    if (m.t === 'k-libera') {
      const y = k.yoAtr, a = k.agarres.get(yo());
      if (y && a && m.a === yo() && m.h === a.h) y.por[m.de] = Math.max(y.por[m.de] || 0, Math.min(LIBERAR, +m.n || 0));
      return;
    }
    if (m.t === 'k-fin') { if (!k.fin && enPelea()) terminar(!!m.g, t, true); }
  }
  // Llegó alguien al mar con la pelea empezada: le cuento cuándo arrancó, en qué etapa va y cuánto le pegué.
  function hola() {
    if (!toca() || !k || !k.pi || k.fin) return;
    enviar({ t: 'k-pi', pi: k.pi, n: k.n });
    if (k.t4) enviar({ t: 'k-fase', f: 'e4', ft: k.t4 });
    if (k.t5) enviar({ t: 'k-fase', f: 'e5', ft: k.t5 });
    k.mandado = '';
    if (k.yoAtr) k.yoAtr.avise = 0;
  }

  // ---------- lo que se ve en la capa ----------
  function pintarDom(t) {
    const cp = capa();
    if (!cp) return;
    let c = cp.querySelector('.k-cartel');
    if (k.fase === 'espera') {
      if (!c) { c = document.createElement('div'); c.className = 'k-cartel'; cp.appendChild(c); }
      const txt = `${Math.min(MIN, k.contados.length)}/${MIN} para el evento`;
      if (c.textContent !== txt) c.textContent = txt;
    } else if (c && !c.classList.contains('fuera')) { c.classList.add('fuera'); setTimeout(() => c.remove(), 900); }
    let b = cp.querySelector('.k-barra');
    if (enPelea() && !k.fin) {
      if (!b) {
        b = document.createElement('div');
        b.className = 'barra-boss k-barra';
        b.innerHTML = '<div class="bb-fila"><b>El Kraken <span class="bb-nivel"></span></b><span class="bb-tiempo"></span></div><div class="bb-vida"><i class="bb-golpe"></i><i class="bb-lleno"></i><span class="bb-num"></span></div><div class="bb-msg" aria-live="polite"></div>';
        cp.appendChild(b);
      }
      let v, max, sub, der, ayuda;
      if (k.fase === 'e3') { v = TENT.reduce((s, i) => s + vida('t' + i), 0); max = maxi('t0') * 8; sub = '· tentáculos'; der = `${TENT.filter((i) => !k.muertos[i]).length}/8`; ayuda = 'Pegale a los tentáculos'; }
      else if (k.fase === 'trans4' || k.fase === 'e4') { v = vida('ojo'); max = maxi('ojo'); sub = '· furioso'; der = ojoAbierto(t) ? '👁 ×2' : '—'; ayuda = 'Pegale al ojo (abierto pega doble)'; }
      else { v = vida('dios'); max = maxi('dios'); sub = '· deidad'; der = '✶'; ayuda = 'Pegale a la deidad'; }
      const ancho = Math.min(100, (100 * v) / max).toFixed(1) + '%';
      b.querySelector('.bb-nivel').textContent = sub;
      b.querySelector('.bb-tiempo').textContent = der;
      b.querySelector('.bb-lleno').style.width = ancho;
      b.querySelector('.bb-golpe').style.width = ancho;
      b.querySelector('.bb-num').textContent = `${Math.ceil(v)} / ${max}`;
      const msg = b.querySelector('.bb-msg'), fuerte = !!(k.msg && t < k.msg.hasta), txt = fuerte ? k.msg.txt : ayuda;
      if (msg.textContent !== txt) msg.textContent = txt;
      msg.classList.toggle('fuerte', fuerte);
    } else if (b) b.remove();
    let m = cp.querySelector('.k-atrapado');
    const a = k.yoAtr && k.agarres.get(yo());
    if (a && !k.fin) {
      if (!m) { m = document.createElement('div'); m.className = 'mareo-yo k-atrapado'; cp.appendChild(m); }
      const n = Math.min(LIBERAR, Math.floor(Object.values(k.yoAtr.por).reduce((s, x) => s + x, 0)));
      const clave = a.tipo + ':' + n;
      if (m.dataset.c !== clave) {
        m.dataset.c = clave;
        m.innerHTML = a.tipo === 'b' ? '<b>😵</b>¡Te agarró un tentáculo!<span>Que los demás le peguen a ese tentáculo</span>'
          : `<b>😵</b>¡Te agarró!<span class="lib-yo"><i style="width:${n}%"></i></span><span>Tus amigos te sueltan tocándote</span>`;
      }
    } else if (m) m.remove();
  }

  // ---------- el dibujo ----------
  function medir() {
    const s = cielo(), mar = s && s.querySelector('.sea');
    if (!s || !mar) return;
    k.geoT = Date.now();
    const sr = s.getBoundingClientRect(), mr = mar.getBoundingClientRect();
    const W = sr.width, H = sr.height, dpr = Math.min(2, window.devicePixelRatio || 1), base = Math.min(W, H * 0.62);
    const top = mr.top - sr.top, alto = mr.height;
    k.geo = { sx: sr.left, sy: sr.top, W, H, dpr, marTop: top, marAlto: alto, hx: W / 2, hy: top + alto * 0.55, hrx: Math.min(W * 0.44, base * 0.62), hry: Math.max(9, alto * 0.3),
      base, cabH: Math.min(H * 0.3, base * 0.72), tentL: H * 0.3, tentW: Math.max(15, base * 0.072) };
    [k.atras, k.frente].forEach((c) => { const w = Math.round(W * dpr), h = Math.round(H * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } });
  }
  function dibujar() {
    if (!k) return;
    k.raf = requestAnimationFrame(dibujar);
    const g = k.geo;
    if (!g) return;
    const t = Date.now(), a = k.atras.getContext('2d'), f = k.frente.getContext('2d');
    [a, f].forEach((c) => { c.setTransform(g.dpr, 0, 0, g.dpr, 0, 0); c.clearRect(0, 0, g.W, g.H); });
    if (k.fin && t - k.fin > 12000) return;
    oscuro(a, g, t);
    fondo(a, g, t);
    const pz = pose(g, t);
    k.espinas = [];
    k.brazos = new Set();
    if (pz && k.t5) k.agarres.forEach((x, pid) => { const p = A.escena.get(pid); if (x.tipo === 'd' && p) { const r = p.el.getBoundingClientRect(); k.brazos.add(brazoDe(r.left + r.width / 2 - g.sx, pz)); } });
    if (pz) { tentaculos(a, g, t, pz); cabeza(a, g, t, pz); } else k.cabeza = null;
    caidos(a, g, t);
    agarrando(a, f, g, t, pz);
    barritas(f, g, t);
    if (t - k.flash < 380) { f.fillStyle = `rgba(255, 250, 255, ${(0.75 * (1 - (t - k.flash) / 380)).toFixed(3)})`; f.fillRect(0, 0, g.W, g.H); }
  }
  // El cielo se oscurece a medida que llegan; con la deidad, se hace de noche común.
  function oscuro(c, g, t) {
    let al = k.fase === 'espera' ? 0.06 * k.contados.length : 0.4 + 0.24 * suave((t - k.pi) / 3000);
    if (k.fin) al *= 1 - suave((t - k.fin - 2500) / 4500);
    if (al <= 0.01) return;
    const n = k.t5 ? suave((t - k.t5) / 4000) : 0, mezcla = (r1, r2) => Math.round(r1 * (1 - n) + r2 * n);
    const gr = c.createLinearGradient(0, 0, 0, g.H);
    gr.addColorStop(0, `rgba(${mezcla(70, 6)}, ${mezcla(4, 10)}, ${mezcla(16, 40)}, ${al})`);
    gr.addColorStop(0.55, `rgba(${mezcla(14, 4)}, 4, ${mezcla(20, 28)}, ${al * 0.92})`);
    gr.addColorStop(1, `rgba(0, 0, 0, ${al * 0.7})`);
    c.fillStyle = gr;
    c.fillRect(0, 0, g.W, g.H);
  }
  // Se va el agua: queda el fondo mojado y un agujero negro que gira en el medio. Con la deidad, vuelve el agua.
  function fondo(c, g, t) {
    if (!k.aguaT) return;
    let w = suave((t - k.aguaT) / 2600);
    if (k.t5) w *= 1 - suave((t - k.t5 - 1500) / 3500);
    else if (k.fin) w *= 1 - suave((t - k.fin - 3000) / 4000);
    if (w <= 0.01) return;
    const y0 = g.marTop - 4, y1 = g.marTop + g.marAlto + 12;
    const gr = c.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, 'rgba(24, 16, 30, 0)');
    gr.addColorStop(0.12, `rgba(26, 18, 32, ${0.96 * w})`);
    gr.addColorStop(0.78, `rgba(52, 40, 46, ${0.92 * w})`);
    gr.addColorStop(1, 'rgba(52, 40, 46, 0)');
    c.fillStyle = gr;
    c.fillRect(0, y0, g.W, y1 - y0);
    const rx = g.hrx * w, ry = g.hry * w;
    c.save();
    c.translate(g.hx, g.hy); c.scale(1, ry / rx);
    const rg = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    rg.addColorStop(0, 'rgba(0, 0, 0, 1)'); rg.addColorStop(0.72, 'rgba(6, 2, 12, .98)'); rg.addColorStop(1, 'rgba(30, 14, 44, 0)');
    c.fillStyle = rg;
    c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2.2; c.lineCap = 'round';
    for (let s = 0; s < 5; s++) {
      const r = rx * (0.22 + s * 0.15), a0 = (t / 1000) * (1.3 - s * 0.16) + s * 1.7;
      c.strokeStyle = `rgba(104, 86, 128, ${0.3 - s * 0.04})`;
      c.beginPath(); c.arc(0, 0, r, a0, a0 + 1.7); c.stroke();
    }
    c.restore();
  }
  // Dónde está la cabeza, qué tan grande y cómo tiene el ojo, según la etapa.
  function pose(g, t) {
    if (!k.pi) return null;
    const e = t - k.pi;
    let esc = 1, by = g.hy + 2, ojo = suave((e - 20500) / 1200), tipo = 'gato', al = 1, temb = 0, colgar = 0, sube = suave((e - 15200) / 5000), clip = true;
    if (!k.t4 && e > 22000 && t % 5200 < 160) ojo *= 0.1; // parpadea
    if (k.t4) { esc = 1 + 0.35 * suave((t - k.t4) / 1800); tipo = 'rojo'; temb = t - k.t4 < 3200 ? 5 : 1.4; ojo = k.fase === 'trans4' ? 1 : apertura(t); sube = 1; }
    if (k.t5) {
      const s5 = suave((t - k.t5 - 800) / 5000);
      esc = 1.35 + 0.15 * s5; tipo = s5 > 0.3 ? 'blanco' : 'rojo'; ojo = 1; temb = 0;
      by = g.hy + 2 + (g.H * 0.47 - g.hy - 2) * s5 + Math.sin(t / 1400) * 5 * s5;
      colgar = suave((t - k.t5 - 1800) / 3200); clip = s5 < 0.98;
    }
    if (k.fin) {
      const sf = suave((t - k.fin) / 3200);
      if (k.gano) { al = 1 - sf; esc *= 1 + 0.18 * sf; }
      else { const h = g.cabH * esc; by += (g.hy + h + 20 - by) * suave((t - k.fin - 1200) / 4200); clip = true; temb = 0; }
      if (al <= 0.01) return null;
    }
    if (t - k.sacude < 120) temb += 2;
    const h = g.cabH * esc;
    return { x: g.hx + (Math.random() - 0.5) * 2 * temb, by, h, w: h * 0.52, sube, ojo, tipo, al, colgar, clip, y2: (Math.random() - 0.5) * temb };
  }
  function espina(i, t, x, y, a, L, w0, amp = 1) {
    const F = FORMA[i], N = 22, seg = L / N, tt = t / 1000, pts = [{ x, y, w: w0 }];
    for (let j = 1; j <= N; j++) {
      const u = j / N;
      a += amp * (F.amp * 0.17 * Math.sin(tt * F.vel + F.fase - u * 3.4) + F.curl * u * u * 0.12 * (1 + 0.6 * Math.sin(tt * 0.5 + F.fase)));
      x += Math.sin(a) * seg; y -= Math.cos(a) * seg;
      pts.push({ x, y, w: w0 * (1 - u * 0.68) });
    }
    return pts;
  }
  // El trazo no es limpio: cada punto se corre un poquito, y el borde "hierve" como un dibujo hecho a mano.
  const ruido = (j, sd) => { const f = Math.sin(j * 127.1 + sd * 311.7) * 43758.5453; return (f - Math.floor(f)) * 2 - 1; };
  const cuadro = (t) => Math.floor(t / 110) % 5;
  function trazo(c, poly, amp, sd) {
    c.beginPath();
    const n = poly.length;
    for (let j = 0; j < n; j++) {
      const [x, y] = poly[j], [x2, y2] = poly[(j + 1) % n], a = j * 2;
      if (j === 0) c.moveTo(x + ruido(a, sd) * amp, y + ruido(a + 500, sd) * amp); else c.lineTo(x + ruido(a, sd) * amp, y + ruido(a + 500, sd) * amp);
      c.lineTo((x + x2) / 2 + ruido(a + 1, sd) * amp, (y + y2) / 2 + ruido(a + 501, sd) * amp);
    }
    c.closePath();
  }
  // Una textura de crayón (puntitos claros y oscuros, y algunas rayitas) para que no se vea tan vectorial.
  const granos = new WeakMap();
  function grano(c) {
    if (granos.has(c)) return granos.get(c);
    const o = document.createElement('canvas'), x = o.getContext('2d');
    o.width = o.height = 96;
    for (let j = 0; j < 1100; j++) {
      x.fillStyle = Math.random() < 0.55 ? `rgba(150, 132, 172, ${(0.04 + Math.random() * 0.13).toFixed(3)})` : `rgba(0, 0, 0, ${(0.12 + Math.random() * 0.25).toFixed(3)})`;
      x.fillRect(Math.random() * 96, Math.random() * 96, 0.5 + Math.random() * 1.3, 0.5 + Math.random() * 1.3);
    }
    x.strokeStyle = 'rgba(140, 122, 160, .07)'; x.lineWidth = 0.8;
    for (let j = 0; j < 46; j++) { const a = Math.random() * 96, b = Math.random() * 96; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 4 + Math.random() * 6, b - 2 - Math.random() * 4); x.stroke(); }
    const pat = c.createPattern(o, 'repeat');
    granos.set(c, pat);
    return pat;
  }
  // Relleno + textura + un borde fino doble y tembloroso.
  function pintar(c, poly, t, relleno) {
    const sd = cuadro(t);
    trazo(c, poly, 0.5, sd);
    c.fillStyle = relleno || NEGRO; c.fill();
    c.fillStyle = grano(c); c.fill();
    c.lineJoin = 'round'; c.lineCap = 'round';
    trazo(c, poly, 0.9, sd + 7); c.lineWidth = 1.1; c.strokeStyle = BORDE; c.stroke();
    trazo(c, poly, 1.5, sd + 13); c.lineWidth = 0.7; c.strokeStyle = BORDE2; c.stroke();
  }
  // Una cinta que se afina: el cuerpo de un tentáculo (negro, borde apagado, puntitos amarillos o blancos).
  function cinta(c, pts, cosmico, al = 1, t = Date.now(), punta = true) {
    if (pts.length < 2) return;
    const L = [], R = [];
    for (let j = 0; j < pts.length; j++) {
      const p0 = pts[Math.max(0, j - 1)], p1 = pts[Math.min(pts.length - 1, j + 1)];
      let nx = -(p1.y - p0.y), ny = p1.x - p0.x;
      const d = Math.hypot(nx, ny) || 1;
      nx /= d; ny /= d;
      const q = pts[j], hw = q.w / 2;
      L.push([q.x + nx * hw, q.y + ny * hw]); R.push([q.x - nx * hw, q.y - ny * hw]);
    }
    const poly = L.slice();
    if (punta) { // la punta, redondeada
      const q = pts[pts.length - 1], p = pts[pts.length - 2];
      let dx = q.x - p.x, dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      const nx = -dy, ny = dx, hw = q.w / 2;
      for (let m = 1; m < 6; m++) { const f = (m / 6) * Math.PI; poly.push([q.x + (nx * Math.cos(f) + dx * Math.sin(f)) * hw, q.y + (ny * Math.cos(f) + dy * Math.sin(f)) * hw]); }
    }
    for (let j = R.length - 1; j >= 0; j--) poly.push(R[j]);
    c.save();
    c.globalAlpha = al;
    pintar(c, poly, t);
    c.beginPath();
    for (let j = 1; j < L.length - 2; j++) { const x = L[j][0] + (pts[j].x - L[j][0]) * 0.3, y = L[j][1] + (pts[j].y - L[j][1]) * 0.3; if (j === 1) c.moveTo(x, y); else c.lineTo(x, y); }
    c.lineWidth = 1; c.strokeStyle = BRILLO; c.stroke();
    c.fillStyle = cosmico ? PUNTO_C : PUNTO;
    for (let j = 2; j < pts.length - 2; j += 3) {
      const q = pts[j], r = Math.max(0.9, q.w * 0.09);
      c.beginPath(); c.arc(q.x + (L[j][0] - q.x) * 0.42, q.y + (L[j][1] - q.y) * 0.42, r, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  function curva(p0, p1, p2, p3, n, out) {
    for (let j = 1; j <= n; j++) {
      const u = j / n, v = 1 - u;
      out.push([v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]]);
    }
  }
  const brazoDe = (px, pz) => clamp(Math.round(3.5 + ((px - pz.x) / (pz.w * 0.42)) * 3.5), 0, 7);
  function tentaculos(c, g, t, pz) {
    const e = t - k.pi, fuera = k.fin && !k.gano ? 1 - suave((t - k.fin - 900) / 3200) : 1; // al perder, se hunden
    if (fuera <= 0.01) return;
    if (k.t5) {
      // la deidad: los tentáculos le vuelven al cuerpo y cuelgan
      if (pz.colgar <= 0.01) return;
      TENT.forEach((i) => {
        if (k.brazos.has(i)) return;
        const bx = pz.x + ((i - 3.5) / 3.5) * pz.w * 0.42, by = pz.by + pz.h * 0.04;
        cinta(c, espina(i, t, bx, by, Math.PI + ((i - 3.5) / 3.5) * 0.75, g.tentL * 0.95 * FORMA[i].largo * pz.colgar * fuera, g.tentW * 0.9), true, pz.al, t);
      });
      return;
    }
    if (k.t4) return;
    const ocupados = new Set([...k.agarres.values()].map((a) => a.tent));
    TENT.forEach((i) => {
      if (k.muertos[i] || ocupados.has(i)) return;
      const sale = suave((e - (4000 + ORDEN.indexOf(i) * 1400)) / 1800);
      if (sale <= 0) return;
      const pts = espina(i, t, g.hx + baseFrac(i) * g.hrx, g.hy + 2, ((i - 3.5) / 3.5) * 0.5, g.tentL * FORMA[i].largo * sale * fuera, g.tentW);
      k.espinas[i] = pts;
      cinta(c, pts, false, 1, t);
    });
  }
  function cabeza(c, g, t, pz) {
    const { x, h, w } = pz, by = pz.by + pz.y2 + (1 - pz.sube) * (h + 12), top = by - h;
    if (pz.sube <= 0) { k.cabeza = null; return; }
    c.save();
    c.globalAlpha = pz.al;
    if (pz.clip) { c.beginPath(); c.rect(0, 0, g.W, g.hy + 3); c.clip(); }
    const cosmico = pz.tipo === 'blanco';
    if (cosmico) { // un halo detrás, como una luna que no es luna
      const r = h * 0.75, hg = c.createRadialGradient(x, by - h * 0.33, 0, x, by - h * 0.33, r);
      hg.addColorStop(0, `rgba(255, 255, 255, ${0.3 + 0.08 * Math.sin(t / 500)})`); hg.addColorStop(0.5, 'rgba(190, 160, 255, .14)'); hg.addColorStop(1, 'rgba(120, 80, 200, 0)');
      c.fillStyle = hg; c.fillRect(x - r, by - h * 0.33 - r, r * 2, r * 2);
    }
    // seis minitentáculos a los costados, donde antes estaban las aletas
    [-1, 1].forEach((sd) => [[0.4, 0.3, 1.3], [0.53, 0.26, 1.0], [0.66, 0.2, 0.72]].forEach(([v, l, a], j) => {
      const i = sd < 0 ? j : 7 - j;
      cinta(c, espina(i, t * 1.35, x + sd * w * 0.4, by - h * v, sd * a, h * l, w * 0.13, 1.3), cosmico, pz.al, t);
    }));
    // el cuerpo: una bala de punta redonda
    const poly = [[x - w / 2, by]];
    curva([x - w / 2, by], [x - w * 0.6, by - h * 0.56], [x - w * 0.34, top], [x, top], 14, poly);
    curva([x, top], [x + w * 0.34, top], [x + w * 0.6, by - h * 0.56], [x + w / 2, by], 14, poly);
    curva([x + w / 2, by], [x + w * 0.2, by + h * 0.1], [x - w * 0.2, by + h * 0.1], [x - w / 2, by], 8, poly);
    poly.pop();
    const cg = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    cg.addColorStop(0, '#1c1526'); cg.addColorStop(0.3, '#09070d'); cg.addColorStop(0.7, '#09070d'); cg.addColorStop(1, '#1c1526');
    c.globalAlpha = pz.al;
    pintar(c, poly, t, cg);
    c.save();
    trazo(c, poly, 0.5, cuadro(t));
    c.clip();
    c.fillStyle = cosmico ? 'rgba(255, 255, 255, .85)' : 'rgba(196, 168, 74, .5)';
    const ks = w / 120;
    MANCHAS.forEach(([u, v, r], j) => {
      const tw = cosmico ? 0.6 + 0.4 * Math.sin(t / 300 + j) : 1;
      c.globalAlpha = pz.al * tw;
      c.beginPath(); c.arc(x + (u - 0.5) * w, by - v * h, r * ks, 0, Math.PI * 2); c.fill();
    });
    c.restore();
    ojo(c, x, by - h * 0.33, w * 0.27, pz.ojo, pz.tipo, t);
    c.restore();
    k.cabeza = { x0: x - w * 0.55, x1: x + w * 0.55, y0: top, y1: pz.clip ? Math.min(by, g.hy) : by };
    if (k.cabeza.y1 - k.cabeza.y0 < 20) k.cabeza = null;
  }
  // Un solo ojo: amarillo con la pupila de gato; inyectado de rojo cuando se enfurece; blanco y con destello de deidad.
  function ojo(c, ex, ey, er, ab, tipo, t) {
    if (tipo === 'blanco') {
      c.save();
      c.strokeStyle = `rgba(255, 255, 255, ${0.28 + 0.12 * Math.sin(t / 400)})`; c.lineWidth = 1.4;
      for (let j = 0; j < 20; j++) { const a = (j / 20) * Math.PI * 2 + t / 6000, r0 = er * 1.3, r1 = er * (2.1 + 0.5 * ((j * 7) % 3)); c.beginPath(); c.moveTo(ex + Math.cos(a) * r0, ey + Math.sin(a) * r0); c.lineTo(ex + Math.cos(a) * r1, ey + Math.sin(a) * r1); c.stroke(); }
      const gl = c.createRadialGradient(ex, ey, er * 0.8, ex, ey, er * 1.9);
      gl.addColorStop(0, 'rgba(255, 255, 255, .7)'); gl.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = gl; c.beginPath(); c.arc(ex, ey, er * 1.9, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    c.fillStyle = '#000';
    c.beginPath(); c.arc(ex, ey, er * 1.16, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2; c.strokeStyle = tipo === 'blanco' ? '#d8ceff' : '#3a2c4a'; c.stroke();
    if (ab < 0.05) {
      c.strokeStyle = '#7a3fb0'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(ex - er, ey); c.quadraticCurveTo(ex, ey + er * 0.28, ex + er, ey); c.stroke();
      return;
    }
    c.save();
    c.beginPath(); c.ellipse(ex, ey, er, er * ab, 0, 0, Math.PI * 2); c.clip();
    const ig = c.createRadialGradient(ex, ey, 0, ex, ey, er);
    if (tipo === 'gato') { ig.addColorStop(0, '#fff7a8'); ig.addColorStop(0.55, '#f2c21b'); ig.addColorStop(1, '#9c6400'); }
    else if (tipo === 'rojo') { ig.addColorStop(0, '#ffe7a0'); ig.addColorStop(0.5, '#f08a1c'); ig.addColorStop(1, '#8a0f14'); }
    else { ig.addColorStop(0, '#ffffff'); ig.addColorStop(0.65, '#f4f1ff'); ig.addColorStop(1, '#b9b0dc'); }
    c.fillStyle = ig;
    c.beginPath(); c.arc(ex, ey, er, 0, Math.PI * 2); c.fill();
    if (tipo === 'rojo') {
      c.strokeStyle = 'rgba(190, 0, 20, .8)'; c.lineWidth = 1.3;
      for (let j = 0; j < 11; j++) {
        const a = j * 0.57 + 0.3, r0 = er * 0.98, r1 = er * (0.5 + 0.12 * (j % 3));
        c.beginPath(); c.moveTo(ex + Math.cos(a) * r0, ey + Math.sin(a) * r0);
        c.quadraticCurveTo(ex + Math.cos(a + 0.18) * (r0 + r1) / 2, ey + Math.sin(a + 0.18) * (r0 + r1) / 2, ex + Math.cos(a) * r1, ey + Math.sin(a) * r1); c.stroke();
      }
    }
    const mira = tipo === 'gato' ? Math.sin(t / 1300) * er * 0.12 : 0, ancho = tipo === 'gato' ? 0.17 : tipo === 'rojo' ? 0.1 : 0.12;
    c.fillStyle = '#050307';
    c.beginPath(); c.ellipse(ex + mira, ey, er * ancho, er * 0.88, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255, 255, 255, .8)';
    c.beginPath(); c.arc(ex - er * 0.36, ey - er * 0.36, er * 0.12, 0, Math.PI * 2); c.fill();
    c.restore();
    c.strokeStyle = '#5a2a85'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(ex, ey, er * 1.02, er * ab * 1.02, 0, Math.PI, Math.PI * 2); c.stroke();
  }
  // Los tentáculos cortados: caen en la arena, se retuercen un rato y, cuando se enfurece, se van arrastrando.
  function caidos(c, g, t) {
    if (!k.pi || k.t5) return;
    TENT.forEach((i) => {
      const td = k.muertos[i];
      if (!td || (k.t4 && td >= k.t4)) return;
      const cae = suave((t - td) / 1100), lado = i % 2 ? 1 : -1;
      const bx0 = g.hx + baseFrac(i) * g.hrx, by0 = g.hy + 2;
      let lx = g.W * (0.08 + 0.12 * i), ly = g.H * (0.86 + (i % 3) * 0.035), al = 1;
      if (k.t4) { const s = suave((t - k.t4 - 1200) / 3800); lx += (lx < g.W / 2 ? -1 : 1) * g.W * 0.75 * s; al = 1 - s; }
      if (k.fin) al *= 1 - suave((t - k.fin - 900) / 3200);
      if (al <= 0.01) return;
      const x = bx0 + (lx - bx0) * cae, y = by0 + (ly - by0) * cae - Math.sin(cae * Math.PI) * g.H * 0.08;
      const a = lado * (Math.PI / 2 + 0.12) * cae + ((i - 3.5) / 3.5) * 0.5 * (1 - cae);
      cinta(c, espina(i, t * (k.t4 ? 2.2 : 1), x, y, a, g.tentL * FORMA[i].largo * (1 - 0.55 * cae), g.tentW * (1 - 0.15 * cae), 1 - 0.65 * cae), false, al, t);
    });
  }
  // Cómo agarra: el tentáculo se clava en la arena al lado de la persona (o viene por abajo de la arena desde el
  // costado) y sale debajo de sus pies, enroscándose. Lo que queda atrás de la persona va en el lienzo de atrás.
  function agarrando(atras, frente, g, t, pz) {
    k.agarres.forEach((a, pid) => {
      const p = A.escena.get(pid);
      if (!p || !p.el.isConnected) return;
      const r = p.el.getBoundingClientRect(), s = A.hash(pid);
      const px = r.left + r.width / 2 - g.sx, pie = r.bottom - g.sy - 1, dt = t - a.desde, llega = a.tipo === 'x' ? 650 : 520, w0 = g.tentW;
      if (a.tipo === 'x') {
        const x0 = a.lado < 0 ? -10 : g.W + 10, u = suave(dt / llega);
        atras.save();
        atras.globalAlpha = 1 - 0.85 * suave((dt - llega) / 1600); // el rastro bajo la arena se va borrando
        atras.fillStyle = 'rgba(26, 19, 30, .45)';
        for (let m = 0; m <= 16; m++) { const f = (m / 16) * u, x = x0 + (px - x0) * f, y = pie + 4 + Math.sin(f * 9 + s) * 2; atras.beginPath(); atras.ellipse(x, y, 5.5, 1.8, 0, 0, Math.PI * 2); atras.fill(); }
        atras.restore();
      } else {
        let x0, y0;
        if (a.tipo === 'b') { x0 = g.hx + baseFrac(a.tent || 0) * g.hrx; y0 = g.hy + 2; }
        else { const i = pz ? brazoDe(px, pz) : 3; x0 = pz ? pz.x + ((i - 3.5) / 3.5) * pz.w * 0.42 : g.hx; y0 = pz ? pz.by + pz.h * 0.04 : g.H * 0.45; }
        const lado = x0 < px ? -1 : 1, ex = px + lado * Math.max(15, r.width * 1.5), ey = pie - 7;
        const c1x = x0 + (ex - x0) * 0.25, c1y = Math.min(y0, ey) - g.H * (a.tipo === 'b' ? 0.07 : 0.03), c2x = ex + (x0 - ex) * 0.1, c2y = ey - g.H * 0.12;
        const va = suave(dt / llega), wob = Math.sin(t / 320 + s) * 6, pts = [], N = 26;
        for (let j = 0; j <= N; j++) {
          const u = (j / N) * va, v = 1 - u;
          pts.push({ x: v * v * v * x0 + 3 * v * v * u * (c1x + wob) + 3 * v * u * u * (c2x - wob * 0.5) + u * u * u * ex,
            y: v * v * v * y0 + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * ey, w: w0 * (a.tipo === 'd' ? 0.9 : 1) * (1 - 0.42 * (j / N)) });
        }
        if (a.tipo === 'b') k.espinas[a.tent] = pts;
        cinta(atras, pts, a.tipo === 'd', 1, t, va < 0.97);
        if (va >= 0.97) { atras.fillStyle = 'rgba(28, 20, 32, .8)'; atras.beginPath(); atras.ellipse(ex, ey + 1, w0 * 0.55, 2.8, 0, 0, Math.PI * 2); atras.fill(); }
      }
      const sube = suave((dt - llega) / 420);
      if (sube > 0) enroscar(atras, frente, px, pie, r.width, r.height, sube, t, s, a.tipo === 'd');
    });
  }
  // Sale de la arena debajo de los pies y sube enroscándose: las vueltas de adelante tapan a la persona, las de atrás no.
  function enroscar(atras, frente, px, pie, rw, rh, sube, t, s, cosmico) {
    const N = 34, alto = rh * 0.8 * sube, anch = Math.max(6, rw * 0.78), w0 = Math.max(3.6, rw * 0.42), pts = [];
    for (let j = 0; j <= N; j++) {
      const u = j / N, ang = u * Math.PI * 3 + (s % 7) + t / 700;
      pts.push({ x: px + Math.sin(ang) * anch * (0.72 + 0.28 * u), y: pie + 1 - u * alto - Math.cos(ang) * 2.2, w: w0 * (1 - 0.45 * u), z: Math.cos(ang) });
    }
    frente.fillStyle = 'rgba(34, 25, 37, .7)';
    frente.beginPath(); frente.ellipse(px, pie + 2, anch * 1.25, 2.8, 0, 0, Math.PI * 2); frente.fill();
    let tramo = [pts[0]], adelante = pts[0].z >= 0;
    const trazar = (fin) => { if (tramo.length > 1) cinta(adelante ? frente : atras, tramo, cosmico, 1, t, fin); };
    for (let j = 1; j < pts.length; j++) {
      const f = pts[j].z >= 0;
      tramo.push(pts[j]);
      if (f !== adelante) { trazar(false); tramo = [pts[j]]; adelante = f; }
    }
    trazar(true);
  }
  // La vida de cada tentáculo y lo que falta para soltar a cada uno.
  function barritas(c, g, t) {
    const barra = (x, y, v, color) => {
      c.fillStyle = 'rgba(29, 26, 43, .88)'; redondo(c, x - 18, y - 3.5, 36, 7, 3.5); c.fill();
      c.strokeStyle = 'rgba(255, 242, 200, .9)'; c.lineWidth = 1; c.stroke();
      if (v > 0) { c.fillStyle = color; redondo(c, x - 16.5, y - 2, 33 * v, 4, 2); c.fill(); }
    };
    if (k.fase === 'e3') {
      const presos = new Map([...k.agarres.entries()].filter(([, a]) => a.tent != null).map(([pid, a]) => [a.tent, pid]));
      TENT.forEach((i) => {
        if (k.muertos[i]) return;
        const v = Math.min(1, vida('t' + i) / maxi('t' + i));
        let x, y;
        if (presos.has(i)) { const p = A.escena.get(presos.get(i)); if (!p) return; const r = p.el.getBoundingClientRect(); x = r.left + r.width / 2 - g.sx; y = r.top - 30 - g.sy; }
        else { const pts = k.espinas[i]; if (!pts) return; const q = pts[9]; x = q.x; y = q.y; }
        barra(x, y, v, v > 0.35 ? '#c39af0' : '#ff8da1');
      });
    }
    if (k.fase === 'e4' || k.fase === 'e5') {
      k.agarres.forEach((a, pid) => {
        if (a.tipo === 'b' || pid === yo()) return;
        const p = A.escena.get(pid);
        if (!p) return;
        const r = p.el.getBoundingClientRect(), n = Math.max(a.n || 0, liberado(pid, a) + (a.falso ? a.ayuda : 0));
        barra(r.left + r.width / 2 - g.sx, r.top - 30 - g.sy, Math.min(1, n / LIBERAR), '#ffc857');
      });
    }
  }
  function redondo(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, Math.max(0, w), h, Math.min(r, w / 2)); else c.rect(x, y, Math.max(0, w), h);
  }

  return {
    iniciar, toca, revisar, tocar, recibir, hola, salir,
    activo: () => !!k && !!k.pi && !k.fin, // ya llegaron los 8 (para que nada más aparezca en el mar)
    _prueba: { estado: () => k, pegar: (c, n) => { if (k) k.mios[c] += n; } },
  };
})();
