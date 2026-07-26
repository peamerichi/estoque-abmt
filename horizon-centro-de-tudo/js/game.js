/* ============================================================
   GAME — máquina de estados e regras da partida.
   Estados: menu, levelselect, settings, credits, story,
   playing, paused, inventory, defeat, victory, finalmsg.
   ============================================================ */
var Game = (function () {
  var state = 'menu';
  var world = null;
  var currentLevel = 1;
  var settingsFrom = 'menu';       // para onde voltar ao fechar configurações
  var checkpoint = null;           // {x, y}
  var defeatDelay = 0;
  var finalMsgIndex = 0;
  var finalMsgT = 0;
  var pendingLevel = 0;

  /* ---------- navegação ---------- */
  function setState(s) { state = s; }

  function newGame() {
    SaveSys.reset();
    var d = SaveSys.data;
    d.story.introSeen = true;
    Story.start(I18N.t('story_intro'), function () { startLevel(1); });
    setState('story');
    AudioSys.music('final');
  }

  function continueGame() {
    var d = SaveSys.data;
    var lv = U.clamp(d.unlocked, 1, 5);
    startLevel(lv);
  }

  function startLevel(n) {
    currentLevel = n;
    var d = SaveSys.data;
    var def = LEVELS[n - 1];
    // história da fase (uma vez por save)
    if (!d.story.levelIntroSeen[n - 1]) {
      d.story.levelIntroSeen[n - 1] = true;
      SaveSys.save();
      Story.start(I18N.t('story_lv' + n), function () { beginLevel(def); });
      setState('story');
      AudioSys.music('final');
      return;
    }
    beginLevel(def);
  }

  function beginLevel(def) {
    Projectiles.init();
    FX.clear();
    world = LevelBuilder.build(def);
    checkpoint = { x: def.playerStart.x, y: def.playerStart.y };
    defeatDelay = 0;
    setState('playing');
    AudioSys.music(def.music);
    FX.toast(I18N.t(def.objKey), 3.5);
  }

  function restartLevel() { startLevelFresh(currentLevel); }

  function startLevelFresh(n) {
    var def = LEVELS[n - 1];
    beginLevel(def);
  }

  function respawn() {
    if (!world) { quitToMenu(); return; }
    var pl = world.player;
    pl.dead = false;
    pl.deadT = 0;
    pl.shield = Math.round(pl.maxShield * 0.7);
    pl.x = checkpoint.x;
    pl.y = checkpoint.y - pl.h - 2;
    pl.vx = 0; pl.vy = 0;
    pl.invuln = 2;
    // chefe ativo volta a dormir e recupera vida se o jogador morreu na arena
    world.arenas.forEach(function (a) {
      if (a.triggered && !a.boss.dead) {
        a.triggered = false;
        a.boss.dormant = true;
        a.boss.noTarget = true;
        a.boss.hp = a.boss.maxHp;
        if (a.boss.type === 'serah') {
          var s = a.boss;
          s.phase = 1; s.waveN = 0; s.minions = []; s.sinceWave = 0;
          s.coreOpen = 0; s.attacksSincePeek = 0;
          s.w = 30; s.h = 52;                  // sai da armadura, se estava na parte 3
          s.setState('idle');
        }
      }
    });
    world.bossActive = null;
    Projectiles.clear();
    setState('playing');
    AudioSys.music(world.def.music);
  }

  function pause() { if (state === 'playing') { setState('paused'); AudioSys.sfx('ui'); } }
  function resume() { setState('playing'); }
  function toggleInventory() {
    if (state === 'playing' && world && !world.player.dead) setState('inventory');
    else if (state === 'inventory') setState('playing');
  }

  function openSettings(from) { settingsFrom = from; setState('settings'); }
  function closeSettings() { setState(settingsFrom === 'paused' ? 'paused' : 'menu'); }

  function quitToMenu() {
    world = null;
    setState('menu');
    AudioSys.music('menu');
    SaveSys.save();
  }

  /* ---------- progresso ---------- */
  function completeLevel() {
    var d = SaveSys.data;
    d.completed[currentLevel - 1] = true;
    d.unlocked = Math.max(d.unlocked, Math.min(currentLevel + 1, 5));
    d.bestStats['lv' + currentLevel] = {
      time: Math.round(world.stats.time),
      kills: world.stats.kills,
      crates: world.stats.crates
    };
    SaveSys.save();                       // autosave ao concluir fase
    AudioSys.sfx('victory');
    AudioSys.music(null);
    setState('victory');
  }

  function nextAfterVictory() {
    if (currentLevel < 5) startLevel(currentLevel + 1);
    else quitToMenu();
  }

  /* ---------- final do jogo ---------- */
  function onSerahDefeated() {
    // diálogo de Serah capturada -> cena da figura misteriosa -> mensagens
    var d = SaveSys.data;
    d.completed[4] = true;
    d.story.endingSeen = true;
    SaveSys.save();
    AudioSys.music('final');
    setTimeout(function () {
      Story.start(I18N.t('story_serah_defeat'), function () {
        Story.start(I18N.t('story_final_scene'), function () {
          finalMsgIndex = 0;
          finalMsgT = 0;
          setState('finalmsg');
        }, 'cinematic');
        setState('story');
      });
      setState('story');
    }, 1400);
  }

  /* ---------- atualização da partida ---------- */
  function updatePlaying(dt) {
    var pl = world.player;
    var st = Input.state;

    world.time += dt;
    world.stats.time += dt;

    if (st.pausePressed) { pause(); return; }
    if (st.inventoryPressed) { toggleInventory(); return; }

    LevelBuilder.updateMovers(world, dt);
    pl.update(dt, world);

    /* inimigos: só atualiza quem está perto da tela (desempenho) */
    var activeRange = CFG.VW * 0.75;
    for (var i = world.enemies.length - 1; i >= 0; i--) {
      var e = world.enemies[i];
      if (e.dead && e.deadT > 1) { world.enemies.splice(i, 1); continue; }
      if (e.dormant) continue;
      var dx = Math.abs(U.cx(e) - (world.camera.x + CFG.VW / 2));
      if (dx < activeRange || e.isBoss) e.update(dt, world);
    }

    Projectiles.update(dt, world);
    LootSys.update(dt, world);
    FX.update(dt);

    /* arenas de chefe */
    world.arenas.forEach(function (a) {
      if (!a.triggered && !a.boss.dead && pl.x > a.x1 + 60 && !pl.dead) {
        a.triggered = true;
        a.boss.dormant = false;
        a.boss.noTarget = false;
        world.bossActive = a.boss;
        AudioSys.music('boss');
        FX.toast(I18N.t('bossWarning'), 2.2);
        AudioSys.sfx('roar');
        FX.addShake(4, 0.3);
      }
      if (a.triggered && a.boss.dead && world.bossActive === a.boss) {
        world.bossActive = null;
        AudioSys.music(world.def.music);
        // recompensa extra do chefe
        LootSys.dropContent(world, U.cx(a.boss), a.boss.y, 'epico');
        // abre a saída quando todos os chefes morrem (a Serah tem final próprio)
        var allDead = world.arenas.every(function (ar) { return ar.boss.dead; });
        if (allDead && !a.final) {
          world.exit.open = true;
          FX.toast(I18N.t('exitOpen'), 3);
        } else if (!a.final) {
          FX.toast(I18N.t('checkpointReached'), 2);
          pl.heal(40);
        }
        SaveSys.save();
      }
    });
    // sem chefes = saída aberta (nunca acontece nas fases atuais, mas é seguro)
    if (world.arenas.length === 0) world.exit.open = true;

    /* tutoriais */
    world.tutorials.forEach(function (t) {
      if (!t.shown && pl.x > t.x) {
        t.shown = true;
        FX.toast(I18N.t(t.msgKey), 4);
      }
    });

    /* checkpoints */
    world.checkpoints.forEach(function (c) {
      if (!c.active && Math.abs(U.cx(pl) - c.x) < 30 && Math.abs(pl.y + pl.h - c.y) < 60) {
        c.active = true;
        checkpoint = { x: c.x, y: c.y };
        pl.shield = Math.max(pl.shield, Math.round(pl.maxShield * 0.75));
        AudioSys.sfx('checkpoint');
        FX.toast(I18N.t('checkpointReached'), 2.2);
        FX.burst(c.x + 10, c.y - 40, { n: 12, color: '#4cd964', spMax: 140, life: 0.6, grav: -60, glow: true });
        SaveSys.save();                    // autosave no checkpoint
      }
    });

    /* interação: caixas e saída */
    if (st.interactPressed) {
      var interacted = false;
      for (var ci = 0; ci < world.crates.length; ci++) {
        var cr = world.crates[ci];
        if (!cr.opened && U.dist(U.cx(pl), U.cy(pl), cr.x + cr.w / 2, cr.y + cr.h / 2) < 60) {
          LootSys.openCrate(world, cr);
          interacted = true;
          break;
        }
      }
      if (!interacted && world.exit.open && U.aabb(pl, world.exit)) {
        completeLevel();
        return;
      }
    }
    // atravessar o portal aberto também conclui (conveniência mobile)
    if (world.exit.open && U.aabb(pl, world.exit) && Math.abs(pl.vx) > 20) {
      completeLevel();
      return;
    }

    /* derrota */
    if (pl.dead) {
      defeatDelay += dt;
      if (defeatDelay > 1.6) {
        setState('defeat');
        AudioSys.music(null);
        defeatDelay = 0;
      }
    }

    /* câmera */
    updateCamera(dt);
  }

  function updateCamera(dt) {
    var pl = world.player;
    var cam = world.camera;
    var targetX = U.cx(pl) - CFG.VW * 0.42 + pl.facing * 40;
    var targetY = U.cy(pl) - CFG.VH * 0.55;

    // trava na arena durante a luta de chefe
    var minX = 0, maxX = world.width - CFG.VW;
    if (world.bossActive) {
      for (var i = 0; i < world.arenas.length; i++) {
        var a = world.arenas[i];
        if (a.boss === world.bossActive) {
          minX = Math.max(minX, a.x1 - 40);
          maxX = Math.min(maxX, a.x2 - CFG.VW + 40);
        }
      }
      if (maxX < minX) maxX = minX;
    }
    cam.x = U.lerp(cam.x, U.clamp(targetX, minX, maxX), Math.min(1, dt * 6));
    cam.y = U.lerp(cam.y, U.clamp(targetY, 0, world.height - CFG.VH), Math.min(1, dt * 5));
  }

  /* ---------- desenho da partida ---------- */
  function drawPlaying(ctx, time) {
    Scenery.drawBackground(ctx, world, time);

    ctx.save();
    var sh = FX.shakeOffset();
    ctx.translate(-Math.round(world.camera.x + sh.x), -Math.round(world.camera.y + sh.y));

    Scenery.drawTerrain(ctx, world);
    LootSys.drawCrates(ctx, world, time);
    LootSys.drawPickups(ctx, world, time);

    for (var i = 0; i < world.enemies.length; i++) {
      var e = world.enemies[i];
      if (e.dormant && !e.isBoss) continue;
      // chefes dormentes ficam visíveis, esperando
      var dx = Math.abs(U.cx(e) - (world.camera.x + CFG.VW / 2));
      if (dx < CFG.VW) e.draw(ctx, time);
    }
    world.player.draw(ctx, time);
    Projectiles.draw(ctx);
    FX.drawWorld(ctx);

    // aviso de interação perto de caixas/saída
    var pl = world.player;
    for (i = 0; i < world.crates.length; i++) {
      var c = world.crates[i];
      if (!c.opened && U.dist(U.cx(pl), U.cy(pl), c.x + c.w / 2, c.y + c.h / 2) < 60) {
        ctx.fillStyle = '#eaf6ff';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[E]', c.x + c.w / 2, c.y - 8);
        break;
      }
    }
    ctx.restore();

    UI.drawHUD(ctx, world);
    if (world.bossActive && !world.bossActive.dead) UI.drawBossBar(ctx, world.bossActive);
    FX.drawHUD(ctx);
    Input.drawTouch(ctx);
  }

  /* ---------- mensagens finais (gancho Horizon 2) ---------- */
  function updateFinalMsg(dt) {
    finalMsgT += dt;
    var clickedNow = Input.clicks.length > 0 || Input.state.jumpPressed || Input.state.attackPressed;
    if (clickedNow && finalMsgT > 0.8) {
      finalMsgIndex++;
      finalMsgT = 0;
      AudioSys.sfx('ui');
      if (finalMsgIndex >= 2) {
        setState('credits');
        AudioSys.music('menu');
      }
    }
  }

  function drawFinalMsg(ctx) {
    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, CFG.VW, CFG.VH);
    var alpha = Math.min(1, finalMsgT * 1.2);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    if (finalMsgIndex === 0) {
      ctx.fillStyle = '#cfe8ff';
      ctx.font = '26px Georgia, serif';
      ctx.fillText(I18N.t('final_msg1'), CFG.VW / 2, CFG.VH / 2);
    } else {
      ctx.fillStyle = '#7cc4ff';
      ctx.shadowColor = '#3da9fc'; ctx.shadowBlur = 20;
      ctx.font = 'bold 40px sans-serif';
      ctx.fillText(I18N.t('final_msg2'), CFG.VW / 2, CFG.VH / 2);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- ciclo principal ---------- */
  function update(dt) {
    Input.poll();

    if (Story.active()) {
      Story.update(dt);
      // avança com toque/teclas
      for (var i = 0; i < Input.clicks.length; i++) {
        if (!Input.clicks[i].used) {
          Input.clicks[i].used = true;
          Story.handleClick(Input.clicks[i].x, Input.clicks[i].y);
          break;
        }
      }
      if (Input.state.jumpPressed || Input.state.attackPressed || Input.state.interactPressed) {
        Story.handleClick(CFG.VW / 2, CFG.VH / 2);
      }
      return;
    }

    switch (state) {
      case 'playing': updatePlaying(dt); break;
      case 'paused':
      case 'inventory':
        if (Input.state.pausePressed) resume();
        if (state === 'inventory' && Input.state.inventoryPressed) resume();
        FX.update(dt);
        break;
      case 'finalmsg': updateFinalMsg(dt); break;
      case 'menu':
        if (!world) AudioSys.music('menu');
        break;
    }
  }

  function draw(ctx, dt, time) {
    switch (state) {
      case 'menu': UI.drawMenu(ctx, dt); break;
      case 'levelselect': UI.drawLevelSelect(ctx); break;
      case 'settings': UI.drawSettings(ctx); break;
      case 'credits': UI.drawCredits(ctx); break;
      case 'story':
        if (world && state !== 'story') drawPlaying(ctx, time);
        else { ctx.fillStyle = '#04060c'; ctx.fillRect(0, 0, CFG.VW, CFG.VH); }
        break;
      case 'playing':
        drawPlaying(ctx, time);
        break;
      case 'paused':
        drawPlaying(ctx, time);
        UI.drawPause(ctx);
        break;
      case 'inventory':
        drawPlaying(ctx, time);
        UI.drawInventory(ctx, world);
        break;
      case 'defeat':
        if (world) drawPlaying(ctx, time);
        UI.drawDefeat(ctx);
        break;
      case 'victory':
        if (world) drawPlaying(ctx, time);
        UI.drawVictory(ctx, world);
        break;
      case 'finalmsg':
        drawFinalMsg(ctx);
        break;
    }
    if (Story.active()) Story.draw(ctx);
  }

  return {
    update: update,
    draw: draw,
    setState: setState,
    newGame: newGame,
    continueGame: continueGame,
    startLevel: startLevel,
    restartLevel: restartLevel,
    respawn: respawn,
    pause: pause,
    resume: resume,
    toggleInventory: toggleInventory,
    openSettings: openSettings,
    closeSettings: closeSettings,
    quitToMenu: quitToMenu,
    nextAfterVictory: nextAfterVictory,
    onSerahDefeated: onSerahDefeated,
    isPlayingInput: function () { return state === 'playing' && !Story.active(); },
    get world() { return world; },
    get state() { return state; }
  };
})();
