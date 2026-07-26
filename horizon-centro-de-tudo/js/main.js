/* ============================================================
   MAIN — inicialização, laço principal e redimensionamento.
   O jogo desenha em resolução lógica 960x540 e escala para a
   tela real (resolução adaptável para celulares).
   ============================================================ */
(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var scale = 1, offX = 0, offY = 0;
  var last = 0, timeAcc = 0;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);   // limita DPR (desempenho)
    if (SaveSys.data.settings.quality === 'low') dpr = 1;
    var w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    // escala mantendo proporção 16:9 com barras se necessário
    scale = Math.min(canvas.width / CFG.VW, canvas.height / CFG.VH);
    offX = (canvas.width - CFG.VW * scale) / 2;
    offY = (canvas.height - CFG.VH * scale) / 2;
  }

  /* converte coordenadas de tela (clientX/Y) para lógicas */
  function toLogical(cx, cy) {
    var rect = canvas.getBoundingClientRect();
    var px = (cx - rect.left) * (canvas.width / rect.width);
    var py = (cy - rect.top) * (canvas.height / rect.height);
    return { x: (px - offX) / scale, y: (py - offY) / scale };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, 0.05);   // trava dt (evita saltos)
    last = now;
    timeAcc += dt;

    Game.update(dt);

    // limpa e aplica a transformação da resolução lógica
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offX, offY);

    // recorta a área lógica
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CFG.VW, CFG.VH);
    ctx.clip();

    Game.draw(ctx, dt, timeAcc);

    ctx.restore();
    Input.endFrame();
  }

  /* ---------- boot ---------- */
  SaveSys.load();
  I18N.setLang(SaveSys.data.settings.language);
  AudioSys.setVolumes(SaveSys.data.settings.musicVol, SaveSys.data.settings.sfxVol);
  Projectiles.init();
  Input.bind(canvas, toLogical);

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  resize();

  // pausa automática ao perder o foco (economia de bateria)
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) Game.pause();
  });

  requestAnimationFrame(function (now) { last = now; requestAnimationFrame(frame); });
})();
