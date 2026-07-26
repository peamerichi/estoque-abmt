/* ============================================================
   ENEMIES — máquinas inimigas.
   Todas compartilham a classe base Enemy (vida, dano, física,
   estados, recompensas). A IA usa máquinas de estado simples:
   patrulhando, perseguindo, mirando, atacando, virando, etc.
   ============================================================ */

/* ---------- classe base ---------- */
function Enemy(type, x, y, opts) {
  opts = opts || {};
  this.type = type;
  this.x = x; this.y = y;
  this.vx = 0; this.vy = 0;
  this.w = 30; this.h = 30;
  this.hp = 20; this.maxHp = 20;
  this.dmg = 8;                    // dano de contato
  this.speed = 60;
  this.facing = opts.facing || 1;
  this.state = 'patrol';
  this.stateT = 0;
  this.dead = false; this.deadT = 0;
  this.hurtFlash = 0;
  this.onGround = false;
  this.noGravity = false;
  this.noTarget = false;           // true = não pode ser atingido
  this.isBoss = false;
  this.dropTier = opts.dropTier || 'comum';
  this.opts = opts;
  this.animT = Math.random() * 10;
}

Enemy.prototype.setState = function (s) { this.state = s; this.stateT = 0; };

Enemy.prototype.baseUpdate = function (dt, world) {
  this.stateT += dt;
  this.animT += dt;
  this.hurtFlash -= dt;
  if (this.dead) { this.deadT += dt; return true; }
  if (!this.noGravity) Physics.move(this, dt, world);
  else { this.x += this.vx * dt; this.y += this.vy * dt; }
  return false;
};

/* Alguns inimigos bloqueiam dano (sobrescrever). Retorna multiplicador. */
Enemy.prototype.damageMult = function (dir, info) { return 1; };

Enemy.prototype.takeDamage = function (dmg, dir, info) {
  if (this.dead || this.noTarget) return;
  info = info || {};
  var mult = this.damageMult(dir, info);
  if (mult <= 0) {
    // ataque bloqueado
    FX.sparks(U.cx(this) - dir * this.w / 2, U.cy(this), '#cfe8ff');
    AudioSys.sfx('laserAim');
    return;
  }
  var final = Math.max(1, Math.round(dmg * mult));
  this.hp -= final;
  this.hurtFlash = 0.12;
  FX.text(U.cx(this), this.y - 6, '-' + final, mult > 1 ? '#ffe066' : '#fff');
  AudioSys.sfx('hit');
  if (this.onHit) this.onHit(dir, info);
  if (this.hp <= 0) this.die(Game.world);
};

Enemy.prototype.die = function (world) {
  if (this.dead) return;
  this.dead = true;
  this.deadT = 0;
  world.stats.kills++;
  FX.explosion(U.cx(this), U.cy(this), this.w > 60);
  AudioSys.sfx('explode');
  AudioSys.vibrate(30);
  this.dropLoot(world);
  if (this.onDeath) this.onDeath(world);
};

Enemy.prototype.dropLoot = function (world) {
  var cx = U.cx(this), cy = this.y;
  var coins = { comum: [1, 3], incomum: [3, 6], raro: [6, 12], epico: [12, 20] }[this.dropTier];
  var n = U.rndi(coins[0], coins[1]);
  for (var i = 0; i < n; i++) world.pickups.push(LootSys.makePickup(cx, cy, 'coin', 1));
  if (Math.random() < 0.35) world.pickups.push(LootSys.makePickup(cx, cy, 'ammo', U.rndi(4, 8)));
  if (Math.random() < 0.3) world.pickups.push(LootSys.makePickup(cx, cy, 'scrap', U.rndi(1, 3)));
  if (this.dropTier === 'raro' || this.dropTier === 'epico') {
    if (Math.random() < 0.5) world.pickups.push(LootSys.makePickup(cx, cy, 'shieldOrb', 1));
  }
};

/* contato com o jogador causa dano */
Enemy.prototype.touchPlayer = function (world, dmg) {
  var pl = world.player;
  if (pl && !pl.dead && U.aabb(this, pl)) {
    pl.takeDamage(dmg || this.dmg, U.cx(pl) > U.cx(this) ? 1 : -1);
  }
};

Enemy.prototype.distToPlayer = function (world) {
  var pl = world.player;
  if (!pl || pl.dead) return 99999;
  return U.dist(U.cx(this), U.cy(this), U.cx(pl), U.cy(pl));
};

Enemy.prototype.facePlayer = function (world) {
  var pl = world.player;
  if (pl) this.facing = U.cx(pl) > U.cx(this) ? 1 : -1;
};

/* barra de vida pequena sobre inimigos feridos */
Enemy.prototype.drawHpBar = function (ctx) {
  if (this.dead || this.isBoss || this.hp >= this.maxHp) return;
  var w = Math.max(this.w, 30);
  var x = U.cx(this) - w / 2, y = this.y - 10;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = '#ff6b4a';
  ctx.fillRect(x, y, w * U.clamp(this.hp / this.maxHp, 0, 1), 4);
};

