/* ============================================================
   STORY — sequências narrativas.
   Um "roteiro" é uma lista de linhas mostradas uma a uma
   (toque/clique avança; botão Pular disponível).
   A cena final inclui a figura misteriosa e o gancho do Horizon 2.
   ============================================================ */
var Story = (function () {
  var seq = null;        // {lines:[], i, onDone, mode}
  var fade = 0;

  function start(lines, onDone, mode) {
    seq = { lines: lines.slice(), i: 0, onDone: onDone, mode: mode || 'dialog', t: 0 };
  }

  function startKey(key, onDone, mode) {
    start(I18N.t(key), onDone, mode);
  }

  function advance() {
    if (!seq) return;
    seq.i++;
    AudioSys.sfx('ui');
    if (seq.i >= seq.lines.length) finish();
  }

  function skip() { finish(); }

  function finish() {
    var cb = seq && seq.onDone;
    seq = null;
    if (cb) cb();
  }

  function active() { return !!seq; }

  function update(dt) { if (seq) seq.t += dt; }

  function draw(ctx) {
    if (!seq) return;
    var line = seq.lines[seq.i];

    if (seq.mode === 'cinematic') {
      // fundo totalmente escuro (cena final)
      ctx.fillStyle = '#04060c';
      ctx.fillRect(0, 0, CFG.VW, CFG.VH);
      // silhueta misteriosa diante de uma tela
      if (seq.i === 0) {
        ctx.fillStyle = '#0d1420';
        ctx.fillRect(CFG.VW / 2 - 130, 120, 260, 150);
        ctx.strokeStyle = '#1e3050'; ctx.lineWidth = 3;
        ctx.strokeRect(CFG.VW / 2 - 130, 120, 260, 150);
        // "vídeo" de Serah derrotada na tela
        ctx.fillStyle = 'rgba(110,180,255,0.12)';
        ctx.fillRect(CFG.VW / 2 - 122, 128, 244, 134);
        ctx.fillStyle = '#e84a8a';
        ctx.fillRect(CFG.VW / 2 - 20, 210, 40, 6);
        // silhueta
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(CFG.VW / 2, 330, 46, 66, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(CFG.VW / 2, 252, 26, 0, Math.PI * 2);
        ctx.fill();
        // brilho dos olhos
        var blink = Math.sin(seq.t * 2) > -0.9 ? 1 : 0;
        if (blink) {
          ctx.fillStyle = '#ff3050';
          ctx.fillRect(CFG.VW / 2 - 12, 248, 8, 3);
          ctx.fillRect(CFG.VW / 2 + 4, 248, 8, 3);
        }
      }
      ctx.textAlign = 'center';
      ctx.font = '17px Georgia, serif';
      ctx.fillStyle = '#cfe8ff';
      wrapText(ctx, line, CFG.VW / 2, CFG.VH - 100, CFG.VW - 160, 24);
    } else {
      // caixa de diálogo sobre o jogo/menu
      ctx.fillStyle = 'rgba(4,8,16,0.82)';
      ctx.fillRect(0, 0, CFG.VW, CFG.VH);
      var boxY = CFG.VH - 190;
      ctx.fillStyle = 'rgba(14,22,38,0.95)';
      ctx.fillRect(70, boxY, CFG.VW - 140, 120);
      ctx.strokeStyle = '#31517a'; ctx.lineWidth = 2;
      ctx.strokeRect(70, boxY, CFG.VW - 140, 120);
      ctx.textAlign = 'left';
      ctx.font = '17px Georgia, serif';
      ctx.fillStyle = '#e8f4ff';
      wrapText(ctx, line, 95, boxY + 36, CFG.VW - 190, 25);
    }

    // indicadores
    ctx.textAlign = 'center';
    ctx.font = '13px sans-serif';
    ctx.globalAlpha = 0.5 + Math.sin(seq.t * 4) * 0.3;
    ctx.fillStyle = '#9fb4cc';
    ctx.fillText(I18N.t('touchToContinue'), CFG.VW / 2, CFG.VH - 26);
    ctx.globalAlpha = 1;
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    var words = String(text).split(' ');
    var line = '', yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line + words[i] + ' ';
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line.trim(), x, yy);
        line = words[i] + ' ';
        yy += lineH;
      } else line = test;
    }
    ctx.fillText(line.trim(), x, yy);
  }

  /* clique/toque: avança; área do canto = pular */
  function handleClick(x, y) {
    if (!seq) return false;
    if (x > CFG.VW - 130 && y < 50) skip();
    else advance();
    return true;
  }

  return {
    start: start, startKey: startKey, active: active,
    update: update, draw: draw, handleClick: handleClick,
    wrapText: wrapText
  };
})();
