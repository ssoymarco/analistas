/* Música y efectos del Sports Recap 2026.
   La pista es propia: se genera aquí mismo con el sintetizador del navegador (Web Audio), nota por nota.
   No usa grabaciones de nadie, así que no necesita licencia. Empieza con el primer toque (los navegadores
   no dejan sonar antes) y se apaga con el botón de sonido. */
window.Sonido = (function () {
  let ctx, master, duck, delay, ruido, timer, paso = 0, prox = 0, activo = false, listo = false;
  const BPM = 104, S16 = 60 / BPM / 4;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // La menor – Fa – Do – Sol: cada acorde dura un compás
  const ACORDES = [
    { bajo: 45, notas: [57, 60, 64, 67] },
    { bajo: 41, notas: [57, 60, 64, 65] },
    { bajo: 48, notas: [55, 60, 64, 67] },
    { bajo: 43, notas: [55, 59, 62, 67] },
  ];
  const ARP = [0, 2, 1, 3, 2, 3, 1, 2];

  function crear() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    duck = ctx.createGain(); duck.connect(master);
    delay = ctx.createDelay(1); delay.delayTime.value = S16 * 3;
    const fb = ctx.createGain(); fb.gain.value = 0.34;
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2600;
    delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(duck);
    const n = ctx.sampleRate; ruido = ctx.createBuffer(1, n, n);
    const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function env(g, t, a, pico, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function tono(tipo, f, t, dur, vol, corte, dest, det) {
    const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    o.type = tipo; o.frequency.value = f; if (det) o.detune.value = det;
    fl.type = 'lowpass'; fl.frequency.value = corte; fl.Q.value = 0.7;
    env(g, t, 0.012, vol, dur); o.connect(fl); fl.connect(g); g.connect(dest || duck);
    o.start(t); o.stop(t + dur + 0.05); return g;
  }
  function golpe(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.32);
    duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.42, t); duck.gain.linearRampToValueAtTime(1, t + 0.24);
  }
  function soplo(t, dur, vol, tipo, f, dest) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    s.buffer = ruido; fl.type = tipo; fl.frequency.value = f; fl.Q.value = 0.9;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || master); s.start(t, Math.random() * 0.5, dur + 0.02); return fl;
  }
  function programar(i, t) {
    const compas = Math.floor(i / 16), s = i % 16, ac = ACORDES[compas % 4], tramo = Math.floor(compas / 4) % 4;
    const conBateria = tramo !== 0, conArp = tramo !== 1, lleno = tramo === 3;
    if (s === 0) ac.notas.forEach((m, k) => { tono('sawtooth', hz(m), t, S16 * 16.5, 0.05, 1250, duck, k % 2 ? 7 : -7); tono('triangle', hz(m + 12), t, S16 * 16, 0.028, 2200, duck); });
    if ([0, 3, 6, 8, 11, 14].includes(s)) tono('sawtooth', hz(ac.bajo - 12 + (s === 11 ? 12 : 0)), t, S16 * 2.1, 0.3, 420, duck);
    if (conArp && s % 2 === 0) { const g = tono('square', hz(ac.notas[ARP[(s / 2) % 8]] + 12), t, S16 * 1.6, 0.055, 2400, duck); g.connect(delay); }
    if (lleno && s % 4 === 2) { const g = tono('triangle', hz(ac.notas[3] + 24), t, S16 * 1.2, 0.04, 5000, duck); g.connect(delay); }
    if (conBateria) {
      if (s % 4 === 0) golpe(t);
      if (s === 4 || s === 12) { soplo(t, 0.14, 0.34, 'bandpass', 1700); soplo(t + 0.012, 0.1, 0.2, 'bandpass', 2600); }
      if (s % 2 === 0 && s % 4 !== 0) soplo(t, 0.05, 0.16, 'highpass', 7500);
      else if (s % 2 === 1) soplo(t, 0.025, 0.05, 'highpass', 9000);
      if (lleno && s === 14) soplo(t, 0.22, 0.12, 'highpass', 6000);
    }
  }
  function rueda() {
    while (prox < ctx.currentTime + 0.12) { programar(paso, prox); paso = (paso + 1) % 256; prox += S16; }
  }
  function arrancar() {
    if (activo) return;
    if (!listo) { if (!crear()) return; listo = true; }
    if (ctx.state === 'suspended') ctx.resume();
    activo = true; prox = ctx.currentTime + 0.08;
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.4);
    timer = setInterval(rueda, 25); rueda();
  }
  function parar() {
    if (!activo) return; activo = false; clearInterval(timer);
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25);
  }
  const fx = {
    ok() { const t = ctx.currentTime; [76, 81, 88].forEach((m, k) => tono('triangle', hz(m), t + k * 0.085, 0.5, 0.2, 6000, master).connect(delay)); soplo(t + 0.17, 0.5, 0.06, 'highpass', 9000); },
    mal() { const t = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.32); env(g, t, 0.01, 0.22, 0.36); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 0.4); },
    paso() { const t = ctx.currentTime; const f = soplo(t, 0.3, 0.05, 'bandpass', 500); f.frequency.exponentialRampToValueAtTime(3200, t + 0.26); },
    sube() { const t = ctx.currentTime; [57, 64, 69, 76].forEach((m, k) => tono('triangle', hz(m), t + k * 0.06, 0.4, 0.1, 4000, master)); },
  };
  return {
    get activo() { return activo; },
    arrancar, parar,
    alternar() { activo ? parar() : arrancar(); return activo; },
    fx(n) { if (activo && ctx && fx[n]) { try { fx[n](); } catch (e) { /* sin sonido */ } } },
  };
})();
