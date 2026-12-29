// Every sound is synthesised here; there are no audio files.
(function () {
  let C, out, wet, master, duck, noise, wind, drone, droneG, next = 0, step = 0, heat = 0, wantHeat = 0, beatNext = 0, muted = false, rage = 0, rainG;
  const now = () => C.currentTime, r = (a, b) => a + Math.random() * (b - a);
  const levels = {master:100, ambience:100, effects:100, music:100};
  const buses = {};
  let channel = 'effects';
  function mix(values) {
    Object.assign(levels, values);
    if (!master) return;
    master.gain.setTargetAtTime(muted ? 0 : .009 * levels.master, now(), .025);
    for (const [name, bus] of Object.entries(buses))
      for (const node of [bus.dry, bus.send]) node.gain.setTargetAtTime(levels[name] / 100, now(), .025);
  }
  function start() {
    if (C) { if (C.state !== 'running') C.resume(); return; }
    if (!window.AudioContext && !window.webkitAudioContext) return;
    C = new (window.AudioContext || window.webkitAudioContext)(); C.resume();
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18;
    master = C.createGain(); master.gain.value = muted ? 0 : .009 * levels.master; duck = C.createBiquadFilter(); duck.type = 'lowpass'; duck.frequency.value = 18000; out = C.createGain();
    out.connect(duck); duck.connect(comp); comp.connect(master); master.connect(C.destination);
    noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = C.createBuffer(2, C.sampleRate * 2.4, C.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / q.length; lp += ((Math.random() * 2 - 1) - lp) * (.6 - .5 * t); q[i] = lp * Math.pow(1 - t, 3.2); } }
    const cv = C.createConvolver(); cv.buffer = ir; wet = C.createGain(); wet.gain.value = .5; wet.connect(cv); cv.connect(out);
    for (const name of ['ambience', 'effects', 'music']) {
      const dry = C.createGain(), send = C.createGain();
      dry.gain.value = send.gain.value = levels[name] / 100;
      dry.connect(out); send.connect(wet);
      buses[name] = {dry, send};
    }
    // wind
    const w = C.createBufferSource(); w.buffer = noise; w.loop = true; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 330; f.Q.value = .7; wind = C.createGain(); wind.gain.value = .07;
    const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = .09; lg.gain.value = 170; l.connect(lg); lg.connect(f.frequency); l.start(); w.connect(f); f.connect(wind); wind.connect(buses.ambience.dry); w.start();
    { const w2 = C.createBufferSource(); w2.buffer = noise; w2.loop = true; w2.playbackRate.value = .8; const h = C.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 1300; const l2 = C.createBiquadFilter(); l2.type = 'lowpass'; l2.frequency.value = 6500; rainG = C.createGain(); rainG.gain.value = .035; w2.connect(h); h.connect(l2); l2.connect(rainG); rainG.connect(buses.ambience.dry); w2.start(0, .7); } // rain
    // low strings
    droneG = C.createGain(); droneG.gain.value = 0; const df = drone = C.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 260; df.connect(droneG); droneG.connect(buses.music.dry); droneG.connect(buses.music.send);
    for (const [hz, g] of [[36.71, .5], [36.9, .4], [55.0, .3], [55.25, .25], [73.42, .2], [87.31, .13]]) { const o = C.createOscillator(), a = C.createGain(); o.type = 'sawtooth'; o.frequency.value = hz; a.gain.value = g * .35; o.connect(a); a.connect(df); o.start(); }
    next = beatNext = now() + .1;
  }
  function env(g, t, a, p, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function chain(pan, send) { const p = C.createStereoPanner ? C.createStereoPanner() : C.createGain(); if (p.pan) p.pan.value = pan || 0; p.connect(buses[channel].dry); if (send) { const s = C.createGain(); s.gain.value = send; p.connect(s); s.connect(buses[channel].send); } return p; }
  function nz(type, f0, f1, q, a, p, d, pan, send, at = 0) { const t = now() + at, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, p, d); s.connect(f); f.connect(g); g.connect(chain(pan, send)); s.start(t, r(0, 1.4)); s.stop(t + a + d + .05); }
  function tone(type, f0, f1, a, p, d, pan, send, at = 0) { const t = now() + at, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, p, d); o.connect(g); g.connect(chain(pan, send)); o.start(t); o.stop(t + a + d + .05); }
  const metal = (base, p, d, pan, at = 0) => [1, 2.32, 3.17, 4.46, 5.93, 7.6].forEach((m, i) => tone(i < 2 ? 'triangle' : 'sine', base * m * r(.99, 1.01), base * m * .995, .001, p / (1 + i * .55), d / (1 + i * .35), pan, .5, at));
  const S = {
    step: () => { nz('lowpass', 520, 140, .8, .004, .13, .09, r(-.15, .15), .1); nz('highpass', 3000, 2200, .5, .01, .012, .06, 0, 0); },
    whoosh: (k = 1) => nz('bandpass', 500 * k, 2300 * k, 1.3, .07, .22, .15, r(-.3, .3), .15),
    slash: () => { nz('highpass', 2600, 900, .7, .001, .3, .1, r(-.2, .2), .2); tone('sine', 150, 48, .002, .5, .14, 0, .1); metal(620, .035, .22, .2); },
    thud: () => { tone('sine', 120, 34, .002, .95, .28, 0, .25); nz('lowpass', 900, 120, .8, .001, .5, .14, 0, .2); },
    flesh: () => { nz('bandpass', 900, 260, .9, .001, .5, .11, 0, .15); tone('sine', 95, 38, .002, .8, .2, 0, .15); },
    parry: () => { metal(415, .2, 1.5, 0); metal(1240, .07, .5, .2); nz('highpass', 5200, 2600, .6, .001, .42, .07, 0, .4); tone('sine', 170, 42, .002, 1, .34, 0, .3); },
    guard: () => { metal(260, .1, .35, 0); tone('sine', 110, 40, .002, .8, .2, 0, .2); },
    warnBlock: d => { tone('sine', 880, 1320, .02, .055, .5, 0, .9); tone('sine', 1318, 1330, .02, .03, .6, 0, .9); nz('bandpass', 2200, 5200, 6, d * .7, .05, .2, 0, .4); },
    warnDodge: d => { tone('sawtooth', 98, 82, .03, .13, .45, 0, .8); tone('sawtooth', 103.8, 87, .03, .11, .45, 0, .8); nz('bandpass', 400, 1500, 4, d * .7, .1, .2, 0, .3); },
    ambush: () => { nz('highpass', 7000, 1200, .7, .001, .55, .3, 0, .8); tone('sawtooth', 311, 293, .004, .16, .9, -.3, 1); tone('sawtooth', 329.6, 311, .004, .16, .9, .3, 1); tone('sawtooth', 466, 440, .004, .1, .8, 0, 1); tone('sine', 82, 27, .003, 1.2, 1.2, 0, .5); S.flesh(); },
    disappearx: () => { nz('lowpass', 3200, 160, .8, .05, .4, 1.1, 0, .9); tone('sine', 240, 60, .02, .25, .8, 0, .9); },
    glint: side => { tone('sine', 2637, 2640, .003, .16, .7, side * .95, .8); tone('sine', 3951, 3955, .003, .07, .5, side * .95, .8); nz('lowpass', 700, 300, 1, .004, .25, .08, side * .95, .1); },
    bomb: () => { nz('lowpass', 5000, 70, .7, .002, 1.3, .95, 0, .7); tone('sine', 95, 24, .003, 1.4, .8, 0, .4); for (let i = 0; i < 7; i++) nz('highpass', r(2500, 5000), 1800, 1, .001, .1, .04, r(-.7, .7), .3, .15 + i * r(.05, .11)); },
    potion: () => { for (let i = 0; i < 4; i++) tone('sine', 300 + i * 70, 520 + i * 90, .02, .13, .07, 0, .2, .18 + i * .13); [523, 659, 784].forEach((f, i) => tone('sine', f, f, .1, .05, 1.1, 0, 1, .72 + i * .07)); },
    warmedallion: () => { [392, 587, 784, 1175].forEach((f, i) => tone('triangle', f, f, .005, .12, 1.2, (i - 1.5) * .3, 1, i * .025)); tone('sine', 130, 45, .003, .9, .4, 0, .4); nz('highpass', 2000, 6500, .6, .02, .22, .35, 0, .8); },
    finish: () => { nz('highpass', 3000, 700, .7, .001, .6, .3, 0, .9); tone('sine', 75, 22, .003, 1.5, 1.6, 0, .6); metal(196, .12, 2.4, 0, .02); S.flesh(); },
    win: () => { [[146.8, 0], [220, .1], [293.7, .22], [370, .36], [440, .5]].forEach(([f, t], i) => { tone('sawtooth', f, f, .5, .035, 3, (i - 2) * .2, 1, t); tone('triangle', f * 2, f * 2, .3, .04, 2.6, (2 - i) * .2, 1, t); }); },
    lose: () => { [73.4, 146, 174].forEach((f, i) => tone('triangle', f, f * .985, .01, .3 / (i + 1), 4, 0, 1)); metal(98, .1, 3.5, 0); },
    snuff: () => { nz('bandpass', 1800, 300, 1, .02, .25, .5, 0, .7); },
    coins: () => {
      for (const [delay, f] of [[0,1840],[.06,2280],[.12,1640]]) {
        tone('sine', f, f*.98, .001, .026, .11, -.16, .15, delay);
        tone('sine', f*1.76, f*1.75, .001, .009, .055, .15, .12, delay);
      }
    },
    loot: q => { const b = [523, 659, 784, 988, 1175, 1318][q] || 988; tone('sine', b, b, .004, .12, .9, 0, .9); tone('sine', b * 1.5, b * 1.5, .004, .07, .9, 0, .9, .07); tone('sine', b * 2, b * 2, .004, .05, 1, 0, .9, .14); },
    tap: () => tone('sine', 420, 300, .002, .12, .05, 0, 0), deny: () => tone('triangle', 150, 110, .003, .16, .09, 0, 0),
    heart: () => { tone('sine', 62, 40, .005, .7, .13, 0, 0); tone('sine', 56, 36, .005, .5, .14, 0, 0, .2); },
    owl: () => { tone('sine', 392, 370, .05, .022, .28, -.6, 1); tone('sine', 392, 349, .06, .026, .6, -.6, 1, .5); },
    taiko: (p, f) => { tone('sine', f * 1.9, f, .002, p, .34, 0, .3); nz('lowpass', 700, 130, .8, .001, p * .4, .08, 0, .25); }, tick: p => nz('bandpass', 2600, 2000, 4, .001, p, .03, r(-.4, .4), .15),
  };
  // Something moving out there. The same sound whatever it is, from the side it is on (-1 left, 1 right).
  S.rustle = side => { for (const [t, p] of [[0, .3], [.13, .2], [.42, .34], [.52, .22], [1.05, .3]]) { nz('highpass', r(2600, 3600), 1500, .7, .012, p, .11, side * .95, .25, t); nz('bandpass', 700, 420, 1.2, .01, p * .7, .08, side * .95, .2, t); } tone('sine', 74, 58, .25, .3, 1.5, side * .6, .5); };
  Object.assign(S, {
    sheep: () => { for (let i = 0; i < 7; i++) { tone('sawtooth', 430 - i * 9, 405 - i * 10, .008, .11, .055, 0, .25, i * .062); nz('bandpass', 1150, 980, 4, .008, .09, .05, 0, .2, i * .062); } },
    chill: () => { [1865, 2489, 3322].forEach((f, i) => tone('sine', f, f * .99, .002, .09 / (i + 1), .7, i * .3 - .3, .8, i * .03)); nz('highpass', 6500, 2400, .8, .001, .34, .22, 0, .5); },
    dread: () => { tone('sawtooth', 208, 104, .03, .13, .7, -.3, .9); tone('sawtooth', 220, 98, .03, .13, .8, .3, .9); nz('bandpass', 1500, 380, 3, .05, .3, .6, 0, .9); },
    roar: () => { tone('sawtooth', 105, 62, .04, .4, .55, 0, .5); nz('bandpass', 620, 210, 1.6, .04, .6, .5, 0, .5); }, roots: () => { nz('bandpass', 420, 180, 2, .01, .6, .3, 0, .3); tone('triangle', 120, 70, .01, .4, .3, 0, .2); },
    holy: () => { [523, 784, 1047].forEach((f, i) => tone('sine', f, f * 1.002, .04, .09, .9, i * .3 - .3, .9, i * .05)); }, zap: () => { nz('highpass', 4200, 900, .7, .001, .5, .16, 0, .5); tone('square', 190, 60, .001, .16, .13, 0, .3); },
    unravelenemy: () => { [1568, 1175, 880].forEach((f, i) => tone('triangle', f, f * .98, .004, .1, .3, 0, .7, i * .05)); }, bow1: () => { tone('triangle', 240, 90, .001, .4, .09, 0, .15); nz('bandpass', 1500, 3200, 1.6, .01, .2, .12, 0, .2); },
    groundslam: (d = 1) => { nz('lowpass', 900, 60, .6, .03, .55, 2.8, r(-.5, .5), .9, d); nz('lowpass', 260, 40, .8, .2, .7, 3.4, 0, .6, d + .15); for (let i = 0; i < 4; i++) nz('bandpass', r(300, 900), 120, .8, .01, .22, .5, r(-.6, .6), .8, d + i * r(.08, .2)); },
    ready: () => { tone('sine', 880, 884, .002, .035, .1, 0, .2); }, flow: n => { const f = [293.7, 349.2, 392, 440, 523.3][n - 1] || 523.3; tone('triangle', f * 2, f * 2, .003, .05, .35, 0, .7); },
    kick: () => { nz('lowpass', 800, 90, .9, .001, .8, .14, 0, .2); tone('sine', 150, 45, .002, .7, .14, 0, .1); }, step2: () => { nz('bandpass', 900, 350, .8, .004, .16, .09, r(-.3, .3), .1); nz('highpass', 3500, 5200, .7, .01, .04, .12, r(-.3, .3), .1); },
    bow: (f, p, d, pan) => { tone('sawtooth', f, f * 1.002, .02, p, d, pan, .5); tone('sawtooth', f * 1.004, f, .02, p * .7, d, -pan, .5); }, brass: (f, p, d) => { for (const [m, a] of [[1, 1], [1.5, .6], [2, .45]]) tone('sawtooth', f * m * .985, f * m, .09, p * a, d, 0, .8); },
    snare: p => { nz('bandpass', 1900, 900, .8, .001, p, .13, 0, .3); tone('triangle', 210, 130, .002, p * .5, .08, 0, .1); },
  });
  // battle music in layers: drums first, then running strings, then brass as the fight gets lastprayer
  const LINE = [[0, 0, 7, 0, 3, 0, 7, 3], [0, 0, 7, 0, 3, 5, 7, 8], [-4, -4, 3, -4, 0, -4, 3, 0], [-2, -2, 5, -2, 2, -2, 5, 7]], ROOT = 146.8, hz = n => ROOT * Math.pow(2, n / 12);
  const PAT = [1, 0, .35, 0, .7, 0, 0, .4, 1, 0, .3, .35, .75, 0, .45, .3];
  window.Sound = {
    start, mix,
    preview(name) {
      if (!C || muted) return;
      channel = name;
      try {
        if (name === 'music') S.brass(146.8, .035, .65);
        else if (name === 'ambience') S.owl();
        else S.loot(2);
      } finally { channel = 'effects'; }
    },
    on: () => !!C, play(n, ...a) { if (C && C.state === 'running' && !muted) try { S[n](...a); } catch (e) {} },
    heat(v) { wantHeat = v; }, mute(v) { muted = v; mix({}); }, muted: () => muted,
    muffle(v) { if (C) duck.frequency.setTargetAtTime(v ? 420 : 18000, now(), v ? .03 : .22); },
    sleep(v) { if (C) v ? C.suspend() : C.resume(); },
    rage(v) { rage = v; }, tick(dt, low) { if (!C || C.state !== 'running') return; heat += (wantHeat - heat) * Math.min(1, dt * 1.6); droneG.gain.value = .05 + heat * .2; drone.frequency.value = 170 + heat * 560; wind.gain.value = .075 - heat * .035;
      const t = now(); if (t > next) { if (heat > .25) { channel = 'music'; const p = PAT[step % 16]; if (p) S.taiko(p * heat * .5, step % 16 === 0 ? 48 : 60); if (step % 2 && heat > .6) S.tick(.05);
          if (heat > .55) { const bar = (step >> 4) % 4, n = LINE[bar][(step >> 1) % 8]; if (step % 2 === 0 || step % 16 > 11) S.bow(hz(n), .02 * heat, .13, .35); if (step % 16 === 8) S.snare(.2 * heat); if (rage > .3 && step % 16 === 0) S.brass(hz([0, 0, -4, -2][bar]) / 2, .035 * rage, 1.6); if (rage > .6 && step % 4 === 2) S.snare(.09 * rage); } channel = 'effects'; } step++; next = Math.max(next + .142 - rage * .012, t); }
      if (low && t > beatNext) { S.heart(); beatNext = t + .82; } if (heat < .1 && Math.random() < dt * .05) { channel = 'ambience'; S.owl(); channel = 'effects'; } },
  };
})();
