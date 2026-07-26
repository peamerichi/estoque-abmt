/* ============================================================
   EFFECTS — partículas, textos flutuantes, tremor de tela.
   O limite de partículas depende da qualidade gráfica escolhida.
   ============================================================ */
var FX = (function () {
  var parts = [];       // partículas
  var texts = [];       // textos flutuantes no mundo
  var toasts = [];      // avisos de HUD (fixos na tela)
  var shake = { t: 0, mag: 0 };
  var flash = { t: 0, color: null };

  function cap() { return CFG.PARTICLE_CAP[SaveSys.data.settings.quality] || 140; }

  function burst(x, y, opts) {
    opts = opts || {};
    var n = Math.min(opts.n || 10, 40);
    for (var i = 0; i < n; i++) {
      if (parts.length >= cap()) parts.shift();
      var a = opts.angle !== undefined ? opts.angle + U.rnd(-0.6, 0.6) : U.rnd(0, Math.PI * 2);
      var sp = U.rnd(opts.spMin || 40, opts.spMax || 220);
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0),
        life: U.rnd(0.25, opts.life || 0.6),
        t: 0,
        size: U.rnd(1.5, opts.size || 4),
        color: opts.colors ? U.pick(opts.colors) : (opts.color || '#ffd66e'),
        grav: opts.grav !== undefined ? opts.grav : 500,
        glow: !!opts.glow
      });
    }
  }

  function sparks(x, y, color) { burst(x, y, { n: 8, color: color || '#ffe9a8', spMax: 260, life: 0.4, glow: true }); }
  function explosion(x, y, big) {
    burst(x, y, { n: big ? 26 : 14, colors: ['#ff9d5c', '#ffd66e', '#ff6b4a', '#c9d6e6'], spMax: big ? 320 : 220, life: 0.7, up: 60, glow: true });
    addShake(big ? 10 : 5, big ? 0.5 : 0.25);
  }
  function smoke(x, y) { burst(x, y, { n: 5, colors: ['#5a6a7a', '#7d8da0'], spMin: 10, spMax: 60, grav: -80, life: 0.9, size: 6 }); }

  function text(x, y, str, color) {
    texts.push({ x: x, y: y, str: str, color: color || '#fff', t: 0, life: 0.9 });
  }

  function toast(str, dur) {
    toasts.push({ str: str, t: 0, life: dur || 2.6 });
    if (toasts.length > 3) toasts.shift();
  }

  function addShake(mag, dur) {
    if (SaveSys.data.settings.quality === 'low') mag *= 0.5;
    shake.mag = Math.max(shake.mag, mag);
    shake.t = Math.max(shake.t, dur);
  }

  function screenFlash(color, dur) { flash.color = color; flash.t = dur || 0.15; flash.max = flash.t; }

  function update(dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = texts.length - 1; i >= 0; i--) {
      texts[i].t += dt; texts[i].y -= 40 * dt;
      if (texts[i].t >= texts[i].life) texts.splice(i, 1);
    }
    for (i = toasts.length - 1; i >= 0; i--) {
      toasts[i].t += dt;
      if (toasts[i].t >= toasts[i].life) toasts.splice(i, 1);
    }
    if (shake.t > 0) shake.t -= dt;
    if (flash.t > 0) flash.t -= dt;
  }

  function shakeOffset() {
    if (shake.t <= 0) return { x: 0, y: 0 };
    return { x: U.rnd(-shake.mag, shake.mag), y: U.rnd(-shake.mag, shake.mag) };
  }

  /* desenha partículas e textos no espaço do mundo (camera já aplicada) */
  function drawWorld(ctx) {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var a = 1 - p.t / p.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.glow && SaveSys.data.settings.quality !== 'low') {
        ctx.shadowColor = p.color; ctx.shadowBlur = 8;
      }
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px sans-serif';
    for (i = 0; i < texts.length; i++) {
      var t = texts[i];
      ctx.globalAlpha = 1 - t.t / t.life;
      ctx.fillStyle = '#000'; ctx.fillText(t.str, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  /* avisos fixos na tela (depois da camera) */
  function drawHUD(ctx) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px sans-serif';
    for (var i = 0; i < toasts.length; i++) {
      var t = toasts[i];
      var a = Math.min(1, t.t * 4, (t.life - t.t) * 2);
      var y = 120 + i * 26;
      ctx.globalAlpha = a * 0.75;
      var w = ctx.measureText(t.str).width + 24;
      ctx.fillStyle = '#0a1626';
      ctx.fillRect(CFG.VW / 2 - w / 2, y - 15, w, 24);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillText(t.str, CFG.VW / 2, y + 2);
    }
    if (flash.t > 0 && flash.color) {
      ctx.globalAlpha = (flash.t / flash.max) * 0.4;
      ctx.fillStyle = flash.color;
      ctx.fillRect(0, 0, CFG.VW, CFG.VH);
    }
    ctx.globalAlpha = 1;
  }

  function clear() { parts.length = 0; texts.length = 0; toasts.length = 0; shake.t = 0; flash.t = 0; }

  return {
    burst: burst, sparks: sparks, explosion: explosion, smoke: smoke,
    text: text, toast: toast, addShake: addShake, screenFlash: screenFlash,
    update: update, drawWorld: drawWorld, drawHUD: drawHUD,
    shakeOffset: shakeOffset, clear: clear
  };
})();
