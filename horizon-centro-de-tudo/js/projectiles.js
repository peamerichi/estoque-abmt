/* ============================================================
   PROJECTILES — pool de projéteis reutilizáveis (desempenho).
   Tipos: bullet, arrow, energy (Serah/Vigia), rock/log (Urso),
   feather (Ave), missile (Serah fase 3), mine (armadilha).
   ============================================================ */
var Projectiles = (function () {
  var POOL_SIZE = 96;
  var pool = [];

  function init() {
    pool.length = 0;
    for (var i = 0; i < POOL_SIZE; i++) pool.push({ active: false });
  }

  function spawn(opts) {
    var p = null;
    for (var i = 0; i < pool.length; i++) if (!pool[i].active) { p = pool[i]; break; }
    if (!p) return null;                      // pool cheio: ignora (limite de objetos)
    p.active = true;
    p.type = opts.type || 'bullet';
    p.x = opts.x; p.y = opts.y;
    p.vx = opts.vx || 0; p.vy = opts.vy || 0;
    p.w = opts.w || 8; p.h = opts.h || 4;
    p.dmg = opts.dmg || 10;
    p.friendly = !!opts.friendly;             // true = do jogador
    p.grav = opts.grav || 0;
    p.life = opts.life || 2.2;
    p.t = 0;
    p.pierce = !!opts.pierce;
    p.color = opts.color || '#ffd66e';
    p.spin = 0;
    p.fuse = opts.fuse || 0;                  // minas: tempo até armar
    return p;
  }

  function update(dt, world) {
    for (var i = 0; i < pool.length; i++) {
      var p = pool[i];
      if (!p.active) continue;
      p.t += dt;
      if (p.t >= p.life) { p.active = false; continue; }

      if (p.type === 'mine') {
        // mina fica parada no chão, explode por proximidade após armar
        p.vy += CFG.GRAVITY * dt;
        p.y += p.vy * dt;
        var g = groundAt(world, p.x, p.y);
        if (g !== null && p.y + p.h > g) { p.y = g - p.h; p.vy = 0; }
        if (p.t > p.fuse) {
          var pl = world.player;
          if (pl && !pl.dead && U.dist(p.x, p.y, U.cx(pl), U.cy(pl)) < 46) {
            FX.explosion(p.x, p.y, false);
            AudioSys.sfx('explode');
            pl.takeDamage(p.dmg, p.x < U.cx(pl) ? 1 : -1);
            p.active = false;
          }
        }
        continue;
      }

      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.spin += dt * 8;

      // colisão com cenário
      if (hitsSolid(world, p)) {
        if (p.type === 'rock' || p.type === 'log' || p.type === 'missile') {
          FX.explosion(p.x, p.y, p.type === 'missile');
          AudioSys.sfx('explode');
        } else {
          FX.sparks(p.x, p.y, p.color);
        }
        p.active = false;
        continue;
      }

      // colisão com alvos
      var box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
      if (p.friendly) {
        var hitSomething = false;
        for (var j = 0; j < world.enemies.length; j++) {
          var e = world.enemies[j];
          if (e.dead || e.noTarget) continue;
          if (U.aabb(box, e)) {
            e.takeDamage(p.dmg, p.vx >= 0 ? 1 : -1, { pierce: p.pierce, ranged: true, px: p.x, py: p.y });
            hitSomething = true;
            break;
          }
        }
        // caixas também podem ser quebradas com tiros
        if (!hitSomething && LootSys.hitCrate(world, box, p.dmg)) hitSomething = true;
        if (hitSomething) { FX.sparks(p.x, p.y, p.color); p.active = false; }
      } else {
        var pl2 = world.player;
        if (pl2 && !pl2.dead && U.aabb(box, pl2)) {
          pl2.takeDamage(p.dmg, p.vx >= 0 ? 1 : -1);
          if (p.type === 'rock' || p.type === 'log' || p.type === 'missile') {
            FX.explosion(p.x, p.y, false); AudioSys.sfx('explode');
          }
          p.active = false;
        }
      }
    }
  }

  function groundAt(world, x, yFrom) {
    var best = null;
    for (var i = 0; i < world.solids.length; i++) {
      var s = world.solids[i];
      if (x >= s.x && x <= s.x + s.w && s.y >= yFrom - 20) {
        if (best === null || s.y < best) best = s.y;
      }
    }
    return best;
  }

  function hitsSolid(world, p) {
    var box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
    for (var i = 0; i < world.solids.length; i++) {
      if (U.aabb(box, world.solids[i])) return true;
    }
    return false;
  }

  function draw(ctx) {
    for (var i = 0; i < pool.length; i++) {
      var p = pool[i];
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      switch (p.type) {
        case 'bullet':
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color; ctx.shadowBlur = 6;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          break;
        case 'arrow':
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.fillStyle = '#c9a26b';
          ctx.fillRect(-10, -1.5, 20, 3);
          ctx.fillStyle = '#e8f4ff';
          ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
          break;
        case 'energy':
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill();
          break;
        case 'feather':
          ctx.rotate(p.spin);
          ctx.fillStyle = '#aab6c8';
          ctx.fillRect(-5, -1.5, 10, 3);
          break;
        case 'rock':
          ctx.rotate(p.spin);
          ctx.fillStyle = '#8a8f99';
          ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#6d727c';
          ctx.beginPath(); ctx.arc(-p.w / 6, -p.w / 6, p.w / 4, 0, Math.PI * 2); ctx.fill();
          break;
        case 'log':
          ctx.rotate(p.spin);
          ctx.fillStyle = '#7a5a3a';
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.fillStyle = '#9a7a52';
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, 3);
          break;
        case 'missile':
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.fillStyle = '#d84c4c';
          ctx.fillRect(-8, -3, 16, 6);
          ctx.fillStyle = '#ffd66e';
          ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(2, -4); ctx.lineTo(2, 4); ctx.closePath(); ctx.fill();
          FX.burst(p.x - p.vx * 0.02, p.y, { n: 1, color: '#ff9d5c', spMax: 30, life: 0.3, grav: 0 });
          break;
        case 'mine':
          ctx.fillStyle = p.t > p.fuse ? '#d84c4c' : '#888';
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
          if (Math.sin(p.t * 12) > 0) {
            ctx.fillStyle = '#ffee88';
            ctx.beginPath(); ctx.arc(0, -3, 2, 0, Math.PI * 2); ctx.fill();
          }
          break;
      }
      ctx.restore();
      ctx.shadowBlur = 0;
    }
  }

  function clear() { for (var i = 0; i < pool.length; i++) pool[i].active = false; }

  return { init: init, spawn: spawn, update: update, draw: draw, clear: clear };
})();
