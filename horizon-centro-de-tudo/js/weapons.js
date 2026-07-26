/* ============================================================
   WEAPONS — lógica de ataque do jogador.
   As armas são definidas em CFG.WEAPONS (dados) e este módulo
   executa o comportamento (melee com hitbox, ranged com projétil,
   arco com carregamento). Ver README para adicionar novas armas.
   ============================================================ */
var Weapons = (function () {

  /* Executa um ataque com a arma atual do jogador.
     Retorna true se o ataque aconteceu. */
  function attack(player, world, chargeT) {
    var w = CFG.WEAPONS[player.weapon];
    if (!w || player.attackCd > 0) return false;

    if (w.type === 'ranged') {
      // munição
      if (w.ammo) {
        var have = SaveSys.data.ammo[w.ammo] || 0;
        if (have <= 0) {
          FX.toast(I18N.t('noAmmo'));
          AudioSys.sfx('ui');
          player.attackCd = 0.25;
          return false;
        }
        SaveSys.data.ammo[w.ammo] = have - 1;
      }
      var dir = player.facing;
      var mult = 1, spd = w.projSpeed;
      if (w.charge && chargeT !== undefined) {
        var c = U.clamp(chargeT / w.chargeMax, 0, 1);
        mult = 1 + (w.chargeMult - 1) * c;
        spd = w.projSpeed * (0.8 + 0.5 * c);
      }
      Projectiles.spawn({
        type: w.projType,
        x: U.cx(player) + dir * 20,
        y: player.y + player.h * 0.42,
        vx: dir * spd,
        vy: w.projType === 'arrow' ? -30 : 0,
        grav: w.projType === 'arrow' ? 140 : 0,
        dmg: Math.round(w.dmg * mult),
        friendly: true,
        life: w.range / spd + 0.4,
        w: w.projType === 'arrow' ? 20 : 8,
        h: w.projType === 'arrow' ? 4 : 4,
        color: mult > 1.8 ? '#9ef0ff' : '#ffd66e'
      });
      AudioSys.sfx(w.sfx);
      player.attackCd = w.cd;
      player.attackAnim = 0.18;
      return true;
    }

    /* ----- corpo a corpo ----- */
    var comboMult = 1;
    if (w.combo) {
      // sequência de golpes: o 3º golpe é mais forte
      if (player.comboTimer > 0) player.comboN = (player.comboN + 1) % w.combo;
      else player.comboN = 0;
      player.comboTimer = 0.9;
      if (player.comboN === w.combo - 1) comboMult = 1.6;
    }
    var reach = w.range;
    var hb = {
      x: player.facing > 0 ? player.x + player.w - 6 : player.x - reach + 6,
      y: player.y + 4,
      w: reach,
      h: player.h - 4
    };
    var hitAny = false;
    for (var i = 0; i < world.enemies.length; i++) {
      var e = world.enemies[i];
      if (e.dead || e.noTarget) continue;
      if (U.aabb(hb, e)) {
        e.takeDamage(Math.round(w.dmg * comboMult), player.facing, { pierce: w.pierce, melee: true });
        hitAny = true;
      }
    }
    if (LootSys.hitCrate(world, hb, w.dmg)) hitAny = true;
    AudioSys.sfx(w.sfx);
    if (hitAny) { FX.addShake(2, 0.08); AudioSys.vibrate(15); }
    player.attackCd = w.cd;
    player.attackAnim = 0.22;
    player.meleeArc = 0.22;         // para desenhar o arco do golpe
    return true;
  }

  /* Ícone da arma desenhado proceduralmente (usado no HUD/inventário) */
  function drawIcon(ctx, id, x, y, size) {
    var s = size / 32;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineWidth = 2;
    switch (id) {
      case 'pistol':
        ctx.fillStyle = '#c9d6e6';
        ctx.fillRect(-12, -4, 20, 7);
        ctx.fillRect(-10, 3, 6, 9);
        ctx.fillStyle = '#8fa3b8';
        ctx.fillRect(4, -3, 8, 4);
        break;
      case 'sword':
        ctx.strokeStyle = '#bfe3ff';
        ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(10, -12); ctx.stroke();
        ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(-5, 13); ctx.stroke();
        ctx.fillStyle = '#e8f4ff';
        ctx.beginPath(); ctx.moveTo(10, -12); ctx.lineTo(13, -7); ctx.lineTo(6, -6); ctx.closePath(); ctx.fill();
        break;
      case 'bow':
        ctx.strokeStyle = '#c9a26b';
        ctx.beginPath(); ctx.arc(-2, 0, 12, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
        ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(3, -11); ctx.lineTo(3, 11); ctx.stroke();
        ctx.strokeStyle = '#9ef0ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
        break;
      case 'spear':
        ctx.strokeStyle = '#8a7a5a';
        ctx.beginPath(); ctx.moveTo(-13, 13); ctx.lineTo(9, -9); ctx.stroke();
        ctx.fillStyle = '#dfeaff';
        ctx.beginPath(); ctx.moveTo(13, -13); ctx.lineTo(12, -4); ctx.lineTo(4, -12); ctx.closePath(); ctx.fill();
        break;
    }
    ctx.restore();
  }

  return { attack: attack, drawIcon: drawIcon };
})();
