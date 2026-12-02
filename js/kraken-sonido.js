/* Los sonidos del kraken (los que eligió Jero del muestrario, 1/12). Todo sintetizado, con el mismo contexto de audio que la
   app. Los efectos suenan siempre; la música (latido y las tres de la pelea) solo si la música de la app está prendida. */
window.KSON = (function () {
  'use strict';
  let ctx = null, master = null, verb = null, ruido = null;
  const loops = new Map();
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const azar = (a, b) => a + Math.random() * (b - a);
  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  const conMusica = () => { try { return localStorage.getItem('colonia.musica') !== '0'; } catch (e) { return true; } };

  function ac() {
    const c = window.SONIDO && SONIDO.audio ? SONIDO.audio() : null;
    if (!c) return null;
    if (c !== ctx) {
      ctx = c; ruido = null;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
      master = ctx.createGain(); master.gain.value = 0.7; master.connect(comp); comp.connect(ctx.destination);
      verb = ctx.createConvolver(); verb.buffer = respuesta(3.2, 2.4);
      const vr = ctx.createGain(); vr.gain.value = 0.5; verb.connect(vr); vr.connect(master);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (window.SONIDO && SONIDO.siesta) SONIDO.siesta();
    return ctx;
  }
  const T = () => ctx.currentTime + 0.03;
  // corre un sonido (si hay audio); los errores de audio nunca rompen el juego
  const run = (fn) => (...a) => { try { if (ac()) return fn(T(), ...a); } catch (e) { /* sin sonido */ } return null; };
  function respuesta(seg, caida) {
    const n = Math.floor(ctx.sampleRate * seg), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, caida); }
    return b;
  }
  function bufRuido() {
    if (ruido) return ruido;
    const n = ctx.sampleRate * 2; ruido = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return ruido;
  }
  const gan = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filt = (tipo, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b; };
  const curvas = {};
  function dist(k) {
    const w = ctx.createWaveShaper();
    if (!curvas[k]) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } curvas[k] = c; }
    w.curve = curvas[k]; w.oversample = '2x'; return w;
  }
  function cadena(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[0]; }
  function bus(humedo = 0.2, pan = 0, destino) {
    const g = gan(1); let o = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; }
    o.connect(destino || master);
    if (humedo > 0) { const s = gan(humedo); o.connect(s); s.connect(verb); }
    return g;
  }
  function env(p, t, a, h, r, pico) {
    pico = Math.max(pico, 0.0002);
    p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(pico, t + a);
    if (h > 0) p.setValueAtTime(pico, t + a + h);
    p.exponentialRampToValueAtTime(0.0001, t + a + h + r);
  }
  function osc(tipo, f, t, dur, destino, det = 0) {
    const o = ctx.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); o.detune.value = det;
    o.connect(destino); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  function ruidoEn(t, dur, destino, vel = 1) {
    const s = ctx.createBufferSource(); s.buffer = bufRuido(); s.loop = true; s.playbackRate.value = vel;
    s.connect(destino); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s;
  }
  function bombo(t, destino, f0 = 90, f1 = 42, r = 0.35, v = 0.9) {
    const g = gan(0); g.connect(destino); env(g.gain, t, 0.004, 0, r, v);
    const o = osc('sine', f0, t, r + 0.05, g); o.frequency.exponentialRampToValueAtTime(f1, t + r * 0.8);
    const c = gan(0); cadena(c, filt('lowpass', 2200), destino); env(c.gain, t, 0.001, 0, 0.03, v * 0.35); ruidoEn(t, 0.05, c);
  }
  function campana(t, m, v, destino, caida = 2.5) {
    const f = mtof(m);
    [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12]].forEach(([r, a], i) => {
      const g = gan(0); g.connect(destino); env(g.gain, t, 0.003, 0, caida / (i + 1), v * a); osc('sine', f * r, t, caida / (i + 1) + 0.1, g);
    });
  }
  function platillo(t, destino, r = 2.2, v = 0.35) { const g = gan(0); cadena(g, filt('highpass', 5200), destino); env(g.gain, t, 0.003, 0, r, v); ruidoEn(t, r + 0.1, g); }
  function bajoDist(t, m, dur, destino, v = 0.4, k = 9, brillo = 900) {
    const sh = dist(k), lp = filt('lowpass', brillo, 2), g = gan(0); cadena(sh, lp, g, destino);
    lp.frequency.setValueAtTime(brillo * 2.2, t); lp.frequency.exponentialRampToValueAtTime(brillo, t + 0.12);
    osc('sawtooth', mtof(m), t, dur, sh, -7); osc('sawtooth', mtof(m), t, dur, sh, 7); osc('square', mtof(m - 12), t, dur, sh);
    env(g.gain, t, 0.006, dur * 0.6, dur * 0.4 + 0.05, v);
  }
  function acorde(t, ms, dur, destino, v = 0.35, k = 6, brillo = 2600, a = 0.01) {
    const g = gan(0), lp = filt('lowpass', brillo, 0.9), sh = dist(k); cadena(sh, lp, g, destino);
    ms.forEach((m) => { osc('sawtooth', mtof(m), t, dur, sh, azar(-9, 9)); osc('sawtooth', mtof(m), t, dur, sh, azar(-9, 9)); });
    env(g.gain, t, a, dur * 0.4, dur * 0.6, v / Math.sqrt(ms.length));
  }
  const FORM = { a: [730, 1090, 2440], o: [570, 840, 2410], u: [300, 870, 2240], e: [530, 1840, 2480], i: [270, 2290, 3010] };
  function voz(t, silabas, destino, op = {}) {
    let tt = t;
    silabas.forEach((s) => {
      const F = FORM[s.v], g = gan(0), sh = dist(op.k || 5); g.connect(destino);
      F.forEach((f, i) => { const b = filt('bandpass', f * (op.escala || 1), [7, 9, 10][i]), gg = gan([1, 0.7, 0.3][i]); sh.connect(b); b.connect(gg); gg.connect(g); });
      const f0 = s.f || op.f || 55;
      [1, 1.013, 0.5].forEach((r) => { const o = osc('sawtooth', f0 * r, tt, s.d + 0.2, sh); o.frequency.linearRampToValueAtTime(f0 * r * (s.b || 0.9), tt + s.d); });
      env(g.gain, tt, 0.04, s.d * 0.7, 0.14, s.amp || 0.9);
      tt += s.d + (s.p != null ? s.p : 0.05);
    });
    return tt;
  }
  // Las sílabas salen del texto: una por grupo de vocales.
  function silabasDe(texto, grito) {
    const limpio = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const grupos = limpio.match(/[aeiou]+/g) || ['a'];
    return grupos.map((g, i) => {
      const v = g.includes('a') ? 'a' : g.includes('o') ? 'o' : g.includes('e') ? 'e' : g.includes('u') ? 'u' : 'i', ult = i === grupos.length - 1;
      return grito ? { v, d: ult ? 0.6 : 0.2, f: azar(60, 68), b: ult ? 0.7 : 0.93, p: 0.05 } : { v, d: ult ? 0.36 : 0.15, f: azar(48, 58), b: ult ? 0.8 : 0.95, p: 0.03 };
    });
  }
  function capaLoop(fin = 1) { const g = gan(0); g.connect(master); const t = T(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fin, t + 1.2); return g; }
  function apagarCapa(g, seg = 1.2) {
    const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t); g.gain.exponentialRampToValueAtTime(0.0001, t + seg);
    setTimeout(() => { try { g.disconnect(); } catch (e) { /* ya estaba */ } }, seg * 1000 + 200);
  }
  function secuencia(bpm, paso, nivel = 1) {
    const g = capaLoop(nivel), sp = 60 / bpm / 4; let prox = T() + 0.05, k = 0;
    const iv = setInterval(() => { if (!ctx || ctx.state !== 'running') return; if (window.SONIDO && SONIDO.siesta) SONIDO.siesta(); while (prox < ctx.currentTime + 0.18) { paso(k, prox, g, sp); k++; prox += sp; } if (prox < ctx.currentTime) prox = ctx.currentTime + 0.05; }, 30);
    return () => { clearInterval(iv); apagarCapa(g, 1); };
  }
  function salpicon(t, b, v = 0.7) {
    const s = gan(0); cadena(s, filt('bandpass', 1800, 0.6), b); env(s.gain, t, 0.005, 0, 0.6, v); ruidoEn(t, 0.7, s);
    const s2 = gan(0); cadena(s2, filt('lowpass', 450), b); env(s2.gain, t, 0.01, 0.05, 1, v * 0.7); ruidoEn(t, 1.2, s2);
  }
  function chapoteo(t, b, dur = 0.5, v = 0.5) {
    const g = gan(0), sh = dist(3); cadena(sh, filt('lowpass', 900, 3), g, b); env(g.gain, t, 0.02, dur * 0.6, dur * 0.4, v);
    const o = osc('sine', 180, t, dur + 0.1, sh); for (let k = 0; k < dur / 0.03; k++) o.frequency.setValueAtTime(azar(110, 330), t + k * 0.03);
  }
  function coro(t, ms, dur, destino, v = 0.4) {
    const g = gan(0); g.connect(destino); env(g.gain, t, Math.min(1.2, dur * 0.3), dur * 0.4, dur * 0.3, v / Math.sqrt(ms.length));
    const mezcla = gan(1);
    FORM.a.forEach((f, i) => { const bp = filt('bandpass', f, 5 + i * 3), gg = gan([1, 0.6, 0.25][i]); mezcla.connect(bp); bp.connect(gg); gg.connect(g); });
    ms.forEach((m) => { [-8, 8].forEach((det) => { const o = osc('sawtooth', mtof(m), t, dur + 0.1, mezcla, det + azar(-4, 4)); const vb = ctx.createOscillator(); vb.frequency.value = azar(4.8, 6); const vg = gan(mtof(m) * 0.006); vb.connect(vg); vg.connect(o.frequency); vb.start(t); vb.stop(t + dur + 0.1); }); });
  }

  // ───── efectos ─────
  const S = {};
  S.llegaUno = run((t) => { const b = bus(0.5); bombo(t, b, 110, 50, 0.4, 0.9); campana(t + 0.05, 62, 0.12, b, 2.2); campana(t + 0.05, 63, 0.08, b, 2.2); });
  S.seVaElAgua = run((t) => {
    const b = bus(0.45), g = gan(0), lp = filt('lowpass', 2500, 0.7); cadena(g, lp, b); ruidoEn(t, 7, g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.8, t + 0.6); g.gain.setValueAtTime(0.8, t + 3.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 6.5);
    lp.frequency.setValueAtTime(2500, t); lp.frequency.exponentialRampToValueAtTime(90, t + 5.5);
    const sg = gan(0); sg.connect(b); env(sg.gain, t, 1, 3, 2, 0.6); const so = osc('sine', 52, t, 6.2, sg); so.frequency.exponentialRampToValueAtTime(28, t + 6);
    const cg = gan(0), bp = filt('bandpass', 1200, 8); cadena(cg, bp, b); env(cg.gain, t + 0.5, 1, 2.5, 1, 0.5); ruidoEn(t + 0.5, 4.6, cg); bp.frequency.setValueAtTime(1300, t + 0.5); bp.frequency.exponentialRampToValueAtTime(180, t + 5);
    for (let i = 0; i < 9; i++) { const t0 = t + 4 + i * azar(0.15, 0.35), gg = gan(0); cadena(gg, filt('lowpass', 800), b); const f = azar(90, 260), o = osc('sine', f, t0, 0.18, gg); o.frequency.exponentialRampToValueAtTime(f * 0.5, t0 + 0.15); env(gg.gain, t0, 0.01, 0, 0.14, 0.3); }
  });
  S.vieronEso = run((t) => {
    const b = bus(0.6); bombo(t, b, 64, 28, 1.4, 1); acorde(t, [50, 51, 56, 62], 2.2, b, 0.75, 4, 2600, 0.005);
    const g = gan(0); cadena(g, filt('highpass', 1200), b); env(g.gain, t + 0.05, 0.08, 0.3, 1.4, 0.07);
    [1760, 1865].forEach((f) => { const o = osc('sawtooth', f, t, 2, g); o.frequency.linearRampToValueAtTime(f * 0.97, t + 1.9); });
  });
  S.saleTentaculo = run((t) => {
    const b = bus(0.45, azar(-0.5, 0.5)); salpicon(t, b); chapoteo(t + 0.05, b);
    const cg = gan(0), bp = filt('bandpass', 400, 10); cadena(cg, bp, b); env(cg.gain, t + 0.2, 0.1, 0.4, 0.3, 0.35);
    osc('sawtooth', 42, t + 0.2, 0.9, cg); bp.frequency.setValueAtTime(380, t + 0.2); bp.frequency.exponentialRampToValueAtTime(950, t + 0.9);
  });
  S.emergeCabeza = run((t) => {
    const b = bus(0.55);
    const r = gan(0); cadena(r, filt('lowpass', 130, 0.6), b); r.gain.setValueAtTime(0.0001, t); r.gain.exponentialRampToValueAtTime(0.9, t + 3); r.gain.exponentialRampToValueAtTime(0.0001, t + 5.5); ruidoEn(t, 5.6, r, 0.6);
    const w = gan(0); cadena(w, filt('bandpass', 1200, 0.5), b); env(w.gain, t + 1, 1, 2, 2, 0.45); ruidoEn(t + 1, 5.2, w);
    const g = gan(0), sh = dist(8), bp = filt('bandpass', 500, 5); cadena(sh, bp, g, b); env(g.gain, t + 0.8, 1.5, 1.6, 1.5, 0.75);
    bp.frequency.setValueAtTime(420, t + 0.8); bp.frequency.exponentialRampToValueAtTime(900, t + 3.2); bp.frequency.exponentialRampToValueAtTime(480, t + 5.2);
    osc('sawtooth', mtof(26), t + 0.8, 4.8, sh); osc('sawtooth', mtof(26) * 1.02, t + 0.8, 4.8, sh); osc('sawtooth', mtof(27), t + 0.8, 4.8, sh);
    bombo(t + 4.2, b, 60, 26, 1.6, 1); platillo(t + 4.2, b, 2.5, 0.2);
  });
  S.abreElOjo = run((t) => {
    const b = bus(0.5), g = gan(0), bp = filt('bandpass', 300, 12); cadena(g, bp, b); env(g.gain, t, 0.05, 0.5, 0.3, 0.6); ruidoEn(t, 0.9, g);
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1500, t + 0.8);
    const v = gan(0); v.connect(b); env(v.gain, t + 0.75, 0.01, 0.1, 1.3, 0.09); osc('sine', mtof(98), t + 0.75, 1.5, v); osc('sine', mtof(99), t + 0.75, 1.5, v);
    bombo(t + 0.75, b, 70, 34, 0.7, 0.8);
  });
  S.voz = run((t, texto, grito) => { const b = bus(0.55); const fin = voz(t, silabasDe(texto, grito), b, grito ? { k: 9, escala: 0.9 } : { f: 52, k: 6 }); if (grito) bombo(t, b, 60, 30, 1, 0.6); return fin - t; });
  S.tic = run((t) => { const b = bus(0.35); bombo(t, b, 100, 80, 0.8, 0.85); const g = gan(0); cadena(g, filt('bandpass', 1400, 2), b); env(g.gain, t, 0.002, 0, 0.05, 0.4); ruidoEn(t, 0.06, g); });
  S.alarma = run((t) => {
    const b = bus(0.3), g = gan(0), sh = dist(4); cadena(sh, filt('lowpass', 3200), g, b); env(g.gain, t, 0.005, 0.18, 0.12, 0.35);
    osc('square', 880, t, 0.35, sh); osc('square', 932, t, 0.35, sh); bombo(t, b, 120, 60, 0.3, 0.8);
  });
  S.alAtaque = run((t) => { const b = bus(0.45); acorde(t, [38, 45, 50, 57, 62], 2.4, b, 0.95, 10, 3600, 0.008); platillo(t, b, 2.6, 0.4); bombo(t, b, 80, 36, 0.9, 1); bombo(t + 0.18, b, 90, 40, 0.5, 0.7); });
  S.golpeTentaculo = run((t) => { const b = bus(0.2, azar(-0.4, 0.4)); bombo(t, b, azar(130, 160), 55, 0.16, 0.8); const g = gan(0); cadena(g, filt('lowpass', 900), b); env(g.gain, t, 0.004, 0, 0.12, 0.5); ruidoEn(t, 0.15, g); });
  S.agarra = run((t) => {
    const b = bus(0.35); const w = gan(0); cadena(w, filt('highpass', 3000), b); env(w.gain, t, 0.001, 0, 0.05, 1); ruidoEn(t, 0.08, w);
    const s = gan(0); s.connect(b); env(s.gain, t, 0.005, 0, 0.12, 0.2); const o = osc('sawtooth', 1500, t, 0.15, s); o.frequency.exponentialRampToValueAtTime(200, t + 0.12);
    const q = gan(0), sh = dist(5); cadena(sh, filt('bandpass', 420, 4), q, b); env(q.gain, t + 0.1, 0.1, 0.5, 0.3, 0.5);
    const g1 = osc('sawtooth', 72, t + 0.1, 1, sh); g1.frequency.linearRampToValueAtTime(58, t + 0.95);
    const k = gan(0); k.connect(b); env(k.gain, t + 0.45, 0.005, 0, 0.1, 0.4); const ko = osc('sine', 300, t + 0.45, 0.12, k); ko.frequency.exponentialRampToValueAtTime(100, t + 0.55);
    chapoteo(t + 0.1, b, 0.4, 0.3);
  });
  S.cortaTentaculo = run((t) => {
    const b = bus(0.4); const g = gan(0), bp = filt('bandpass', 3000, 2), sh = dist(4); cadena(g, bp, sh, b); env(g.gain, t, 0.01, 0.3, 0.3, 0.6); ruidoEn(t, 0.7, g);
    bp.frequency.setValueAtTime(3000, t); bp.frequency.exponentialRampToValueAtTime(400, t + 0.6);
    bombo(t + 0.65, b, 85, 38, 0.5, 1); const a = gan(0); cadena(a, filt('lowpass', 2000), b); env(a.gain, t + 0.65, 0.005, 0, 0.35, 0.4); ruidoEn(t + 0.65, 0.4, a);
    chapoteo(t + 0.7, b, 0.3, 0.25);
  });
  S.ojoCerrado = run((t) => { const g = gan(0); cadena(g, filt('lowpass', 1200), bus(0.1)); env(g.gain, t, 0.004, 0, 0.12, 0.35); osc('sine', 220, t, 0.15, g); osc('triangle', 330, t, 0.15, g); });
  S.ojoAbierto = run((t) => {
    const b = bus(0.3, azar(-0.3, 0.3)); bombo(t, b, 160, 60, 0.2, 0.9);
    const h = gan(0); cadena(h, filt('highpass', 2500), b); env(h.gain, t, 0.002, 0, 0.08, 0.6); ruidoEn(t, 0.1, h);
    const d = gan(0), sh = dist(8); cadena(sh, d, b); env(d.gain, t, 0.004, 0.02, 0.15, 0.3); const o = osc('sawtooth', 300, t, 0.2, sh); o.frequency.exponentialRampToValueAtTime(150, t + 0.15);
    const v = gan(0); v.connect(b); env(v.gain, t, 0.002, 0, 0.3, 0.08); osc('sine', 1760, t, 0.35, v);
  });
  S.soltarAmigo = run((t) => { const b = bus(0.5); [74, 77, 81, 86].forEach((m, i) => campana(t + i * 0.07, m, 0.22, b, 1.6)); });
  S.rugido = run((t) => {
    const b = bus(0.5), g = gan(0), sh = dist(14), bp = filt('bandpass', 400, 3), trem = gan(0.6); cadena(sh, bp, trem, g, b);
    [26, 27, 33, 34].forEach((m) => osc('sawtooth', mtof(m), t, 3.3, sh, azar(-12, 12)));
    const n = gan(0.5); n.connect(sh); ruidoEn(t, 3.3, n);
    bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(1300, t + 1.1); bp.frequency.exponentialRampToValueAtTime(450, t + 3.1);
    const l = ctx.createOscillator(); l.frequency.value = 9; const lg = gan(0.4); l.connect(lg); lg.connect(trem.gain); l.start(t); l.stop(t + 3.4);
    env(g.gain, t, 0.3, 1.6, 1.3, 0.8); bombo(t, b, 55, 28, 1.5, 0.8);
  });
  // Un gruñido corto (cuando le cortan un tentáculo): como el rugido pero más grave, más trabado y de 2 s.
  S.grunido = run((t) => {
    const b = bus(0.42), g = gan(0), sh = dist(12), bp = filt('bandpass', 320, 3), trem = gan(0.6); cadena(sh, bp, trem, g, b);
    [24, 25, 31].forEach((m) => osc('sawtooth', mtof(m), t, 1.9, sh, azar(-15, 15)));
    const n = gan(0.4); n.connect(sh); ruidoEn(t, 1.9, n);
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(820, t + 0.45); bp.frequency.exponentialRampToValueAtTime(260, t + 1.8);
    const l = ctx.createOscillator(); l.frequency.value = 13; const lg = gan(0.45); l.connect(lg); lg.connect(trem.gain); l.start(t); l.stop(t + 2);
    env(g.gain, t, 0.12, 0.9, 0.8, 0.75); bombo(t, b, 50, 30, 0.8, 0.6);
  });
  S.deidad = run((t) => {
    const b = bus(0.7);
    for (let i = 0; i < 6; i++) { const f = 55 * Math.pow(2, i), g = gan(0); g.connect(b); env(g.gain, t, 2.5, 1, 2.5, 0.12 * Math.sin(Math.PI * (0.15 + (i / 5) * 0.7))); const o = osc('sine', f, t, 6, g); o.frequency.exponentialRampToValueAtTime(f * 2, t + 6); }
    coro(t + 0.5, [50, 57, 62, 65, 69], 5.5, b, 0.5);
    const sg = gan(0); sg.connect(b); env(sg.gain, t + 2, 2, 1.5, 2, 0.05); [86, 93, 98].forEach((m) => osc('sine', mtof(m), t + 2, 5.6, sg));
    const w = gan(0), bp = filt('bandpass', 200, 2); cadena(w, bp, b); env(w.gain, t + 0.5, 4.5, 0, 0.5, 0.5); ruidoEn(t + 0.5, 5.2, w); bp.frequency.setValueAtTime(200, t + 0.5); bp.frequency.exponentialRampToValueAtTime(6000, t + 5.4);
    campana(t + 5.5, 86, 0.4, b, 4); campana(t + 5.5, 74, 0.35, b, 4); platillo(t + 5.5, b, 4, 0.35); bombo(t + 5.5, b, 60, 26, 2, 1);
  });
  S.victoria = run((t) => {
    const b = bus(0.55); acorde(t, [50, 54, 57, 62, 66, 69], 3.6, b, 0.8, 2, 2600, 0.05);
    for (let i = 0; i < 10; i++) bombo(t - 0.6 + i * 0.06, b, 95, 70, 0.2, 0.25 + i * 0.05);
    bombo(t, b, 80, 40, 1, 1); platillo(t, b, 3, 0.35); [74, 78, 81, 86].forEach((m, i) => campana(t + 0.3 + i * 0.12, m, 0.18, b, 2.5));
  });
  S.derrota = run((t) => {
    const b = bus(0.5); for (let i = 0; i < 12; i++) bajoDist(t + i * 0.13, 50 - i, 0.16, b, 0.45, 10, 700);
    const s = t + 12 * 0.13; chapoteo(s, b, 0.6, 0.5); salpicon(s, b, 0.5); bombo(s + 0.3, b, 55, 24, 2, 1); acorde(s + 0.3, [26, 27, 32], 2.5, b, 0.6, 8, 900, 0.02);
  });
  S.relampago = run((t, v = 1) => {
    const o = gan(v); o.connect(master);
    const c = gan(0); cadena(c, filt('highpass', 1800), bus(0.5 * v, azar(-0.4, 0.4), o)); env(c.gain, t, 0.002, 0.02, 0.35, 0.9); ruidoEn(t, 0.5, c);
    [0.25, 0.9].forEach((d, i) => {
      const r = gan(0); cadena(r, filt('lowpass', 170, 0.5), bus(0.6 * v, 0, o));
      r.gain.setValueAtTime(0.0001, t + d); r.gain.exponentialRampToValueAtTime(i ? 0.6 : 0.9, t + d + 0.25);
      for (let k = 1; k < 10; k++) r.gain.setTargetAtTime(azar(0.25, 0.85) * (1 - k / 11), t + d + 0.25 + k * 0.22, 0.08);
      r.gain.setTargetAtTime(0.0001, t + d + 2.6, 0.5); ruidoEn(t + d, 4.5, r, 0.7);
    });
  });

  // ───── loops: el latido y la música de cada etapa (solo con la música prendida) ─────
  function latido() {
    let ritmo = 1.0, tm, vivo = true; const g = capaLoop(1), lp = filt('lowpass', 220); lp.connect(g);
    const late = () => {
      if (!vivo) return;
      if (ctx.state === 'running') { const t0 = ctx.currentTime + 0.03; bombo(t0, lp, 62, 38, 0.2, 0.95); bombo(t0 + 0.26, lp, 58, 36, 0.18, 0.6); if (window.SONIDO && SONIDO.siesta) SONIDO.siesta(); }
      ritmo = Math.max(0.6, ritmo * 0.985); tm = setTimeout(late, ritmo * 1000);
    };
    late();
    return () => { vivo = false; clearTimeout(tm); apagarCapa(g, 0.8); };
  }
  function musicaPelea() {
    const lineas = [[38, 38, 39, 38], [38, 38, 41, 39], [36, 36, 38, 39], [38, 38, 44, 43]];
    return secuencia(132, (k, t, g, sp) => {
      const s = k % 16, compas = Math.floor(k / 16) % 4;
      if ([0, 3, 6, 8, 11, 14].includes(s)) bombo(t, g, s % 8 === 0 ? 85 : 110, 42, 0.32, s % 8 === 0 ? 1 : 0.6);
      if (s === 4 || s === 12) { const n = gan(0); cadena(n, filt('bandpass', 1900, 1.2), bus(0.25, 0, g)); env(n.gain, t, 0.002, 0, 0.15, 0.45); ruidoEn(t, 0.18, n); }
      if (s % 2 === 0) bajoDist(t, lineas[compas][Math.floor(s / 4)], sp * 1.7, g, 0.33, 9, 850);
      if (s === 0 && compas === 0) acorde(t, [50, 51, 57, 62], 1.8, bus(0.4, 0, g), 0.5, 7);
      if (s === 8 && compas % 2 === 1) { const w = gan(0), sh = dist(4); cadena(sh, filt('lowpass', 2600), w, bus(0.5, 0.3, g)); env(w.gain, t, 0.2, 0.8, 0.6, 0.12); const o = osc('sawtooth', mtof(74), t, 1.7, sh); o.frequency.setValueAtTime(mtof(74), t + 0.5); o.frequency.linearRampToValueAtTime(mtof(75), t + 0.8); }
    }, 0.8);
  }
  function musicaFuria() {
    const sube = [38, 39, 42, 43, 45, 46, 48, 50];
    return secuencia(152, (k, t, g, sp) => {
      const s = k % 16, compas = Math.floor(k / 16) % 4;
      if (s % 2 === 0) bombo(t, g, 95, 40, 0.22, s % 4 === 0 ? 1 : 0.6);
      if (s === 4 || s === 12) { const n = gan(0); cadena(n, filt('bandpass', 2200, 1), bus(0.2, 0, g)); env(n.gain, t, 0.002, 0, 0.12, 0.55); ruidoEn(t, 0.15, n); }
      bajoDist(t, s === 6 || s === 14 ? 39 : s === 11 ? 44 : 38, sp * 0.9, g, 0.3, 14, 1100);
      if (s === 0) acorde(t, compas === 3 ? [44, 50, 51, 56] : [38, 45, 50, 51], 0.9, bus(0.4, 0, g), 0.55, 12, 3000);
      if (compas >= 2 && s % 2 === 1) { const m = sube[Math.floor(k / 2) % sube.length] + 24, w = gan(0), sh = dist(5); cadena(sh, filt('lowpass', 3000), w, bus(0.3, -0.3, g)); env(w.gain, t, 0.005, sp * 0.6, 0.06, 0.08); osc('sawtooth', mtof(m), t, sp, sh); }
    }, 0.85);
  }
  function musicaDeidad() {
    const acordes = [[50, 57, 62, 65, 69], [50, 58, 62, 65, 70], [50, 55, 63, 67, 70], [49, 57, 64, 67, 70]], campanas = [74, 77, 81, 82, 85, 86, 89];
    return secuencia(70, (k, t, g, sp) => {
      const s = k % 16, compas = Math.floor(k / 16) % 4;
      if (k === 0) { const o = gan(0); o.connect(g); o.gain.setValueAtTime(0.0001, t); o.gain.exponentialRampToValueAtTime(0.16, t + 3); const sh = dist(3); sh.connect(o); [26, 38, 45].forEach((m) => osc('square', mtof(m), t, 900, sh)); }
      if (s === 0) { coro(t, acordes[compas], sp * 16 + 0.3, bus(0.6, 0, g), 0.75); bombo(t, g, 70, 28, 1.6, 1); platillo(t, bus(0.5, 0, g), 2.5, compas === 0 ? 0.22 : 0.08); }
      if (s === 10) bombo(t, g, 75, 32, 1, 0.6);
      if (s === 6 || s === 12 || (s === 14 && compas === 3)) campana(t, pick(campanas), 0.12, bus(0.7, azar(-0.6, 0.6), g), 3);
    }, 1.1);
  }
  const LOOPS = { latido, pelea: musicaPelea, furia: musicaFuria, deidad: musicaDeidad };

  // ───── la tormenta del miércoles al jueves (A2–A7 y los toques feos B1, B2, B3, B5 y B6 del muestrario) ─────
  // Con el celu en segundo plano el audio se frena: ahí no se programa nada (si no, al volver sonaría todo junto).
  const anda = () => ctx && ctx.state === 'running';
  // El dron: re grave y una octava arriba, con armónicos (para que se oiga en el parlante del celu), que cada tanto sube a mi
  // bemol y vuelve; pulsos de bajo saturado re / mi bemol que se aceleran (con un poco más de distorsión) y olas oscuras.
  function dronTormenta() {
    const g = capaLoop(0.8), lp = filt('lowpass', 560, 0.8), t = T();
    lp.connect(g); const s = gan(0.25); lp.connect(s); s.connect(verb);
    const os = [];
    const sumar = (forma, m, det, v) => { const gg = gan(v); gg.connect(lp); const o = ctx.createOscillator(); o.type = forma; o.frequency.value = mtof(m); o.detune.value = det; o.connect(gg); o.start(t); os.push([o, mtof(m)]); };
    sumar('sine', 38, 0, 0.5); sumar('sine', 50, 0, 0.42); sumar('triangle', 50, 5, 0.24); sumar('sawtooth', 50, -7, 0.05); sumar('sawtooth', 62, 4, 0.03);
    const lfo = ctx.createOscillator(), lg = gan(170); lfo.frequency.value = 0.07; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t);
    let vivo = true, tm, tm2, tm3;
    const subir = () => {
      if (!vivo) return;
      if (anda()) { const t0 = ctx.currentTime + 0.05; os.forEach(([o, f]) => { o.frequency.setTargetAtTime(f * Math.pow(2, 1 / 12), t0, 0.5); o.frequency.setTargetAtTime(f, t0 + 3, 0.7); }); }
      tm = setTimeout(subir, azar(9000, 15000));
    };
    tm = setTimeout(subir, 5000);
    const pulso = () => {
      if (!vivo) return;
      if (anda()) { let tt = ctx.currentTime + 0.05, dt = 0.75; for (let i = 0; i < 14; i++) { bajoDist(tt, i % 2 ? 39 : 38, Math.min(0.22, dt * 0.6), g, 0.3 + i * 0.018, 5, 420); tt += dt; dt = Math.max(0.17, dt * 0.86); } }
      tm2 = setTimeout(pulso, azar(16000, 22000));
    };
    tm2 = setTimeout(pulso, 2500);
    const fondo = gan(0.12); cadena(fondo, filt('lowpass', 160), g); const r0 = ctx.createBufferSource(); r0.buffer = bufRuido(); r0.loop = true; r0.connect(fondo); r0.start(t);
    const ola = () => {
      if (!vivo) return;
      if (anda()) {
        const t0 = ctx.currentTime + 0.05, olp = filt('lowpass', 300, 0.6), gg = gan(0), b = bus(0.35, azar(-0.5, 0.5), g);
        cadena(gg, olp, b); ruidoEn(t0, 6.5, gg);
        gg.gain.setValueAtTime(0.0001, t0); gg.gain.exponentialRampToValueAtTime(0.55, t0 + 2.4); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + 6.3);
        olp.frequency.setValueAtTime(260, t0); olp.frequency.exponentialRampToValueAtTime(1400, t0 + 2.5); olp.frequency.exponentialRampToValueAtTime(220, t0 + 6.2);
      }
      tm3 = setTimeout(ola, azar(5200, 8200));
    };
    tm3 = setTimeout(ola, 800);
    return () => { vivo = false; clearTimeout(tm); clearTimeout(tm2); clearTimeout(tm3); apagarCapa(g, 1.5); setTimeout(() => { os.forEach(([o]) => o.stop()); lfo.stop(); r0.stop(); }, 1700); };
  }
  // El remolino: ruido que gira de un lado al otro, un sub que ondula y burbujas.
  function remolino() {
    const g = capaLoop(0.8), t = T();
    const bp = filt('bandpass', 550, 4), pg = gan(0.55); let o = pg;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    cadena(bp, pg); if (p) { pg.connect(p); o = p; } o.connect(g); const s = gan(0.3); o.connect(s); s.connect(verb);
    const r0 = ctx.createBufferSource(); r0.buffer = bufRuido(); r0.loop = true; r0.connect(bp); r0.start(t);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.33; const lf = gan(380); lfo.connect(lf); lf.connect(bp.frequency); lfo.start(t);
    let lfoP = null; if (p) { lfoP = ctx.createOscillator(); lfoP.frequency.value = 0.33; const lp2 = gan(0.85); lfoP.connect(lp2); lp2.connect(p.pan); lfoP.start(t + 0.75); }
    const sg = gan(0.25); sg.connect(g); const sub = osc('sine', 44, t, 3600, sg);
    const sl = ctx.createOscillator(); sl.frequency.value = 0.5; const slg = gan(4); sl.connect(slg); slg.connect(sub.frequency); sl.start(t);
    let vivo = true, tm;
    const glu = () => {
      if (!vivo) return;
      if (anda()) {
        const t0 = ctx.currentTime + 0.02, gg = gan(0); cadena(gg, filt('lowpass', 900), bus(0.2, azar(-0.7, 0.7), g));
        const f = azar(110, 360), oo = osc('sine', f, t0, 0.16, gg); oo.frequency.exponentialRampToValueAtTime(f * 0.55, t0 + 0.12); env(gg.gain, t0, 0.008, 0, 0.12, 0.35);
      }
      tm = setTimeout(glu, azar(140, 520));
    };
    glu();
    return () => { vivo = false; clearTimeout(tm); apagarCapa(g, 1.5); setTimeout(() => { [r0, lfo, sub, sl, lfoP].forEach((n) => { try { if (n) n.stop(); } catch (e) { /* ya paró */ } }); }, 1700); };
  }
  const AMB = { tormenta: dronTormenta, remolino };
  const amb = new Map();
  // Los fondos de la tormenta (pueden sonar juntos): solo con la música de la app prendida.
  S.ambiente = (cual, si) => {
    if (!si) { const stop = amb.get(cual); if (stop) { try { stop(); } catch (e) { /* ya parado */ } amb.delete(cual); } return; }
    if (amb.has(cual) || !conMusica()) return;
    try { if (ac()) amb.set(cual, AMB[cual]()); } catch (e) { /* sin sonido */ }
  };
  // "¡Se escaparon las mascotas!": campanas que chocan (re y mi bemol) y un golpe.
  S.avisoMascotas = run((t) => { const b = bus(0.6); campana(t, 74, 0.35, b, 3.2); campana(t + 0.02, 75, 0.3, b, 3.2); bombo(t, b, 70, 36, 0.8, 0.7); campana(t + 0.6, 69, 0.18, b, 2.5); });
  // Los toques feos del mar: un "ch", un "pf", un "grr", un plin desafinado o una campana rota. alto: 0 abajo, 1 arriba.
  function salida(v) { const o = gan(v); o.connect(master); return o; }
  const FEOS = [
    (t, p, alto, d) => { const g = gan(0); cadena(g, filt('highpass', azar(3000, 4500)), bus(0.15, p, d)); env(g.gain, t, 0.002, 0.01, 0.07, 0.7); ruidoEn(t, 0.12, g); },
    (t, p, alto, d) => {
      const g = gan(0); cadena(g, filt('lowpass', azar(500, 900), 0.6), bus(0.2, p, d)); env(g.gain, t, 0.02, 0.02, 0.15, 0.9); ruidoEn(t, 0.25, g);
      const b = gan(0); b.connect(bus(0.1, p, d)); env(b.gain, t, 0.01, 0, 0.12, 0.4); osc('sine', 90, t, 0.15, b);
    },
    (t, p, alto, d) => {
      const f = 62 + alto * 34 + azar(-6, 6), g = gan(0), am = gan(0.5), sh = dist(6); cadena(am, sh, filt('lowpass', 1300, 1.5), g, bus(0.2, p, d));
      const o = osc('sawtooth', f, t, 0.5, am); o.frequency.linearRampToValueAtTime(f * 0.85, t + 0.45);
      const mg = gan(0.5); mg.connect(am.gain); osc('square', 28, t, 0.5, mg);
      env(g.gain, t, 0.02, 0.25, 0.2, 0.5);
    },
    (t, p, alto, d) => {
      const m = Math.round(60 + alto * 24 + azar(-2, 2)), f = mtof(m) * Math.pow(2, azar(-45, 45) / 1200), g = gan(0); g.connect(bus(0.3, p, d)); env(g.gain, t, 0.003, 0, 0.6, 0.3);
      osc('triangle', f, t, 0.7, g); osc('sine', f * 2.03, t, 0.4, g); osc('sine', f * 0.997, t, 0.7, g);
    },
    (t, p, alto, d) => { campana(t, 55 + alto * 24 + azar(-1.5, 1.5) + 0.4, 0.3, bus(0.4, p, d), 2); },
  ];
  S.feo = run((t, p = 0, alto = 0.5, v = 1) => { pick(FEOS)(t, Math.max(-0.8, Math.min(0.8, p)), Math.max(0, Math.min(1, alto)), salida(v)); });
  // Prende un loop (y apaga los demás). Sin música en la app, no suena ninguno.
  S.musica = (cual) => {
    loops.forEach((stop, k) => { if (k !== cual) { try { stop(); } catch (e) { /* ya parado */ } loops.delete(k); } });
    if (!cual || loops.has(cual) || !conMusica()) return;
    try { if (ac()) loops.set(cual, LOOPS[cual]()); } catch (e) { /* sin música */ }
  };
  S.parar = () => S.musica(null);
  return S;
})();
