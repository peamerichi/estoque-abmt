/* ============================================================
   UI — menus, HUD, inventário e telas do jogo.
   Botões em "modo imediato": desenhados e testados a cada frame
   contra os cliques registrados pelo Input.
   ============================================================ */
var UI = (function () {
  var sliderDrags = {};      // pointerId -> {id, x, w}
  var sliderRects = {};      // id -> rect (registrado a cada frame)
  var confirmBox = null;     // {text, onYes}

  /* ---------- primitivas ---------- */
  function clicked(x, y, w, h) {
    for (var i = 0; i < Input.clicks.length; i++) {
      var c = Input.clicks[i];
      if (c.used) continue;
      if (c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h) {
        c.used = true;
        return c;
      }
    }
    return null;
  }

  function button(ctx, label, x, y, w, h, opts) {
    opts = opts || {};
    var c = !opts.disabled && clicked(x, y, w, h);
    ctx.save();
    var grad = ctx.createLinearGradient(x, y, x, y + h);
    if (opts.primary) {
      grad.addColorStop(0, '#3da9fc'); grad.addColorStop(1, '#2a6bd4');
    } else if (opts.danger) {
      grad.addColorStop(0, '#8a3a4a'); grad.addColorStop(1, '#6a2a38');
    } else {
      grad.addColorStop(0, '#26364f'); grad.addColorStop(1, '#1a2638');
    }
    ctx.fillStyle = grad;
    ctx.globalAlpha = opts.disabled ? 0.4 : 1;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = opts.primary ? '#7cc4ff' : '#3a5578';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold ' + (opts.fontSize || 17) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    if (c) AudioSys.sfx('ui');
    return !!c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function slider(ctx, id, x, y, w, value, label) {
    sliderRects[id] = { x: x, y: y - 14, w: w, h: 32 };
    ctx.fillStyle = '#9fb4cc';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x, y - 20);
    // trilho
    ctx.fillStyle = '#1a2638';
    roundRect(ctx, x, y - 4, w, 8, 4); ctx.fill();
    ctx.fillStyle = '#3da9fc';
    roundRect(ctx, x, y - 4, Math.max(8, w * value), 8, 4); ctx.fill();
    // botão
    ctx.beginPath();
    ctx.arc(x + w * value, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#eaf6ff'; ctx.fill();

    // início do arrasto
    var c = clicked(x - 12, y - 18, w + 24, 36);
    if (c && c.id !== undefined) {
      sliderDrags[c.id] = { id: id, x: x, w: w };
      value = U.clamp((c.x - x) / w, 0, 1);
    }
    // valor atualizado por arrasto ativo
    if (sliderRects[id].dragValue !== undefined) {
      value = sliderRects[id].dragValue;
      delete sliderRects[id].dragValue;
    }
    return value;
  }

  function pointerDrag(x, y, pid) {
    var d = sliderDrags[pid];
    if (d && sliderRects[d.id]) {
      sliderRects[d.id].dragValue = U.clamp((x - d.x) / d.w, 0, 1);
    }
  }
  function pointerUp(pid) { delete sliderDrags[pid]; }

  function choice(ctx, x, y, w, options, current, labelFn) {
    // seletor <  valor  >
    var h = 36;
    var idx = options.indexOf(current);
    if (idx < 0) idx = 0;
    if (button(ctx, '<', x, y, 36, h, { fontSize: 15 })) idx = (idx + options.length - 1) % options.length;
    if (button(ctx, '>', x + w - 36, y, 36, h, { fontSize: 15 })) idx = (idx + 1) % options.length;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(labelFn(options[idx]), x + w / 2, y + h / 2);
    return options[idx];
  }

  function panel(ctx, x, y, w, h, title) {
    ctx.fillStyle = 'rgba(8,14,26,0.92)';
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = '#31517a'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 14); ctx.stroke();
    if (title) {
      ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(title, x + w / 2, y + 40);
    }
  }

  function dim(ctx, a) {
    ctx.fillStyle = 'rgba(3,6,12,' + (a || 0.6) + ')';
    ctx.fillRect(0, 0, CFG.VW, CFG.VH);
  }

  /* ---------- caixa de confirmação ---------- */
  function confirm(text, onYes) { confirmBox = { text: text, onYes: onYes }; }

  function drawConfirm(ctx) {
    if (!confirmBox) return false;
    dim(ctx, 0.7);
    panel(ctx, CFG.VW / 2 - 220, CFG.VH / 2 - 90, 440, 180);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    Story.wrapText(ctx, confirmBox.text, CFG.VW / 2, CFG.VH / 2 - 40, 380, 22);
    if (button(ctx, I18N.t('yes'), CFG.VW / 2 - 170, CFG.VH / 2 + 20, 150, 44, { danger: true })) {
      var cb = confirmBox.onYes; confirmBox = null; cb();
    }
    if (button(ctx, I18N.t('no'), CFG.VW / 2 + 20, CFG.VH / 2 + 20, 150, 44, { primary: true })) {
      confirmBox = null;
    }
    return true;
  }

  /* ================= MENU PRINCIPAL ================= */
  var menuT = 0;
  function drawMenu(ctx, dt) {
    menuT += dt;
    drawMenuBackdrop(ctx, menuT);

    // título
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf6ff';
    ctx.shadowColor = '#3da9fc'; ctx.shadowBlur = 24;
    ctx.font = 'bold 74px sans-serif';
    ctx.fillText(I18N.t('title'), CFG.VW / 2, 130);
    ctx.shadowBlur = 0;
    ctx.font = '22px Georgia, serif';
    ctx.fillStyle = '#7cc4ff';
    ctx.fillText('— ' + I18N.t('subtitle') + ' —', CFG.VW / 2, 165);

    var bw = 280, bx = CFG.VW / 2 - bw / 2, by = 210, bh = 46, gap = 56;
    var hasSave = SaveSys.hasSave();

    if (button(ctx, I18N.t('play'), bx, by, bw, bh, { primary: !hasSave })) {
      if (hasSave) {
        confirm(I18N.t('newGameWarn'), function () { Game.newGame(); });
      } else Game.newGame();
    }
    if (button(ctx, I18N.t('continue_'), bx, by + gap, bw, bh, { primary: hasSave, disabled: !hasSave })) {
      Game.continueGame();
    }
    if (button(ctx, I18N.t('selectLevel'), bx, by + gap * 2, bw, bh)) Game.setState('levelselect');
    if (button(ctx, I18N.t('settings'), bx, by + gap * 3, bw, bh)) Game.openSettings('menu');
    if (button(ctx, I18N.t('credits'), bx, by + gap * 4, bw, bh)) Game.setState('credits');

    ctx.fillStyle = 'rgba(160,190,220,0.5)';
    ctx.font = '12px sans-serif';
    ctx.fillText('v1.0', CFG.VW / 2, CFG.VH - 16);
    drawConfirm(ctx);
  }

  function drawMenuBackdrop(ctx, t) {
    var g = ctx.createLinearGradient(0, 0, 0, CFG.VH);
    g.addColorStop(0, '#0a1020'); g.addColorStop(0.7, '#1a2a45'); g.addColorStop(1, '#2a3a55');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CFG.VW, CFG.VH);
    // estrelas
    for (var i = 0; i < 40; i++) {
      var sx = (i * 173.7) % CFG.VW;
      var sy = (i * 97.3) % (CFG.VH * 0.6);
      ctx.globalAlpha = 0.3 + Math.sin(t * 2 + i) * 0.25;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // silhueta da fortaleza no horizonte
    ctx.fillStyle = '#101828';
    ctx.fillRect(0, CFG.VH - 110, CFG.VW, 110);
    ctx.fillRect(CFG.VW * 0.62, CFG.VH - 240, 90, 240);
    ctx.fillRect(CFG.VW * 0.70, CFG.VH - 300, 60, 300);
    ctx.fillRect(CFG.VW * 0.76, CFG.VH - 210, 80, 210);
    // luz vermelha piscando na torre
    ctx.globalAlpha = 0.5 + Math.sin(t * 3) * 0.5;
    ctx.fillStyle = '#ff3050';
    ctx.beginPath(); ctx.arc(CFG.VW * 0.70 + 30, CFG.VH - 305, 4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  /* ================= SELEÇÃO DE FASE ================= */
  function drawLevelSelect(ctx) {
    drawMenuBackdrop(ctx, menuT);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(I18N.t('selectLevel'), CFG.VW / 2, 70);

    var d = SaveSys.data;
    var cw = 156, ch = 190, gap = 22;
    var total = 5 * cw + 4 * gap;
    var x0 = CFG.VW / 2 - total / 2;
    for (var i = 0; i < 5; i++) {
      var x = x0 + i * (cw + gap), y = 120;
      var lockedLv = (i + 1) > d.unlocked;
      var def = LEVELS[i];
      ctx.save();
      if (lockedLv) ctx.globalAlpha = 0.45;
      // cartão
      var th = Scenery.THEMES[def.theme];
      var g = ctx.createLinearGradient(x, y, x, y + ch);
      g.addColorStop(0, th.sky[1]); g.addColorStop(1, th.sky[0]);
      roundRect(ctx, x, y, cw, ch, 12);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = d.completed[i] ? '#4cd964' : '#3a5578';
      ctx.lineWidth = 2.5;
      roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();
      // número e nome
      ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), x + cw / 2, y + 74);
      ctx.font = 'bold 13px sans-serif';
      Story.wrapText(ctx, I18N.t(def.nameKey), x + cw / 2, y + 108, cw - 16, 16);
      if (d.completed[i]) {
        ctx.fillStyle = '#4cd964';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('✓', x + cw - 20, y + 28);
      }
      if (lockedLv) {
        ctx.fillStyle = '#ffd66e';
        ctx.font = '13px sans-serif';
        ctx.fillText('🔒 ' + I18N.t('locked'), x + cw / 2, y + ch - 18);
      } else {
        if (button(ctx, I18N.t('play'), x + 18, y + ch - 48, cw - 36, 34, { primary: true, fontSize: 14 })) {
          Game.startLevel(i + 1);
        }
      }
      ctx.restore();
    }
    if (button(ctx, I18N.t('back'), CFG.VW / 2 - 90, CFG.VH - 90, 180, 44)) Game.setState('menu');
  }

  /* ================= CONFIGURAÇÕES ================= */
  function drawSettings(ctx) {
    drawMenuBackdrop(ctx, menuT);
    var s = SaveSys.data.settings;
    panel(ctx, CFG.VW / 2 - 260, 40, 520, 460, I18N.t('settings'));
    var x = CFG.VW / 2 - 200, w = 400, y = 110;

    var mv = slider(ctx, 'music', x, y, w, s.musicVol, I18N.t('musicVol'));
    if (mv !== s.musicVol) { s.musicVol = mv; AudioSys.setVolumes(s.musicVol, s.sfxVol); }
    y += 62;
    var sv = slider(ctx, 'sfx', x, y, w, s.sfxVol, I18N.t('sfxVol'));
    if (sv !== s.sfxVol) { s.sfxVol = sv; AudioSys.setVolumes(s.musicVol, s.sfxVol); }
    y += 52;

    ctx.fillStyle = '#9fb4cc'; ctx.font = '14px sans-serif'; ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(I18N.t('vibration'), x, y + 12);
    if (button(ctx, s.vibration ? I18N.t('on') : I18N.t('off'), x + w - 130, y - 6, 130, 36, { primary: s.vibration, fontSize: 14 })) {
      s.vibration = !s.vibration;
    }
    y += 52;

    ctx.fillStyle = '#9fb4cc'; ctx.textAlign = 'left';
    ctx.fillText(I18N.t('controlSize'), x, y + 12);
    s.controlSize = choice(ctx, x + w - 210, y - 6, 210, ['small', 'medium', 'large'], s.controlSize,
      function (v) { return I18N.t(v === 'small' ? 'small' : v === 'large' ? 'large' : 'medium'); });
    y += 52;

    ctx.fillStyle = '#9fb4cc'; ctx.textAlign = 'left';
    ctx.fillText(I18N.t('quality'), x, y + 12);
    s.quality = choice(ctx, x + w - 210, y - 6, 210, ['low', 'mid', 'high'], s.quality,
      function (v) { return I18N.t(v === 'low' ? 'low' : v === 'high' ? 'high' : 'mid'); });
    y += 52;

    ctx.fillStyle = '#9fb4cc'; ctx.textAlign = 'left';
    ctx.fillText(I18N.t('language'), x, y + 12);
    ctx.fillStyle = '#eaf6ff'; ctx.textAlign = 'right'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Português (BR)', x + w, y + 12);
    y += 46;

    if (button(ctx, I18N.t('resetSave'), x, y, 200, 38, { danger: true, fontSize: 14 })) {
      confirm(I18N.t('resetConfirm'), function () { SaveSys.reset(); });
    }
    if (button(ctx, I18N.t('back'), x + w - 180, y, 180, 38, { primary: true, fontSize: 14 })) {
      SaveSys.save();
      Game.closeSettings();
    }
    drawConfirm(ctx);
  }

  /* ================= CRÉDITOS ================= */
  function drawCredits(ctx) {
    drawMenuBackdrop(ctx, menuT);
    var lines = I18N.t('creditsText');
    ctx.textAlign = 'center';
    for (var i = 0; i < lines.length; i++) {
      ctx.fillStyle = i === 0 ? '#7cc4ff' : '#e8f4ff';
      ctx.font = i === 0 ? 'bold 26px sans-serif' : '17px Georgia, serif';
      ctx.fillText(lines[i], CFG.VW / 2, 110 + i * 34);
    }
    if (button(ctx, I18N.t('back'), CFG.VW / 2 - 90, CFG.VH - 80, 180, 44)) Game.setState('menu');
  }

  /* ================= HUD (durante a partida) ================= */
  function drawHUD(ctx, world) {
    var pl = world.player;
    var d = SaveSys.data;

    // ---- barra de escudo ----
    var bx = 16, by = 14, bw = 220, bh = 20;
    ctx.fillStyle = 'rgba(6,12,24,0.7)';
    roundRect(ctx, bx - 4, by - 4, bw + 8, bh + 8, 8); ctx.fill();
    ctx.fillStyle = '#122236';
    roundRect(ctx, bx, by, bw, bh, 6); ctx.fill();
    var ratio = U.clamp(pl.shield / pl.maxShield, 0, 1);
    var barGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
    barGrad.addColorStop(0, ratio > 0.35 ? '#39d7f5' : '#ff6b4a');
    barGrad.addColorStop(1, ratio > 0.35 ? '#3da9fc' : '#d84c4c');
    ctx.fillStyle = barGrad;
    roundRect(ctx, bx, by, Math.max(bw * ratio, 6), bh, 6); ctx.fill();
    // divisões
    ctx.strokeStyle = 'rgba(10,20,40,0.6)'; ctx.lineWidth = 1;
    for (var i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(bx + bw / 4 * i, by + 2); ctx.lineTo(bx + bw / 4 * i, by + bh - 2); ctx.stroke();
    }
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('⬡ ' + Math.ceil(pl.shield), bx + 8, by + bh / 2 + 1);

    // ---- arma equipada + munição ----
    var wdef = CFG.WEAPONS[pl.weapon];
    ctx.fillStyle = 'rgba(6,12,24,0.7)';
    roundRect(ctx, 12, 46, 168, 44, 8); ctx.fill();
    ctx.strokeStyle = CFG.RARITY[wdef.rarity].color; ctx.lineWidth = 2;
    roundRect(ctx, 16, 50, 36, 36, 6); ctx.stroke();
    Weapons.drawIcon(ctx, pl.weapon, 34, 68, 28);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(I18N.t(wdef.nameKey), 60, 62);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#9fb4cc';
    if (wdef.ammo) {
      var ammoN = d.ammo[wdef.ammo] || 0;
      ctx.fillStyle = ammoN === 0 ? '#ff6b4a' : '#9fb4cc';
      ctx.fillText('● ' + ammoN, 60, 79);
    } else if (wdef.charge) {
      ctx.fillText('∞  (segure p/ carregar)', 60, 79);
    } else {
      ctx.fillText('∞', 60, 79);
    }
    // indicador de carga do arco
    if (pl.charging && wdef.charge) {
      var cRatio = U.clamp(pl.chargeT / wdef.chargeMax, 0, 1);
      ctx.fillStyle = '#122236';
      roundRect(ctx, U.cx(pl) - world.camera.x - 20, pl.y - world.camera.y - 16, 40, 6, 3); ctx.fill();
      ctx.fillStyle = cRatio >= 1 ? '#9ef0ff' : '#ffd66e';
      roundRect(ctx, U.cx(pl) - world.camera.x - 20, pl.y - world.camera.y - 16, 40 * cRatio, 6, 3); ctx.fill();
    }

    // ---- recursos ----
    ctx.fillStyle = 'rgba(6,12,24,0.7)';
    roundRect(ctx, 12, 96, 168, 26, 8); ctx.fill();
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#ffd66e';
    ctx.fillText('◉ ' + d.coins, 22, 109);
    ctx.fillStyle = '#8fa3b8';
    ctx.fillText('⚙ ' + d.scrap, 88, 109);
    ctx.fillStyle = '#6ee7ff';
    ctx.fillText('⬡ ' + d.shieldCells, 140, 109);

    // ---- objetivo ----
    ctx.textAlign = 'center';
    ctx.font = '12px sans-serif';
    ctx.fillStyle = 'rgba(200,225,255,0.75)';
    ctx.fillText(I18N.t(world.def.objKey), CFG.VW / 2, 20);

    // ---- botões de pausa/inventário ----
    ctx.textBaseline = 'alphabetic';
    if (button(ctx, 'II', CFG.VW - 54, 12, 42, 38, { fontSize: 15 })) Game.pause();
    if (button(ctx, '🎒', CFG.VW - 104, 12, 42, 38, { fontSize: 15 })) Game.toggleInventory();
  }

  /* ---------- barra do chefe ---------- */
  function drawBossBar(ctx, boss) {
    var bw = 460, bx = CFG.VW / 2 - bw / 2, by = CFG.VH - 46;
    ctx.fillStyle = 'rgba(6,12,24,0.75)';
    roundRect(ctx, bx - 6, by - 22, bw + 12, 44, 8); ctx.fill();
    ctx.fillStyle = '#ffb3c0';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(I18N.t(boss.nameKey), CFG.VW / 2, by - 6);
    ctx.fillStyle = '#2a1520';
    roundRect(ctx, bx, by, bw, 14, 6); ctx.fill();
    var r = U.clamp(boss.hp / boss.maxHp, 0, 1);
    var g = ctx.createLinearGradient(bx, by, bx + bw, by);
    g.addColorStop(0, '#ff4a6a'); g.addColorStop(1, '#c22a4a');
    ctx.fillStyle = g;
    roundRect(ctx, bx, by, Math.max(bw * r, 4), 14, 6); ctx.fill();
    // marcadores de fase da Serah
    if (boss.type === 'serah') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(bx + bw * 0.66 - 1, by, 2, 14);
      ctx.fillRect(bx + bw * 0.33 - 1, by, 2, 14);
    }
  }

  /* ================= PAUSA ================= */
  function drawPause(ctx) {
    dim(ctx, 0.65);
    panel(ctx, CFG.VW / 2 - 180, 90, 360, 340, I18N.t('paused'));
    var bx = CFG.VW / 2 - 130, bw = 260;
    if (button(ctx, I18N.t('resume'), bx, 150, bw, 46, { primary: true })) Game.resume();
    if (button(ctx, I18N.t('settings'), bx, 208, bw, 46)) Game.openSettings('paused');
    if (button(ctx, I18N.t('restart'), bx, 266, bw, 46)) Game.restartLevel();
    if (button(ctx, I18N.t('toMenu'), bx, 324, bw, 46, { danger: true })) Game.quitToMenu();
  }

  /* ================= DERROTA ================= */
  function drawDefeat(ctx) {
    dim(ctx, 0.75);
    ctx.fillStyle = '#ff6b4a';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(I18N.t('defeat'), CFG.VW / 2, 190);
    ctx.fillStyle = '#9fb4cc';
    ctx.font = '15px sans-serif';
    ctx.fillText(I18N.t('defeatHint'), CFG.VW / 2, 226);
    if (button(ctx, I18N.t('tryAgain'), CFG.VW / 2 - 130, 280, 260, 48, { primary: true })) Game.respawn();
    if (button(ctx, I18N.t('toMenu'), CFG.VW / 2 - 130, 344, 260, 48)) Game.quitToMenu();
  }

  /* ================= VITÓRIA ================= */
  function drawVictory(ctx, world) {
    dim(ctx, 0.75);
    panel(ctx, CFG.VW / 2 - 230, 60, 460, 400, I18N.t('victory'));
    var st = world.stats;
    var rows = [
      [I18N.t('stageTime'), U.fmtTime(st.time)],
      [I18N.t('enemiesDown'), String(st.kills)],
      [I18N.t('cratesFound'), st.crates + ' / ' + st.cratesTotal],
      [I18N.t('itemsGot'), String(st.items)]
    ];
    ctx.font = '17px sans-serif';
    for (var i = 0; i < rows.length; i++) {
      var y = 130 + i * 44;
      ctx.textAlign = 'left'; ctx.fillStyle = '#9fb4cc';
      ctx.fillText(rows[i][0], CFG.VW / 2 - 180, y);
      ctx.textAlign = 'right'; ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(rows[i][1], CFG.VW / 2 + 180, y);
      ctx.font = '17px sans-serif';
    }
    if (button(ctx, I18N.t('continue_'), CFG.VW / 2 - 130, 340, 260, 50, { primary: true })) Game.nextAfterVictory();
    if (button(ctx, I18N.t('toMenu'), CFG.VW / 2 - 130, 400, 260, 44)) Game.quitToMenu();
  }

  /* ================= INVENTÁRIO ================= */
  function drawInventory(ctx, world) {
    dim(ctx, 0.7);
    panel(ctx, 60, 30, CFG.VW - 120, CFG.VH - 60, I18N.t('inventory'));
    var d = SaveSys.data;
    var pl = world.player;

    // fechar
    if (button(ctx, '✕', CFG.VW - 120, 44, 44, 38, { fontSize: 16 })) Game.toggleInventory();

    // ----- armas -----
    var owned = CFG.WEAPON_ORDER.filter(function (id) { return d.weapons.indexOf(id) >= 0; });
    var cw = 190, chh = 210, gap = 16;
    var x0 = CFG.VW / 2 - (owned.length * cw + (owned.length - 1) * gap) / 2;
    for (var i = 0; i < owned.length; i++) {
      var id = owned[i];
      var w = CFG.WEAPONS[id];
      var r = CFG.RARITY[w.rarity];
      var x = x0 + i * (cw + gap), y = 78;
      var isEq = pl.weapon === id;
      ctx.fillStyle = 'rgba(16,26,44,0.9)';
      roundRect(ctx, x, y, cw, chh, 10); ctx.fill();
      ctx.strokeStyle = isEq ? '#7cc4ff' : r.color;
      ctx.lineWidth = isEq ? 3 : 2;
      roundRect(ctx, x, y, cw, chh, 10); ctx.stroke();

      Weapons.drawIcon(ctx, id, x + cw / 2, y + 34, 40);
      ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(I18N.t(w.nameKey), x + cw / 2, y + 72);
      ctx.fillStyle = r.color;
      ctx.font = '11px sans-serif';
      ctx.fillText(I18N.t(r.key).toUpperCase(), x + cw / 2, y + 88);

      // barras comparativas: dano, velocidade, alcance
      var stats = [
        [I18N.t('damage'), w.dmg / 30],
        [I18N.t('speed'), 1 - U.clamp((w.cd - 0.2) / 0.6, 0, 1)],
        [I18N.t('range'), w.type === 'melee' ? w.range / 200 : w.range / 700]
      ];
      for (var s2 = 0; s2 < 3; s2++) {
        var sy = y + 104 + s2 * 22;
        ctx.fillStyle = '#9fb4cc'; ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(stats[s2][0], x + 12, sy);
        ctx.fillStyle = '#122236';
        roundRect(ctx, x + 12, sy + 3, cw - 24, 6, 3); ctx.fill();
        ctx.fillStyle = '#3da9fc';
        roundRect(ctx, x + 12, sy + 3, (cw - 24) * U.clamp(stats[s2][1], 0.08, 1), 6, 3); ctx.fill();
      }
      if (isEq) {
        ctx.fillStyle = '#7cc4ff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('✔ ' + I18N.t('equipped'), x + cw / 2, y + chh - 14);
      } else {
        if (button(ctx, I18N.t('equip'), x + 24, y + chh - 40, cw - 48, 30, { primary: true, fontSize: 13 })) {
          pl.weapon = id;
          pl.charging = false;
          AudioSys.sfx('swap');
        }
      }
    }

    // ----- recursos e itens -----
    var ry = 78 + chh + 24;
    ctx.textAlign = 'left'; ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#ffd66e';
    ctx.fillText('◉ ' + d.coins + '  ' + I18N.t('coins'), 100, ry + 12);
    ctx.fillStyle = '#8fa3b8';
    ctx.fillText('⚙ ' + d.scrap + '  ' + I18N.t('scrap'), 300, ry + 12);
    ctx.fillStyle = '#6ee7ff';
    ctx.fillText('⬡ ' + d.shieldCells + '  ' + I18N.t('shieldCells'), 470, ry + 12);
    ctx.fillStyle = '#ffd66e';
    ctx.fillText('● ' + (d.ammo.bullets || 0) + '  ' + I18N.t('ammo'), 740, ry + 12);

    if (button(ctx, I18N.t('useCell'), 100, ry + 32, 300, 42,
      { primary: d.shieldCells > 0 && pl.shield < pl.maxShield, disabled: d.shieldCells <= 0 || pl.shield >= pl.maxShield, fontSize: 14 })) {
      d.shieldCells--;
      pl.heal(40);
      AudioSys.sfx('pickup');
    }
  }

  return {
    button: button, panel: panel, dim: dim, roundRect: roundRect,
    confirm: confirm, drawConfirm: drawConfirm,
    drawMenu: drawMenu, drawLevelSelect: drawLevelSelect,
    drawSettings: drawSettings, drawCredits: drawCredits,
    drawHUD: drawHUD, drawBossBar: drawBossBar,
    drawPause: drawPause, drawDefeat: drawDefeat,
    drawVictory: drawVictory, drawInventory: drawInventory,
    pointerDrag: pointerDrag, pointerUp: pointerUp
  };
})();