/* corpo "metálico" base com flash de dano */
Enemy.prototype.metal = function (ctx, color) {
  return this.hurtFlash > 0 ? '#ffffff' : color;
};

/* ============================================================
   VIGIA — máquina pequena com um olho; patrulha, mira com laser
   visível e dispara à distância. Frágil de perto.
   ============================================================ */
function Vigia(x, y, opts) {
  Enemy.call(this, 'vigia', x, y, opts);
  this.w = 28; this.h = 34;
  this.hp = this.maxHp = 20;
  this.dmg = 8; this.laserDmg = 12;
  this.speed = 45;
  this.patrolX1 = opts.x1 !== undefined ? opts.x1 : x - 90;
  this.patrolX2 = opts.x2 !== undefined ? opts.x2 : x + 90;
  this.aimTime = 0.85;
  this.aim = { x: 0, y: 0 };
  this.detect = 340;
}
Vigia.prototype = Object.create(Enemy.prototype);

Vigia.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;
  var pl = world.player;
  var d = this.distToPlayer(world);

  switch (this.state) {
    case 'patrol':
      this.vx = this.speed * this.facing;
      if (this.x < this.patrolX1) this.facing = 1;
      if (this.x > this.patrolX2) this.facing = -1;
      if (this.hitWall || (this.onGround && !Physics.groundAhead(this, world, this.facing))) this.facing *= -1;
      if (d < this.detect && pl && Math.abs(U.cy(pl) - U.cy(this)) < 160) {
        this.facePlayer(world);
        this.setState('aim');
        AudioSys.sfx('laserAim');
      }
      break;
    case 'aim':
      this.vx = 0;
      this.facePlayer(world);
      // trava a mira um pouco antes de disparar (dá chance de desviar)
      if (this.stateT < this.aimTime * 0.7 && pl) {
        this.aim.x = U.cx(pl); this.aim.y = U.cy(pl);
      }
      if (this.stateT >= this.aimTime) {
        this.setState('fire');
        AudioSys.sfx('laser');
        this.fireLaser(world);
      }
      if (d > this.detect * 1.3) this.setState('patrol');
      break;
    case 'fire':
      this.vx = 0;
      if (this.stateT > 0.18) this.setState('cooldown');
      break;
    case 'cooldown':
      this.vx = 0;
      // se o jogador chegar perto, tenta recuar devagar
      if (d < 80 && pl) this.vx = (U.cx(this) > U.cx(pl) ? 1 : -1) * 30;
      if (this.stateT > 1.1) this.setState(d < this.detect ? 'aim' : 'patrol');
      break;
  }
  this.touchPlayer(world, 6);
};

Vigia.prototype.fireLaser = function (world) {
  var ex = U.cx(this), ey = this.y + 10;
  var ang = Math.atan2(this.aim.y - ey, this.aim.x - ex);
  this.beam = { x1: ex, y1: ey, x2: ex + Math.cos(ang) * 520, y2: ey + Math.sin(ang) * 520, t: 0.18 };
  // amostra o segmento e verifica acerto no jogador
  var pl = world.player;
  if (pl && !pl.dead) {
    for (var t = 0; t <= 1; t += 0.04) {
      var px = ex + (this.beam.x2 - ex) * t, py = ey + (this.beam.y2 - ey) * t;
      if (px > pl.x && px < pl.x + pl.w && py > pl.y && py < pl.y + pl.h) {
        pl.takeDamage(this.laserDmg, Math.cos(ang) > 0 ? 1 : -1);
        break;
      }
    }
  }
};

