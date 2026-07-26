/* ============================================================
   AUDIO — efeitos sonoros e música procedurais (WebAudio).
   Sons temporários e originais, gerados por sintetizador.
   Para substituir por arquivos finais, troque as funções de
   AudioSys.sfx/music por reprodução de <audio> (ver README).
   ============================================================ */
var AudioSys = (function () {
  var ctx = null;
  var musicGain = null, sfxGain = null;
  var musicVol = 0.7, sfxVol = 0.9;
  var currentTrack = null;
  var seqTimer = null, seqStep = 0, seqNext = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      musicGain = ctx.createGain(); musicGain.gain.value = musicVol * 0.35; musicGain.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = sfxVol; sfxGain.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }

  function setVolumes(m, s) {
    musicVol = m; sfxVol = s;
    if (ctx) { musicGain.gain.value = m * 0.35; sfxGain.gain.value = s; }
  }

  /* ---------- síntese de um "beep" configurável ---------- */
  function tone(opts) {
    if (!ctx) return;
    var t = ctx.currentTime + (opts.delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = opts.type || 'square';
    o.frequency.setValueAtTime(opts.f0 || 440, t);
    if (opts.f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + (opts.dur || 0.15));
    var v = (opts.vol || 0.2);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (opts.dur || 0.15));
    o.connect(g); g.connect(opts.music ? musicGain : sfxGain);
    o.start(t); o.stop(t + (opts.dur || 0.15) + 0.02);
  }

  function noise(opts) {
    if (!ctx) return;
    var t = ctx.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.2;
    var buf = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * dur), ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = opts.filter || 'lowpass';
    f.frequency.value = opts.freq || 800;
    var g = ctx.createGain();
    g.gain.setValueAtTime(opts.vol || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t);
  }

  /* ---------- catálogo de efeitos ---------- */
  var SFX = {
    jump:      function () { tone({ type: 'square', f0: 300, f1: 620, dur: 0.14, vol: 0.12 }); },
    step:      function () { noise({ dur: 0.05, freq: 500, vol: 0.05 }); },
    shoot:     function () { tone({ type: 'square', f0: 900, f1: 220, dur: 0.1, vol: 0.14 }); noise({ dur: 0.06, freq: 2200, vol: 0.08, filter: 'highpass' }); },
    bow:       function () { tone({ type: 'sawtooth', f0: 500, f1: 900, dur: 0.16, vol: 0.1 }); },
    bowFull:   function () { tone({ type: 'sine', f0: 800, f1: 1400, dur: 0.1, vol: 0.1 }); },
    slash:     function () { noise({ dur: 0.12, freq: 3000, vol: 0.14, filter: 'bandpass' }); },
    laser:     function () { tone({ type: 'sawtooth', f0: 1400, f1: 300, dur: 0.25, vol: 0.14 }); },
    laserAim:  function () { tone({ type: 'sine', f0: 1200, f1: 1200, dur: 0.06, vol: 0.05 }); },
    hit:       function () { noise({ dur: 0.1, freq: 900, vol: 0.2 }); tone({ type: 'square', f0: 200, f1: 90, dur: 0.12, vol: 0.16 }); },
    hurt:      function () { tone({ type: 'sawtooth', f0: 260, f1: 80, dur: 0.25, vol: 0.22 }); },
    explode:   function () { noise({ dur: 0.45, freq: 400, vol: 0.3 }); tone({ type: 'square', f0: 120, f1: 40, dur: 0.4, vol: 0.2 }); },
    crate:     function () { tone({ type: 'triangle', f0: 400, f1: 700, dur: 0.12, vol: 0.16 }); tone({ type: 'triangle', f0: 700, f1: 1100, dur: 0.14, vol: 0.14, delay: 0.09 }); },
    coin:      function () { tone({ type: 'sine', f0: 1100, f1: 1500, dur: 0.1, vol: 0.12 }); tone({ type: 'sine', f0: 1500, f1: 1900, dur: 0.12, vol: 0.1, delay: 0.06 }); },
    pickup:    function () { tone({ type: 'sine', f0: 700, f1: 1200, dur: 0.14, vol: 0.13 }); },
    weapon:    function () { tone({ type: 'sine', f0: 500, f1: 900, dur: 0.15, vol: 0.14 }); tone({ type: 'sine', f0: 750, f1: 1200, dur: 0.2, vol: 0.14, delay: 0.1 }); tone({ type: 'sine', f0: 1000, f1: 1600, dur: 0.25, vol: 0.12, delay: 0.22 }); },
    ui:        function () { tone({ type: 'sine', f0: 600, f1: 800, dur: 0.07, vol: 0.1 }); },
    checkpoint:function () { tone({ type: 'sine', f0: 600, f1: 900, dur: 0.15, vol: 0.14 }); tone({ type: 'sine', f0: 900, f1: 1300, dur: 0.2, vol: 0.12, delay: 0.12 }); },
    defeat:    function () { tone({ type: 'sawtooth', f0: 300, f1: 60, dur: 0.8, vol: 0.2 }); },
    victory:   function () { [523, 659, 784, 1046].forEach(function (f, i) { tone({ type: 'triangle', f0: f, f1: f, dur: 0.25, vol: 0.14, delay: i * 0.14 }); }); },
    swap:      function () { tone({ type: 'square', f0: 500, f1: 700, dur: 0.08, vol: 0.1 }); },
    charge:    function () { tone({ type: 'sine', f0: 300, f1: 900, dur: 0.3, vol: 0.06 }); },
    stomp:     function () { noise({ dur: 0.3, freq: 200, vol: 0.3 }); },
    roar:      function () { tone({ type: 'sawtooth', f0: 150, f1: 60, dur: 0.6, vol: 0.2 }); noise({ dur: 0.5, freq: 300, vol: 0.15 }); }
  };

  /* ---------- música: sequenciador simples ----------
     Cada trilha tem: tempo (bpm), baixo e melodia (semitons, -1 = pausa) */
  var TRACKS = {
    menu:    { bpm: 92,  bass: [0, 0, -5, -5, -7, -7, -3, -3], lead: [12, -1, 15, -1, 12, 10, -1, 7], root: 110, type: 'triangle' },
    ruins:   { bpm: 104, bass: [0, 0, 3, 3, -2, -2, 5, 3],     lead: [12, -1, 12, 15, -1, 10, 12, -1], root: 98, type: 'square' },
    cargo:   { bpm: 112, bass: [0, -1, 0, 7, 5, -1, 5, 3],     lead: [-1, 12, 14, -1, 15, -1, 14, 12], root: 87, type: 'square' },
    forest:  { bpm: 96,  bass: [0, 0, -4, -4, 5, 5, 3, 3],     lead: [7, 10, 12, -1, 10, 7, -1, 5], root: 104, type: 'triangle' },
    sky:     { bpm: 120, bass: [0, 7, 0, 7, -2, 5, -2, 5],     lead: [12, -1, 16, -1, 19, 16, 12, -1], root: 110, type: 'sawtooth' },
    fortress:{ bpm: 100, bass: [0, 0, 1, 1, -2, -2, -4, -4],   lead: [12, -1, 13, 12, -1, 8, -1, 6], root: 82, type: 'sawtooth' },
    boss:    { bpm: 140, bass: [0, 0, 6, 6, 5, 5, 1, 1],       lead: [12, 13, 12, -1, 18, -1, 13, 12], root: 92, type: 'sawtooth' },
    final:   { bpm: 72,  bass: [0, -1, -5, -1, -7, -1, -3, -1],lead: [12, -1, -1, 10, -1, -1, 7, -1], root: 110, type: 'sine' }
  };

  function noteFreq(root, semi) { return root * Math.pow(2, semi / 12); }

  function schedule() {
    if (!ctx || !currentTrack) return;
    var tr = TRACKS[currentTrack];
    var stepDur = 60 / tr.bpm / 2;
    while (seqNext < ctx.currentTime + 0.4) {
      var i = seqStep % tr.bass.length;
      var b = tr.bass[i], l = tr.lead[i];
      if (b >= -60 && b !== -1) {
        tone({ type: 'triangle', f0: noteFreq(tr.root, b), f1: noteFreq(tr.root, b), dur: stepDur * 0.9, vol: 0.18, music: true, delay: seqNext - ctx.currentTime });
      }
      if (l !== -1) {
        tone({ type: tr.type, f0: noteFreq(tr.root * 2, l), f1: noteFreq(tr.root * 2, l), dur: stepDur * 0.65, vol: 0.09, music: true, delay: seqNext - ctx.currentTime });
      }
      seqNext += stepDur;
      seqStep++;
    }
  }

  function music(name) {
    if (name === currentTrack) return;
    currentTrack = name;
    seqStep = 0;
    if (seqTimer) { clearInterval(seqTimer); seqTimer = null; }
    if (!name || !ctx) return;
    seqNext = ctx.currentTime + 0.05;
    seqTimer = setInterval(schedule, 150);
  }

  return {
    init: ensure,
    sfx: function (name) { if (ensure() && SFX[name]) SFX[name](); },
    music: function (name) { if (ensure()) music(name); else currentTrack = name; },
    stopMusic: function () { music(null); },
    setVolumes: setVolumes,
    vibrate: function (ms) {
      try {
        if (SaveSys.data.settings.vibration && navigator.vibrate) navigator.vibrate(ms);
      } catch (e) { }
    }
  };
})();
