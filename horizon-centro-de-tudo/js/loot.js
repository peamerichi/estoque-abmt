/* ============================================================
   LOOT — caixas especiais, itens no chão e recompensas.
   Raridades: comum, incomum, raro, épico.
   Caixas escondidas/difíceis dão recompensas melhores.
   ============================================================ */
var LootSys = (function () {

  /* Conteúdo sorteado por raridade da caixa (quando não há
     conteúdo fixo definido na fase). */
  var TABLES = {
    comum:   [{ t: 'coins', n: [3, 6] }, { t: 'ammo', n: [6, 10] }, { t: 'shieldOrb', n: [1, 1] }, { t: 'scrap', n: [1, 3] }],
    incomum: [{ t: 'coins', n: [6, 12] }, { t: 'ammo', n: [10, 16] }, { t: 'shieldCell', n: [1, 1] }, { t: 'scrap', n: [2, 5] }],
    raro:    [{ t: 'coins', n: [12, 20] }, { t: 'shieldCell', n: [1, 2] }, { t: 'ammo', n: [16, 24] }, { t: 'scrap', n: [4, 8] }],
    epico:   [{ t: 'coins', n: [20, 35] }, { t: 'shieldCell', n: [2, 2] }, { t: 'scrap', n: [8, 12] }]
  };

  function makeCrate(def) {
    return {
      x: def.x, y: def.y, w: 34, h: 30,
      rarity: def.rarity || 'comum',
      content: def.content || null,     // ex.: {t:'weapon', id:'sword'}
      hidden: !!def.hidden,
      hp: def.rarity === 'epico' ? 40 : 20,
      opened: false,
      bob: Math.random() * 6.28
    };
  }

  function makePickup(x, y, type, amount, weaponId) {
    return {
      x: x, y: y, w: 16, h: 16,
      vx: U.rnd(-90, 90), vy: U.rnd(-260, -140),
      type: type, amount: amount || 1, weaponId: weaponId || null,
      t: 0, taken: false, magnet: false
    };
  }

  /* Solta o conteúdo de uma caixa/carga como pickups físicos */
  function dropContent(world, x, y, rarity, fixedContent) {
    var drops = [];
    if (fixedContent) {
      drops.push(fixedContent);
    } else {
      var table = TABLES[rarity] || TABLES.comum;
      var main = U.pick(table);
      drops.push({ t: main.t, n: U.rndi(main.n[0], main.n[1]) });
      // caixas melhores soltam bônus extra
      if (rarity === 'raro' || rarity === 'epico') drops.push({ t: 'coins', n: U.rndi(4, 8) });
    }
    drops.forEach(function (d) {
      if (d.t === 'coins') {
        for (var i = 0; i < Math.min(d.n, 12); i++) world.pickups.push(makePickup(x, y, 'coin', 1));
        var rest = d.n - 12;
        if (rest > 0) world.pickups.push(makePickup(x, y, 'coin', rest));
      } else if (d.t === 'weapon') {
        world.pickups.push(makePickup(x, y, 'weapon', 1, d.id));
      } else {
        world.pickups.push(makePickup(x, y, d.t, d.n || 1));
      }
    });
  }

  function openCrate(world, crate) {
    if (crate.opened) return;
    crate.opened = true;
    world.stats.crates++;
    AudioSys.sfx('crate');
    FX.burst(crate.x + crate.w / 2, crate.y + crate.h / 2, {
      n: 12, colors: ['#c9a26b', '#8a6a42', CFG.RARITY[crate.rarity].color], spMax: 200, life: 0.5
    });
    dropContent(world, crate.x + crate.w / 2, crate.y, crate.rarity, crate.content);
    // salvamento automático ao abrir caixas importantes
    if (crate.rarity === 'raro' || crate.rarity === 'epico' || crate.content) {
      SaveSys.save();
    }
  }

  /* Caixas podem ser quebradas com ataques */
  function hitCrate(world, box, dmg) {
    var hit = false;
    for (var i = 0; i < world.crates.length; i++) {
      var c = world.crates[i];
      if (c.opened) continue;
      if (U.aabb(box, c)) {
        c.hp -= dmg;
        FX.sparks(c.x + c.w / 2, c.y + c.h / 2, '#c9a26b');
        if (c.hp <= 0) openCrate(world, c);
        hit = true;
      }
    }
    return hit;
  }

  function update(dt, world) {
    var pl = world.player;
    for (var i = world.pickups.length - 1; i >= 0; i--) {
      var p = world.pickups[i];
      p.t += dt;

      // física simples com quique
      p.vy += CFG.GRAVITY * 0.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      for (var j = 0; j < world.solids.length; j++) {
        var s = world.solids[j];
        if (U.aabb(p, s)) {
          if (p.vy > 0 && p.y + p.h - p.vy * dt <= s.y + 8) {
            p.y = s.y - p.h; p.vy *= -0.4; p.vx *= 0.8;
            if (Math.abs(p.vy) < 40) p.vy = 0;
          } else {
            p.vx *= -0.5;
            p.x += p.vx * dt * 2;
          }
        }
      }

      // ímã em direção ao jogador
      if (pl && !pl.dead && p.t > 0.4) {
        var d = U.dist(U.cx(p), U.cy(p), U.cx(pl), U.cy(pl));
        if (d < 70 || p.magnet) {
          p.magnet = true;
          var ang = Math.atan2(U.cy(pl) - U.cy(p), U.cx(pl) - U.cx(p));
          p.x += Math.cos(ang) * 340 * dt;
          p.y += Math.sin(ang) * 340 * dt;
        }
        if (d < 26) { collect(world, p); world.pickups.splice(i, 1); continue; }
      }
      // remove itens que caíram do mapa
      if (p.y > world.height + 100) world.pickups.splice(i, 1);
    }
  }

  function collect(world, p) {
    var d = SaveSys.data;
    world.stats.items++;
    switch (p.type) {
      case 'coin':
        d.coins += p.amount; AudioSys.sfx('coin');
        break;
      case 'ammo':
        d.ammo.bullets = (d.ammo.bullets || 0) + p.amount;
        AudioSys.sfx('pickup');
        FX.text(U.cx(p), p.y, '+' + p.amount + ' ' + I18N.t('ammo'), '#ffd66e');
        break;
      case 'scrap':
        d.scrap += p.amount; AudioSys.sfx('pickup');
        break;
      case 'shieldOrb':
        world.player.heal(25); AudioSys.sfx('pickup');
        FX.text(U.cx(p), p.y, '+25 ' + I18N.t('shield'), '#6ee7ff');
        break;
      case 'shieldCell':
        d.shieldCells += p.amount; AudioSys.sfx('pickup');
        FX.text(U.cx(p), p.y, '+' + p.amount + ' ⬡', '#6ee7ff');
        break;
      case 'weapon':
        if (d.weapons.indexOf(p.weaponId) < 0) {
          d.weapons.push(p.weaponId);
          var w = CFG.WEAPONS[p.weaponId];
          FX.toast(I18N.t('weaponFound') + I18N.t(w.nameKey) + ' (' + I18N.t(CFG.RARITY[w.rarity].key) + ')', 3.5);
          AudioSys.sfx('weapon');
          world.player.weapon = p.weaponId;   // equipa automaticamente a nova arma
          SaveSys.save();                     // autosave ao obter arma
        } else {
          d.coins += 10; AudioSys.sfx('coin');
          FX.text(U.cx(p), p.y, '+10 ' + I18N.t('coins'), '#ffd66e');
        }
        break;
    }
  }

  /* ---------- desenho ---------- */
  function drawCrates(ctx, world, time) {
    for (var i = 0; i < world.crates.length; i++) {
      var c = world.crates[i];
      if (c.opened) continue;
      var r = CFG.RARITY[c.rarity];
      ctx.save();
      ctx.translate(c.x, c.y);
      // brilho da raridade
      if (c.rarity !== 'comum' && SaveSys.data.settings.quality !== 'low') {
        ctx.shadowColor = r.color; ctx.shadowBlur = 10 + Math.sin(time * 3 + c.bob) * 4;
      }
      ctx.fillStyle = '#6a4e30';
      ctx.fillRect(0, 0, c.w, c.h);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#8a6a42';
      ctx.fillRect(2, 2, c.w - 4, c.h - 4);
      ctx.strokeStyle = r.color; ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, c.w - 2, c.h - 2);
      ctx.beginPath(); ctx.moveTo(1, c.h / 2); ctx.lineTo(c.w - 1, c.h / 2); ctx.stroke();
      // fecho
      ctx.fillStyle = r.color;
      ctx.fillRect(c.w / 2 - 3, c.h / 2 - 4, 6, 8);
      ctx.restore();
    }
  }

  function drawPickups(ctx, world, time) {
    for (var i = 0; i < world.pickups.length; i++) {
      var p = world.pickups[i];
      var bobY = Math.sin(time * 4 + i) * 2;
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2 + bobY);
      switch (p.type) {
        case 'coin':
          ctx.fillStyle = '#ffd66e';
          ctx.shadowColor = '#ffd66e'; ctx.shadowBlur = 6;
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#c9a230';
          ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
          break;
        case 'ammo':
          ctx.fillStyle = '#b8c4d4';
          ctx.fillRect(-7, -5, 14, 10);
          ctx.fillStyle = '#ffd66e';
          ctx.fillRect(-5, -3, 3, 6); ctx.fillRect(-1, -3, 3, 6); ctx.fillRect(3, -3, 3, 6);
          break;
        case 'scrap':
          ctx.fillStyle = '#8fa3b8';
          ctx.rotate(0.4);
          ctx.fillRect(-6, -4, 12, 8);
          ctx.fillStyle = '#5d7188';
          ctx.fillRect(-3, -6, 6, 4);
          break;
        case 'shieldOrb':
          ctx.fillStyle = 'rgba(110,231,255,0.9)';
          ctx.shadowColor = '#6ee7ff'; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
          break;
        case 'shieldCell':
          ctx.strokeStyle = '#6ee7ff'; ctx.lineWidth = 2;
          ctx.shadowColor = '#6ee7ff'; ctx.shadowBlur = 8;
          ctx.beginPath();
          for (var k = 0; k < 6; k++) {
            var a = Math.PI / 3 * k - Math.PI / 6;
            var px = Math.cos(a) * 8, py = Math.sin(a) * 8;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.stroke();
          break;
        case 'weapon':
          ctx.shadowColor = '#fff'; ctx.shadowBlur = 12;
          Weapons.drawIcon(ctx, p.weaponId, 0, 0, 30);
          break;
      }
      ctx.restore();
      ctx.shadowBlur = 0;
    }
  }

  return {
    makeCrate: makeCrate,
    makePickup: makePickup,
    dropContent: dropContent,
    openCrate: openCrate,
    hitCrate: hitCrate,
    update: update,
    drawCrates: drawCrates,
    drawPickups: drawPickups
  };
})();