Vigia.prototype.draw = function (ctx) {
  if (this.dead) return;
  var c = U.cx(this);
  ctx.save();
  ctx.translate(c, this.y);
  // linha de mira durante o estado 'aim'
  if (this.state === 'aim') {
    var a = this.stateT / this.aimTime;
    ctx.globalAlpha = 0.25 + a * 0.5;
    ctx.strokeStyle = a > 0.7 ? '#ff5050' : '#ff9d5c';
    ctx.lineWidth = a > 0.7 ? 2 : 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(this.aim.x - c, this.aim.y - this.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  // corpo
  ctx.fillStyle = this.metal(ctx, '#5d7188');
  ctx.fillRect(-12, 2, 24, 22);
  ctx.fillStyle = this.metal(ctx, '#41597a');
  ctx.fillRect(-9, 24, 5, 8); ctx.fillRect(4, 24, 5, 8);
  // "cabeça" com um olho
  ctx.fillStyle = this.metal(ctx, '#7d93ab');
  ctx.beginPath(); ctx.arc(0, 2, 11, Math.PI, 0); ctx.fill();
  var eyeCol = this.state === 'aim' ? '#ff5050' : (this.state === 'fire' ? '#fff' : '#ffd66e');
  ctx.fillStyle = eyeCol;
  ctx.shadowColor = eyeCol; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(this.facing * 4, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // antena
  ctx.strokeStyle = '#8fa3b8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, -15); ctx.stroke();
  ctx.fillStyle = '#ff5050';
  ctx.beginPath(); ctx.arc(0, -16, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // raio laser
  if (this.beam && this.beam.t > 0) {
    this.beam.t -= 1 / 60;
    ctx.strokeStyle = '#ff5050';
    ctx.shadowColor = '#ff5050'; ctx.shadowBlur = 10;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(this.beam.x1, this.beam.y1); ctx.lineTo(this.beam.x2, this.beam.y2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  this.drawHpBar(ctx);
};

/* ============================================================
   CAÇA — máquina rápida e agressiva; persegue e ataca de perto.
   Salta pequenos obstáculos.
   ============================================================ */
function Caca(x, y, opts) {
  Enemy.call(this, 'caca', x, y, opts);
  this.w = 30; this.h = 32;
  this.hp = this.maxHp = 30;
  this.dmg = 9; this.lungeDmg = 14;
  this.speed = 215;
  this.detect = 380;
}
Caca.prototype = Object.create(Enemy.prototype);

Caca.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;
  var pl = world.player;
  var d = this.distToPlayer(world);

  switch (this.state) {
    case 'patrol':
      this.vx = 55 * this.facing;
      if (this.hitWall || (this.onGround && !Physics.groundAhead(this, world, this.facing))) this.facing *= -1;
      if (d < this.detect) { this.setState('chase'); AudioSys.sfx('laserAim'); }
      break;
    case 'chase':
      this.facePlayer(world);
      this.vx = this.speed * this.facing;
      // salta obstáculos baixos e pequenas valas
      if (this.onGround && (this.hitWall || !Physics.groundAhead(this, world, this.facing))) this.vy = -430;
      if (d < 52 && this.onGround) this.setState('windup');
      if (d > this.detect * 1.6) this.setState('patrol');
      break;
    case 'windup':
      this.vx *= 0.8;
      if (this.stateT > 0.28) {
        this.setState('lunge');
        this.vx = this.facing * 400;
        this.vy = -160;
        AudioSys.sfx('slash');
      }
      break;
    case 'lunge':
      this.touchPlayer(world, this.lungeDmg);
      if (this.stateT > 0.35) this.setState('recover');
      break;
    case 'recover':
      this.vx *= 0.85;
      if (this.stateT > 0.5) this.setState('chase');
      break;
  }
  if (this.state !== 'lunge') this.touchPlayer(world);
};

Caca.prototype.draw = function (ctx) {
  if (this.dead) return;
  ctx.save();
  ctx.translate(U.cx(this), this.y + this.h);
  ctx.scale(this.facing, 1);
  var leg = Math.sin(this.animT * 16) * (Math.abs(this.vx) > 20 ? 1 : 0);
  var windup = this.state === 'windup';
  if (windup) ctx.translate(-3, 0);
  // pernas afiadas
  ctx.strokeStyle = this.metal(ctx, '#5d7188'); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-9 + leg * 4, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -14); ctx.lineTo(7 - leg * 4, 0); ctx.stroke();
  // corpo inclinado (velocidade)
  ctx.fillStyle = this.metal(ctx, windup ? '#8a5560' : '#6a7f96');
  ctx.beginPath();
  ctx.moveTo(-14, -12); ctx.lineTo(10, -26); ctx.lineTo(15, -14); ctx.lineTo(-8, -8);
  ctx.closePath(); ctx.fill();
  // cabeça com mandíbulas
  ctx.fillStyle = this.metal(ctx, '#7d93ab');
  ctx.beginPath(); ctx.moveTo(10, -24); ctx.lineTo(22, -18); ctx.lineTo(12, -12); ctx.closePath(); ctx.fill();
  var open = windup || this.state === 'lunge' ? 4 : 1;
  ctx.strokeStyle = this.metal(ctx, '#dfeaff'); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(14, -18 - open); ctx.lineTo(22, -18); ctx.lineTo(14, -18 + open); ctx.stroke();
  // olho
  ctx.fillStyle = this.state === 'patrol' ? '#ffd66e' : '#ff5050';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.arc(8, -20, 3, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  this.drawHpBar(ctx);
};

/* ============================================================
   CARAPAÇA — transportador blindado inspirado em caranguejo.
   Percorre uma rota, bloqueia ataques frontais com o escudo e
   fica vulnerável ao virar. Derrubar = carga cai (loot).
   ============================================================ */
function Carapaca(x, y, opts) {
  Enemy.call(this, 'carapaca', x, y, opts);
  this.w = 66; this.h = 46;
  this.hp = this.maxHp = opts.hp || 90;
  this.dmg = 10;
  this.speed = opts.speed || 42;
  this.routeX1 = opts.x1 !== undefined ? opts.x1 : x - 200;
  this.routeX2 = opts.x2 !== undefined ? opts.x2 : x + 200;
  this.dropTier = opts.dropTier || 'raro';
  this.cargo = opts.cargo || null;   // ex.: {t:'weapon', id:'spear'}
  this.pushCd = 0;
  this.state = 'route';
}
Carapaca.prototype = Object.create(Enemy.prototype);

/* escudo bloqueia ataques vindos da frente */
Carapaca.prototype.damageMult = function (dir, info) {
  if (this.state === 'turn' || this.state === 'bash') return 1.4;   // vulnerável
  // dir = sentido do ataque; ataque frontal vem contra o facing
  var frontal = (dir > 0 && this.facing < 0) || (dir < 0 && this.facing > 0);
  if (frontal) return info.pierce ? 0.5 : 0;
  return 1;
};

Carapaca.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;
  var pl = world.player;
  var d = this.distToPlayer(world);
  this.pushCd -= dt;

  switch (this.state) {
    case 'route':
      this.vx = this.speed * this.facing;
      if ((this.facing > 0 && this.x > this.routeX2) || (this.facing < 0 && this.x < this.routeX1) || this.hitWall) {
        this.setState('turn');                       // momento vulnerável
        this.vx = 0;
      }
      // se o jogador ficar na frente bloqueando, empurra
      if (pl && !pl.dead && d < 70 && this.pushCd <= 0) {
        var infront = (U.cx(pl) > U.cx(this)) === (this.facing > 0);
        if (infront) this.setState('bash');
      }
      break;
    case 'turn':
      this.vx = 0;
      if (this.stateT > 1.0) { this.facing *= -1; this.setState('route'); }
      break;
    case 'bash':
      // preparo e investida curta com o escudo
      if (this.stateT < 0.4) { this.vx = 0; }
      else if (this.stateT < 0.75) {
        this.vx = this.facing * 240;
        if (pl && !pl.dead && U.aabb(this, pl)) {
          pl.takeDamage(this.dmg, this.facing);
          pl.vx = this.facing * 420;                 // empurrão forte
          pl.vy = -220;
        }
      } else if (this.stateT > 1.4) {
        this.pushCd = 2.2;
        this.setState('route');
      } else this.vx = 0;
      break;
  }
};

Carapaca.prototype.onDeath = function (world) {
  // derruba a carga transportada
  FX.toast(I18N.t('cargoDropped'), 2.2);
  LootSys.dropContent(world, U.cx(this), this.y, this.dropTier, this.cargo);
};

Carapaca.prototype.draw = function (ctx) {
  if (this.dead) return;
  ctx.save();
  ctx.translate(U.cx(this), this.y + this.h);
  ctx.scale(this.facing, 1);
  var leg = Math.sin(this.animT * 8) * (Math.abs(this.vx) > 5 ? 1 : 0);
  var vulnerable = this.state === 'turn';

  // várias pernas
  ctx.strokeStyle = this.metal(ctx, '#5a6a52'); ctx.lineWidth = 3;
  for (var i = 0; i < 4; i++) {
    var lx = -24 + i * 14;
    var lo = Math.sin(this.animT * 8 + i * 1.5) * 3 * (Math.abs(this.vx) > 5 ? 1 : 0.2);
    ctx.beginPath(); ctx.moveTo(lx, -12); ctx.lineTo(lx - 4, -4 + lo); ctx.lineTo(lx - 2, 0); ctx.stroke();
  }
  // corpo largo
  ctx.fillStyle = this.metal(ctx, vulnerable ? '#8a7a52' : '#6e7f5e');
  ctx.beginPath();
  ctx.ellipse(-2, -22, 30, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = this.metal(ctx, '#57684a');
  ctx.beginPath(); ctx.ellipse(-2, -26, 24, 9, 0, Math.PI, 0); ctx.fill();
  // compartimento de carga nas costas
  ctx.fillStyle = this.metal(ctx, '#8a6a42');
  ctx.fillRect(-22, -44, 26, 16);
  ctx.strokeStyle = '#c9a26b'; ctx.lineWidth = 2;
  ctx.strokeRect(-22, -44, 26, 16);
  ctx.beginPath(); ctx.moveTo(-22, -36); ctx.lineTo(4, -36); ctx.stroke();
  // olhos pequenos
  ctx.fillStyle = vulnerable ? '#ffd66e' : '#ff9d5c';
  ctx.beginPath(); ctx.arc(24, -28, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(28, -26, 2.5, 0, Math.PI * 2); ctx.fill();
  // grande escudo frontal
  var bash = this.state === 'bash' && this.stateT > 0.4;
  ctx.fillStyle = this.metal(ctx, vulnerable ? '#7d93ab' : '#aab6c8');
  ctx.save();
  ctx.translate(bash ? 38 : 32, -22);
  ctx.rotate(vulnerable ? 0.5 : 0);
  ctx.fillRect(-4, -20, 10, 40);
  ctx.fillStyle = this.metal(ctx, '#8fa3b8');
  ctx.fillRect(-4, -20, 10, 6); ctx.fillRect(-4, 14, 10, 6);
  ctx.restore();
  ctx.restore();
  this.drawHpBar(ctx);
};

/* ============================================================
   URSO MECÂNICO — grande e forte; alterna golpes corpo a corpo
   (pata, investida, chão) e arremessos (troncos e pedras) com
   telegraphs claros.
   ============================================================ */
function Urso(x, y, opts) {
  Enemy.call(this, 'urso', x, y, opts);
  this.w = 72; this.h = 58;
  this.hp = this.maxHp = opts.hp || 140;
  this.dmg = 12;
  this.speed = 70;
  this.detect = 460;
  this.dropTier = opts.dropTier || 'raro';
  this.state = 'idle';
  this.attackN = 0;
}
Urso.prototype = Object.create(Enemy.prototype);

Urso.prototype.pickAttack = function (d) {
  this.attackN++;
  if (d < 100) return U.pick(['swipe', 'slamPrep']);
  if (d < 260) return U.pick(['chargePrep', 'slamPrep', 'throwPrep']);
  return 'throwPrep';
};

Urso.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;
  var pl = world.player;
  var d = this.distToPlayer(world);

  switch (this.state) {
    case 'idle':
      this.vx = 0;
      if (d < this.detect) this.setState('approach');
      break;
    case 'approach':
      this.facePlayer(world);
      this.vx = this.speed * this.facing;
      if (this.hitWall && this.onGround) this.vy = -380;
      if (this.stateT > 0.8 && d < 420) this.setState(this.pickAttack(d));
      if (d > this.detect * 1.4) this.setState('idle');
      break;

    case 'swipe':                                    // golpe com a pata
      this.vx = 0;
      if (this.stateT > 0.45 && !this.didHit) {      // telegraph 0.45s
        this.didHit = true;
        AudioSys.sfx('slash');
        var hb = { x: this.facing > 0 ? this.x + this.w - 10 : this.x - 60, y: this.y, w: 70, h: this.h };
        if (pl && !pl.dead && U.aabb(hb, pl)) pl.takeDamage(18, this.facing);
        FX.addShake(4, 0.15);
      }
      if (this.stateT > 0.9) { this.didHit = false; this.setState('approach'); }
      break;

    case 'chargePrep':                               // investida
      this.vx = 0; this.facePlayer(world);
      if (this.stateT > 0.6) { this.setState('charge'); AudioSys.sfx('roar'); }
      break;
    case 'charge':
      this.vx = this.facing * 340;
      this.touchPlayer(world, 15);
      if (this.hitWall) { FX.addShake(6, 0.2); AudioSys.sfx('stomp'); this.setState('stunned'); }
      else if (this.stateT > 1.1) this.setState('approach');
      break;
    case 'stunned':                                  // bateu na parede: abertura
      this.vx = 0;
      if (this.stateT > 1.3) this.setState('approach');
      break;

    case 'slamPrep':                                 // ataque no chão
      this.vx = 0;
      if (this.stateT > 0.55) {
        this.setState('slam');
        AudioSys.sfx('stomp');
        FX.addShake(8, 0.3);
        FX.burst(U.cx(this), this.y + this.h, { n: 14, colors: ['#8a8f99', '#c9a26b'], spMax: 260, up: 150, life: 0.6 });
        // onda de choque atinge jogador no chão próximo
        if (pl && !pl.dead && pl.onGround && Math.abs(U.cx(pl) - U.cx(this)) < 190) {
          pl.takeDamage(14, U.cx(pl) > U.cx(this) ? 1 : -1);
        }
      }
      break;
    case 'slam':
      if (this.stateT > 0.8) this.setState('approach');
      break;

    case 'throwPrep':                                // levanta os braços (telegraph)
      this.vx = 0; this.facePlayer(world);
      if (this.stateT > 0.65) {
        this.setState('throw');
        var isLog = Math.random() < 0.5;
        var tx = pl ? U.cx(pl) : U.cx(this) + this.facing * 300;
        var dx = tx - U.cx(this);
        var vx = U.clamp(dx * 1.1, -420, 420);
        Projectiles.spawn({
          type: isLog ? 'log' : 'rock',
          x: U.cx(this), y: this.y - 10,
          vx: vx, vy: -330,
          grav: 900,
          dmg: isLog ? 14 : 11,
          friendly: false,
          life: 3,
          w: isLog ? 34 : 18, h: isLog ? 10 : 18
        });
        AudioSys.sfx('bow');
      }
      break;
    case 'throw':
      if (this.stateT > 0.5) this.setState(this.attackN % 2 === 0 ? 'approach' : 'throwPrep');
      break;
  }
  if (this.state !== 'charge') this.touchPlayer(world);
};

Urso.prototype.draw = function (ctx) {
  if (this.dead) return;
  ctx.save();
  ctx.translate(U.cx(this), this.y + this.h);
  ctx.scale(this.facing, 1);
  var walk = Math.sin(this.animT * 7) * (Math.abs(this.vx) > 10 ? 1 : 0);
  var prep = /Prep$/.test(this.state);
  var raise = this.state === 'throwPrep' ? Math.min(this.stateT * 3, 1) : 0;
  var slamPrep = this.state === 'slamPrep' ? Math.min(this.stateT * 2.5, 1) : 0;

  // pernas grossas
  ctx.fillStyle = this.metal(ctx, '#5d5348');
  ctx.fillRect(-28 + walk * 3, -18, 12, 18);
  ctx.fillRect(8 - walk * 3, -18, 12, 18);
  ctx.fillRect(-20 - walk * 3, -16, 12, 16);
  ctx.fillRect(16 + walk * 3, -16, 12, 16);
  // corpo maciço
  ctx.fillStyle = this.metal(ctx, prep ? '#8a6a52' : '#6e5f4e');
  ctx.beginPath();
  ctx.ellipse(0, -36 - slamPrep * 6, 34, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // placas nas costas
  ctx.fillStyle = this.metal(ctx, '#57493c');
  ctx.beginPath(); ctx.ellipse(-6, -46 - slamPrep * 6, 22, 10, 0, Math.PI, 0); ctx.fill();
  // cabeça
  ctx.fillStyle = this.metal(ctx, '#7d6a56');
  ctx.beginPath(); ctx.ellipse(28, -44, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
  // focinho
  ctx.fillStyle = this.metal(ctx, '#8fa3b8');
  ctx.fillRect(36, -46, 10, 8);
  // olhos
  ctx.fillStyle = prep || this.state === 'charge' ? '#ff5050' : '#ffd66e';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.arc(30, -47, 3, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // braços (levantam no arremesso)
  ctx.strokeStyle = this.metal(ctx, '#5d5348'); ctx.lineWidth = 9;
  ctx.save();
  ctx.translate(16, -44);
  ctx.rotate(-raise * 1.8 + (this.state === 'swipe' && this.stateT > 0.45 ? 1.2 : 0));
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, 16); ctx.stroke();
  // garras
  ctx.strokeStyle = '#dfeaff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(20, 20); ctx.moveTo(12, 18); ctx.lineTo(16, 24); ctx.stroke();
  ctx.restore();
  // pedra/tronco na mão durante o preparo
  if (raise > 0.5) {
    ctx.fillStyle = '#8a8f99';
    ctx.beginPath(); ctx.arc(10, -70, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  this.drawHpBar(ctx);
};

/* ============================================================
   DINOSSAURO MECÂNICO — pesado e resistente; passos com impacto,
   investida, golpe de cauda, mordida e núcleo vulnerável
   temporário. Usado como inimigo avançado / mini-chefe.
   ============================================================ */
function Dino(x, y, opts) {
  Enemy.call(this, 'dino', x, y, opts);
  this.w = 110; this.h = 78;
  this.hp = this.maxHp = opts.hp || 300;
  this.dmg = 14;
  this.speed = 60;
  this.detect = 520;
  this.dropTier = 'epico';
  this.state = 'idle';
  this.attacks = 0;
  this.coreOpen = 0;          // >0 = núcleo exposto
  this.stepT = 0;
}
Dino.prototype = Object.create(Enemy.prototype);

/* núcleo exposto toma dano dobrado; blindado toma pouco */
Dino.prototype.damageMult = function (dir, info) {
  return this.coreOpen > 0 ? 2 : 0.35;
};

Dino.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;
  var pl = world.player;
  var d = this.distToPlayer(world);
  if (this.coreOpen > 0) this.coreOpen -= dt;

  // passos pesados tremem a tela
  if (Math.abs(this.vx) > 20 && this.onGround) {
    this.stepT -= dt;
    if (this.stepT <= 0) { this.stepT = 0.5; FX.addShake(2, 0.1); AudioSys.sfx('stomp'); }
  }

  switch (this.state) {
    case 'idle':
      this.vx = 0;
      if (d < this.detect) { this.setState('walk'); AudioSys.sfx('roar'); }
      break;
    case 'walk':
      this.facePlayer(world);
      this.vx = this.speed * this.facing;
      if (this.stateT > 1.2) {
        var behind = pl && ((U.cx(pl) < U.cx(this)) === (this.facing > 0));
        if (behind && d < 150) this.setState('tailPrep');
        else if (d < 130) this.setState('bitePrep');
        else this.setState('chargePrep');
      }
      break;
    case 'bitePrep':
      this.vx = 0;
      if (this.stateT > 0.5) {
        this.setState('bite');
        AudioSys.sfx('slash');
        var hb = { x: this.facing > 0 ? this.x + this.w - 20 : this.x - 70, y: this.y, w: 90, h: this.h * 0.7 };
        if (pl && !pl.dead && U.aabb(hb, pl)) pl.takeDamage(20, this.facing);
        this.afterAttack();
      }
      break;
    case 'bite':
      if (this.stateT > 0.6) this.setState('walk');
      break;
    case 'tailPrep':
      this.vx = 0;
      if (this.stateT > 0.5) {
        this.setState('tail');
        AudioSys.sfx('slash');
        var hb2 = { x: this.facing > 0 ? this.x - 80 : this.x + this.w - 10, y: this.y, w: 90, h: this.h };
        if (pl && !pl.dead && U.aabb(hb2, pl)) { pl.takeDamage(16, -this.facing); }
        FX.addShake(5, 0.2);
        this.afterAttack();
      }
      break;
    case 'tail':
      if (this.stateT > 0.6) this.setState('walk');
      break;
    case 'chargePrep':
      this.vx = 0; this.facePlayer(world);
      if (this.stateT > 0.7) { this.setState('charge'); AudioSys.sfx('roar'); }
      break;
    case 'charge':
      this.vx = this.facing * 300;
      this.touchPlayer(world, 18);
      if (this.hitWall || this.stateT > 1.4) {
        FX.addShake(7, 0.25); AudioSys.sfx('stomp');
        this.afterAttack();
        this.setState('walk');
      }
      break;
  }
  this.touchPlayer(world);
};

Dino.prototype.afterAttack = function () {
  this.attacks++;
  if (this.attacks % 3 === 0) {
    this.coreOpen = 3.0;                      // ponto vulnerável temporário
    FX.toast(I18N.t('weakpoint'), 1.6);
    AudioSys.sfx('checkpoint');
  }
};

Dino.prototype.draw = function (ctx) {
  if (this.dead) return;
  ctx.save();
  ctx.translate(U.cx(this), this.y + this.h);
  ctx.scale(this.facing, 1);
  var walk = Math.sin(this.animT * 6) * (Math.abs(this.vx) > 10 ? 1 : 0);
  var prep = /Prep$/.test(this.state);

  // pernas colunares
  ctx.fillStyle = this.metal(ctx, '#4a5568');
  ctx.fillRect(-34 + walk * 4, -30, 16, 30);
  ctx.fillRect(14 - walk * 4, -30, 16, 30);
  // cauda
  ctx.strokeStyle = this.metal(ctx, '#5d7188');
  ctx.lineWidth = 10;
  var tailUp = this.state === 'tailPrep' ? -20 : 0;
  ctx.beginPath();
  ctx.moveTo(-30, -46);
  ctx.quadraticCurveTo(-60, -50 + tailUp, -78, -34 + tailUp * 1.6);
  ctx.stroke();
  // corpo blindado
  ctx.fillStyle = this.metal(ctx, '#5d7188');
  ctx.beginPath(); ctx.ellipse(-2, -48, 44, 24, 0, 0, Math.PI * 2); ctx.fill();
  // placas dorsais
  ctx.fillStyle = this.metal(ctx, '#41597a');
  for (var i = -3; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 12 - 4, -66); ctx.lineTo(i * 12, -78); ctx.lineTo(i * 12 + 4, -66);
    ctx.closePath(); ctx.fill();
  }
  // núcleo (vulnerável quando aberto)
  if (this.coreOpen > 0) {
    var pulse = 0.6 + Math.sin(this.animT * 10) * 0.4;
    ctx.fillStyle = 'rgba(255,80,80,' + pulse + ')';
    ctx.shadowColor = '#ff5050'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(0, -48, 9, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = this.metal(ctx, '#374a63');
    ctx.beginPath(); ctx.arc(0, -48, 9, 0, Math.PI * 2); ctx.fill();
  }
  // pescoço + cabeça
  ctx.fillStyle = this.metal(ctx, '#5d7188');
  ctx.beginPath();
  ctx.moveTo(30, -58); ctx.lineTo(52, -72); ctx.lineTo(60, -60); ctx.lineTo(38, -44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = this.metal(ctx, '#6a7f96');
  ctx.beginPath(); ctx.ellipse(60, -68, 16, 9, -0.2, 0, Math.PI * 2); ctx.fill();
  // mandíbula
  var jaw = this.state === 'bitePrep' ? this.stateT * 14 : (this.state === 'bite' ? 2 : 4);
  ctx.fillStyle = this.metal(ctx, '#4a5568');
  ctx.beginPath();
  ctx.moveTo(52, -62); ctx.lineTo(76, -58 + jaw); ctx.lineTo(52, -56 + jaw * 0.5);
  ctx.closePath(); ctx.fill();
  // dentes
  ctx.fillStyle = '#dfeaff';
  ctx.fillRect(66, -62, 3, 4); ctx.fillRect(60, -63, 3, 4);
  // olho
  ctx.fillStyle = prep || this.state === 'charge' ? '#ff5050' : '#ffd66e';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(58, -70, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  this.drawHpBar(ctx);
};

/* ============================================================
   AVE ROBÓTICA — voadora; paira, mergulha e solta projéteis.
   Pouca vida, difícil de acertar.
   ============================================================ */
function Ave(x, y, opts) {
  Enemy.call(this, 'ave', x, y, opts);
  this.w = 36; this.h = 24;
  this.hp = this.maxHp = 18;
  this.dmg = 9;
  this.noGravity = true;
  this.anchorX = x; this.anchorY = y;
  this.state = 'hover';
  this.diveTarget = { x: 0, y: 0 };
  this.detect = 420;
}
Ave.prototype = Object.create(Enemy.prototype);

Ave.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;
  var pl = world.player;
  var d = this.distToPlayer(world);

  switch (this.state) {
    case 'hover':
      // paira em volta da âncora com movimento senoidal
      var tx = this.anchorX + Math.sin(this.animT * 1.2) * 90;
      var ty = this.anchorY + Math.sin(this.animT * 2.1) * 24;
      this.vx = (tx - this.x) * 2.4;
      this.vy = (ty - this.y) * 2.4;
      this.facing = this.vx > 0 ? 1 : -1;
      if (pl && d < this.detect && this.stateT > 1.2) {
        if (Math.random() < 0.5 && U.cy(pl) > this.y) this.setState('divePrep');
        else this.setState('shoot');
      }
      break;
    case 'divePrep':
      this.vx *= 0.85; this.vy = -40;
      if (pl) { this.diveTarget.x = U.cx(pl); this.diveTarget.y = U.cy(pl); }
      if (this.stateT > 0.5) { this.setState('dive'); AudioSys.sfx('laserAim'); }
      break;
    case 'dive':
      var ang = Math.atan2(this.diveTarget.y - this.y, this.diveTarget.x - this.x);
      this.vx = Math.cos(ang) * 380;
      this.vy = Math.sin(ang) * 380;
      this.facing = this.vx > 0 ? 1 : -1;
      this.touchPlayer(world, 12);
      if (this.stateT > 0.7 || U.dist(this.x, this.y, this.diveTarget.x, this.diveTarget.y) < 24) {
        this.setState('climb');
      }
      break;
    case 'climb':
      this.vy = -220; this.vx = this.facing * 120;
      if (this.stateT > 0.8) {
        // reposiciona rápido em um novo ponto
        this.anchorX = this.x + U.rnd(-120, 120);
        this.anchorY = Math.max(this.y - 40, 90);
        this.setState('hover');
      }
      break;
    case 'shoot':
      this.vx *= 0.9; this.vy = Math.sin(this.animT * 4) * 20;
      if (!this.shotN) this.shotN = 0;
      if (this.stateT > 0.4 + this.shotN * 0.25 && this.shotN < 3) {
        this.shotN++;
        Projectiles.spawn({
          type: 'feather',
          x: U.cx(this), y: this.y + this.h,
          vx: U.rnd(-40, 40), vy: 260,
          dmg: 7, friendly: false, life: 2.4, w: 10, h: 4
        });
        AudioSys.sfx('shoot');
      }
      if (this.stateT > 1.4) { this.shotN = 0; this.setState('hover'); }
      break;
  }
  // mantém dentro do mundo
  this.y = U.clamp(this.y, 40, world.height - 60);
  this.touchPlayer(world, 7);
};

Ave.prototype.draw = function (ctx) {
  if (this.dead) return;
  ctx.save();
  ctx.translate(U.cx(this), U.cy(this));
  ctx.scale(this.facing, 1);
  var flap = Math.sin(this.animT * 12);
  // asas
  ctx.fillStyle = this.metal(ctx, '#7d93ab');
  ctx.save();
  ctx.rotate(-flap * 0.5);
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-24, -10 - flap * 6); ctx.lineTo(-8, -2); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.rotate(flap * 0.3);
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-20, 10 + flap * 5); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
  ctx.restore();
  // corpo
  ctx.fillStyle = this.metal(ctx, '#8fa3b8');
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
  // cabeça e bico
  ctx.fillStyle = this.metal(ctx, '#aab6c8');
  ctx.beginPath(); ctx.arc(12, -2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath(); ctx.moveTo(16, -3); ctx.lineTo(22, -1); ctx.lineTo(16, 1); ctx.closePath(); ctx.fill();
  // olho
  ctx.fillStyle = this.state === 'dive' || this.state === 'divePrep' ? '#ff5050' : '#6ee7ff';
  ctx.beginPath(); ctx.arc(12, -3, 2, 0, Math.PI * 2); ctx.fill();
  // cauda
  ctx.fillStyle = this.metal(ctx, '#6a7f96');
  ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-20, -3); ctx.lineTo(-20, 3); ctx.closePath(); ctx.fill();
  ctx.restore();
  this.drawHpBar(ctx);
};

/* ---------- fábrica ---------- */
var Enemies = {
  create: function (type, x, y, opts) {
    switch (type) {
      case 'vigia': return new Vigia(x, y, opts || {});
      case 'caca': return new Caca(x, y, opts || {});
      case 'carapaca': return new Carapaca(x, y, opts || {});
      case 'urso': return new Urso(x, y, opts || {});
      case 'dino': return new Dino(x, y, opts || {});
      case 'ave': return new Ave(x, y, opts || {});
    }
    return new Vigia(x, y, opts || {});
  }
};
