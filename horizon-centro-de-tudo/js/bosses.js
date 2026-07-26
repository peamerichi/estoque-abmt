/* ============================================================
   BOSSES — chefes das fases.
   Usam o mesmo sistema de dano dos inimigos (classe Enemy),
   com mais vida, fases, telegraphs e janelas de vulnerabilidade.
   ============================================================ */

/* desenha a versão ampliada de um inimigo, escalando em torno dos pés */
function drawScaled(self, ctx, parentDraw, k) {
  var fx = U.cx(self), fy = self.y + self.h;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(k, k);
  ctx.translate(-fx, -fy);
  parentDraw.call(self, ctx);
  ctx.restore();
}

/* ---------- VIGIA PRIME (chefe da fase 1) ----------
   Vigia gigante: lasers mais rápidos, rajada tripla e
   convoca pequenos Vigias de apoio na metade da vida. */
function VigiaPrime(x, y, opts) {
  Vigia.call(this, x, y, opts || {});
  this.type = 'vigiaPrime';
  this.w = 54; this.h = 66;
  this.hp = this.maxHp = 130;
  this.laserDmg = 13;
  this.aimTime = 0.7;
  this.detect = 560;
  this.speed = 60;
  this.isBoss = true;
  this.nameKey = 'boss_vigia';
  this.dropTier = 'epico';
  this.burst = 0;
  this.summoned = false;
  this.scaleK = 1.95;
}
VigiaPrime.prototype = Object.create(Vigia.prototype);

VigiaPrime.prototype.update = function (dt, world) {
  Vigia.prototype.update.call(this, dt, world);
  // rajada: depois de disparar, mira de novo rapidamente (até 3 vezes)
  if (this.state === 'cooldown' && this.stateT > 0.35 && this.burst < 2 && this.distToPlayer(world) < this.detect) {
    this.burst++;
    this.aimTime = 0.45;
    this.setState('aim');
  } else if (this.state === 'patrol' || this.stateT > 1.0) {
    if (this.state === 'cooldown' && this.stateT > 1.0) { this.burst = 0; this.aimTime = 0.7; }
  }
  // metade da vida: chama apoio (uma vez)
  if (!this.summoned && this.hp < this.maxHp / 2) {
    this.summoned = true;
    AudioSys.sfx('roar');
    FX.toast(I18N.t('bossWarning'), 1.6);
    world.enemies.push(Enemies.create('vigia', this.x - 160, this.y, { x1: this.x - 240, x2: this.x - 60 }));
    world.enemies.push(Enemies.create('caca', this.x + 140, this.y, {}));
  }
};

VigiaPrime.prototype.draw = function (ctx) {
  var beam = this.beam; this.beam = null;         // desenha o raio sem escala
  drawScaled(this, ctx, Vigia.prototype.draw, this.scaleK);
  this.beam = beam;
  if (this.beam && this.beam.t > 0) {
    this.beam.t -= 1 / 60;
    ctx.strokeStyle = '#ff5050';
    ctx.shadowColor = '#ff5050'; ctx.shadowBlur = 12;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(this.beam.x1, this.beam.y1); ctx.lineTo(this.beam.x2, this.beam.y2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
};

/* ---------- CARAPAÇA REFORÇADO (chefe da fase 2) ----------
   Escudo maior, investidas de empurrão mais frequentes e
   longas janelas de vulnerabilidade ao virar. */
function CarapacaBoss(x, y, opts) {
  opts = opts || {};
  opts.hp = 240;
  Carapaca.call(this, x, y, opts);
  this.type = 'carapacaBoss';
  this.w = 100; this.h = 68;
  this.dmg = 14;
  this.speed = 65;
  this.isBoss = true;
  this.nameKey = 'boss_carapaca';
  this.dropTier = 'epico';
  this.scaleK = 1.55;
  this.enraged = false;
}
CarapacaBoss.prototype = Object.create(Carapaca.prototype);

CarapacaBoss.prototype.update = function (dt, world) {
  Carapaca.prototype.update.call(this, dt, world);
  var pl = world.player;
  // fase 2: abaixo de metade da vida fica mais agressivo
  if (!this.enraged && this.hp < this.maxHp / 2) {
    this.enraged = true;
    this.speed = 95;
    FX.toast(I18N.t('bossWarning'), 1.6);
    AudioSys.sfx('roar');
  }
  // persegue o jogador em vez de seguir rota fixa
  if (this.state === 'route' && pl && !pl.dead && this.stateT > 0.4) {
    var dir = U.cx(pl) > U.cx(this) ? 1 : -1;
    if (dir !== this.facing && Math.abs(U.cx(pl) - U.cx(this)) > 90) this.setState('turn');
    var d = this.distToPlayer(world);
    if (d < 200 && this.pushCd <= 0 && dir === this.facing) this.setState('bash');
  }
};

CarapacaBoss.prototype.draw = function (ctx) {
  drawScaled(this, ctx, Carapaca.prototype.draw, this.scaleK);
};

/* ---------- URSO ALFA (chefe da fase 3) ----------
   Padrões mais rápidos e arremesso duplo. */
function UrsoAlfa(x, y, opts) {
  opts = opts || {};
  opts.hp = 300;
  Urso.call(this, x, y, opts);
  this.type = 'ursoAlfa';
  this.w = 96; this.h = 76;
  this.speed = 95;
  this.isBoss = true;
  this.nameKey = 'boss_urso';
  this.dropTier = 'epico';
  this.scaleK = 1.35;
}
UrsoAlfa.prototype = Object.create(Urso.prototype);

UrsoAlfa.prototype.pickAttack = function (d) {
  this.attackN++;
  if (this.hp < this.maxHp / 2 && this.attackN % 3 === 0) return 'throwPrep'; // fase 2: mais arremessos
  return Urso.prototype.pickAttack.call(this, d);
};

UrsoAlfa.prototype.draw = function (ctx) {
  drawScaled(this, ctx, Urso.prototype.draw, this.scaleK);
};

/* ---------- AVE RAINHA (chefe da fase 4) ----------
   Ave gigante: mergulhos, chuva de projéteis e convoca
   aves menores em 2/3 e 1/3 da vida. */
function AveRainha(x, y, opts) {
  Ave.call(this, x, y, opts || {});
  this.type = 'aveRainha';
  this.w = 78; this.h = 52;
  this.hp = this.maxHp = 200;
  this.dmg = 12;
  this.isBoss = true;
  this.nameKey = 'boss_ave';
  this.dropTier = 'epico';
  this.scaleK = 2.2;
  this.summons = 0;
  this.detect = 620;
}
AveRainha.prototype = Object.create(Ave.prototype);

AveRainha.prototype.update = function (dt, world) {
  Ave.prototype.update.call(this, dt, world);
  // rajada em leque no estado 'shoot'
  if (this.state === 'shoot' && this.shotN === 3 && !this.fanDone) {
    this.fanDone = true;
    for (var i = -2; i <= 2; i++) {
      Projectiles.spawn({
        type: 'feather',
        x: U.cx(this), y: this.y + this.h,
        vx: i * 90, vy: 240,
        dmg: 8, friendly: false, life: 2.6, w: 10, h: 4
      });
    }
    AudioSys.sfx('shoot');
  }
  if (this.state !== 'shoot') this.fanDone = false;

  // convoca aves menores em marcos de vida
  var marks = [this.maxHp * 0.66, this.maxHp * 0.33];
  if (this.summons < marks.length && this.hp < marks[this.summons]) {
    this.summons++;
    FX.toast(I18N.t('bossWarning'), 1.6);
    AudioSys.sfx('roar');
    world.enemies.push(Enemies.create('ave', this.x - 150, Math.max(this.y - 60, 80), {}));
    world.enemies.push(Enemies.create('ave', this.x + 150, Math.max(this.y - 40, 80), {}));
  }
};

AveRainha.prototype.draw = function (ctx) {
  drawScaled(this, ctx, Ave.prototype.draw, this.scaleK);
};

/* ---------- SERAH — batalha final em 3 partes ----------
   Parte 1: ataques diretos (disparos, investidas, armadilhas).
   Parte 2: escudo ativo, convoca máquinas das fases anteriores.
   Parte 3: armadura de combate com pontos vulneráveis.        */
function Serah(x, y, opts) {
  Enemy.call(this, 'serah', x, y, opts || {});
  this.w = 30; this.h = 52;
  this.hp = this.maxHp = 620;
  this.dmg = 12;
  this.isBoss = true;
  this.nameKey = 'boss_serah';
  this.dropTier = 'epico';
  this.phase = 1;
  this.state = 'idle';
  this.minions = [];
  this.waveN = 0;
  this.coreOpen = 0;
  this.attacksSincePeek = 0;
  this.sinceWave = 0;
  this.arenaX1 = opts.x1 || x - 380;
  this.arenaX2 = opts.x2 || x + 120;
}
Serah.prototype = Object.create(Enemy.prototype);

Serah.prototype.damageMult = function (dir, info) {
  if (this.phase === 2) return this.minionsAlive() ? 0 : 1.2;
  if (this.phase === 3) return this.coreOpen > 0 ? 1.6 : 0.15;
  return 1;
};

Serah.prototype.minionsAlive = function () {
  for (var i = 0; i < this.minions.length; i++) if (!this.minions[i].dead) return true;
  return false;
};

Serah.prototype.teleportNear = function (world) {
  var pl = world.player;
  var tx = pl ? U.cx(pl) + U.pick([-220, -160, 160, 220]) : this.x;
  tx = U.clamp(tx, this.arenaX1, this.arenaX2);
  FX.burst(U.cx(this), U.cy(this), { n: 12, color: '#b06cf0', spMax: 200, life: 0.4, grav: 0, glow: true });
  this.x = tx;
  FX.burst(U.cx(this), U.cy(this), { n: 12, color: '#b06cf0', spMax: 200, life: 0.4, grav: 0, glow: true });
  AudioSys.sfx('swap');
};

Serah.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;
  var pl = world.player;
  var d = this.distToPlayer(world);
  if (this.coreOpen > 0) this.coreOpen -= dt;
  this.sinceWave += dt;

  /* transições de fase */
  if (this.phase === 1 && this.hp <= this.maxHp * 0.66) {
    this.phase = 2;
    this.setState('summonPrep');
    FX.toast(I18N.t('serah_p2'), 2.5);
    AudioSys.sfx('roar');
    FX.screenFlash('#b06cf0', 0.4);
  } else if (this.phase === 2 && this.hp <= this.maxHp * 0.33) {
    this.phase = 3;
    this.setState('armorUp');
    FX.toast(I18N.t('serah_p3'), 2.5);
    AudioSys.sfx('roar');
    FX.screenFlash('#ff5050', 0.4);
  }

  switch (this.state) {
    case 'idle':
      this.vx = 0;
      this.facePlayer(world);
      if (this.stateT > 0.6) this.nextAction(world, d);
      break;

    /* ----- Parte 1 / geral ----- */
    case 'shootPrep':
      this.vx = 0; this.facePlayer(world);
      if (this.stateT > 0.4) {
        this.setState('shoot');
        this.shotI = 0;
      }
      break;
    case 'shoot':
      this.vx = 0;
      if (this.shotI < 3 && this.stateT > this.shotI * 0.22) {
        this.shotI++;
        var ang = pl ? Math.atan2(U.cy(pl) - (this.y + 16), U.cx(pl) - U.cx(this)) : 0;
        Projectiles.spawn({
          type: 'energy',
          x: U.cx(this) + this.facing * 16, y: this.y + 16,
          vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
          dmg: 11, friendly: false, life: 2.4, w: 12, h: 12, color: '#b06cf0'
        });
        AudioSys.sfx('shoot');
      }
      if (this.stateT > 0.9) this.setState('idle');
      break;
    case 'dashPrep':
      this.vx = 0; this.facePlayer(world);
      if (this.stateT > 0.35) { this.setState('dash'); AudioSys.sfx('slash'); }
      break;
    case 'dash':
      this.vx = this.facing * 460;
      this.touchPlayer(world, 14);
      if (this.stateT > 0.35) { this.vx = 0; this.setState('idle'); }
      break;
    case 'trap':
      this.vx = 0;
      if (this.stateT > 0.3 && !this.trapDone) {
        this.trapDone = true;
        for (var i = -1; i <= 1; i++) {
          Projectiles.spawn({
            type: 'mine',
            x: U.cx(this) + i * 90 + U.rnd(-20, 20), y: this.y,
            vx: 0, vy: -120,
            dmg: 13, friendly: false, life: 12, fuse: 1.0, w: 12, h: 12
          });
        }
        AudioSys.sfx('bow');
      }
      if (this.stateT > 0.7) { this.trapDone = false; this.setState('idle'); }
      break;
    case 'teleport':
      if (this.stateT > 0.15) { this.teleportNear(world); this.setState('idle'); }
      break;

    /* ----- Parte 2: convocação ----- */
    case 'summonPrep':
      this.vx = 0;
      if (this.stateT > 1.0) this.doSummon(world);
      break;
    case 'shielded':
      // invulnerável enquanto as máquinas vivem; flutua e teleporta
      this.vx = 0;
      if (this.stateT > 3.5) { this.teleportNear(world); this.stateT = 0; }
      if (!this.minionsAlive()) {
        this.setState('idle');
        FX.toast(I18N.t('weakpoint'), 1.6);
      }
      break;

    /* ----- Parte 3: armadura ----- */
    case 'armorUp':
      this.vx = 0;
      this.noTarget = true;
      if (this.stateT > 1.4) {
        this.noTarget = false;
        this.w = 56; this.h = 74;
        this.y -= 24;
        FX.explosion(U.cx(this), U.cy(this), true);
        this.setState('idle');
      }
      break;
    case 'stompWalk':
      this.facePlayer(world);
      this.vx = this.facing * 120;
      if (Math.floor(this.stateT * 2) !== Math.floor((this.stateT - dt) * 2)) {
        FX.addShake(3, 0.1); AudioSys.sfx('stomp');
      }
      this.touchPlayer(world, 14);
      if (this.stateT > 1.6) { this.afterArmorAttack(); this.setState('idle'); }
      break;
    case 'missilePrep':
      this.vx = 0;
      if (this.stateT > 0.6) {
        this.setState('missiles');
        this.shotI = 0;
      }
      break;
    case 'missiles':
      if (this.shotI < 4 && this.stateT > this.shotI * 0.3) {
        this.shotI++;
        var mx = pl ? U.cx(pl) + U.rnd(-60, 60) : U.cx(this);
        Projectiles.spawn({
          type: 'missile',
          x: U.cx(this), y: this.y - 6,
          vx: (mx - U.cx(this)) * 0.9, vy: -420,
          grav: 700,
          dmg: 15, friendly: false, life: 3.2, w: 14, h: 6
        });
        AudioSys.sfx('shoot');
      }
      if (this.stateT > 1.6) { this.afterArmorAttack(); this.setState('idle'); }
      break;
    case 'sweepPrep':
      this.vx = 0; this.facePlayer(world);
      if (this.stateT > 0.7) {
        this.setState('sweep');
        AudioSys.sfx('laser');
        // varredura de laser rente ao chão: pular para desviar
        if (pl && !pl.dead && pl.onGround && Math.abs(U.cy(pl) - (this.y + this.h * 0.7)) < 60 &&
            Math.abs(U.cx(pl) - U.cx(this)) < 420) {
          pl.takeDamage(16, U.cx(pl) > U.cx(this) ? 1 : -1);
        }
        this.sweepFx = 0.3;
      }
      break;
    case 'sweep':
      if (this.stateT > 0.6) { this.afterArmorAttack(); this.setState('idle'); }
      break;
  }
  this.x = U.clamp(this.x, this.arenaX1, this.arenaX2);
};

Serah.prototype.nextAction = function (world, d) {
  if (this.phase === 1) {
    var acts = ['shootPrep', 'teleport', 'trap'];
    if (d < 140) acts.push('dashPrep', 'dashPrep');
    else acts.push('shootPrep');
    this.setState(U.pick(acts));
  } else if (this.phase === 2) {
    // entre ondas fica vulnerável e ataca pouco
    if (!this.minionsAlive() && this.sinceWave > 9 && this.waveN < 3 && this.hp > this.maxHp * 0.4) {
      this.doSummon(world);
    } else {
      this.setState(U.pick(['shootPrep', 'teleport', 'shootPrep']));
    }
  } else {
    this.setState(U.pick(['stompWalk', 'missilePrep', 'sweepPrep']));
  }
};

Serah.prototype.doSummon = function (world) {
  this.waveN++;
  this.sinceWave = 0;
  this.minions = [];
  var defs;
  if (this.waveN === 1) defs = [['vigia', -260], ['caca', -180], ['caca', 100]];
  else if (this.waveN === 2) defs = [['ave', -200], ['ave', 160], ['vigia', 120]];
  else defs = [['carapaca', -240]];
  var self = this;
  defs.forEach(function (dd) {
    var e = Enemies.create(dd[0], U.clamp(self.x + dd[1], self.arenaX1, self.arenaX2 - 60),
      dd[0] === 'ave' ? self.y - 120 : self.y, dd[0] === 'carapaca' ? { hp: 120, dropTier: 'raro' } : {});
    world.enemies.push(e);
    self.minions.push(e);
    FX.burst(U.cx(e), U.cy(e), { n: 10, color: '#b06cf0', spMax: 180, life: 0.5, grav: 0, glow: true });
  });
  AudioSys.sfx('roar');
  this.setState('shielded');
};

Serah.prototype.afterArmorAttack = function () {
  this.attacksSincePeek++;
  if (this.attacksSincePeek >= 2) {
    this.attacksSincePeek = 0;
    this.coreOpen = 2.6;                          // janela de vulnerabilidade
    FX.toast(I18N.t('weakpoint'), 1.5);
    AudioSys.sfx('checkpoint');
  }
};

Serah.prototype.onDeath = function (world) {
  Game.onSerahDefeated();
};

Serah.prototype.draw = function (ctx, time) {
  if (this.dead) return;
  ctx.save();
  ctx.translate(U.cx(this), this.y + this.h);
  ctx.scale(this.facing, 1);
  var breathe = Math.sin(this.animT * 2);

  if (this.phase < 3 || this.state === 'armorUp') {
    /* forma humana */
    var shielded = this.state === 'shielded' || this.state === 'summonPrep';
    if (shielded) {
      ctx.globalAlpha = 0.3 + Math.sin(this.animT * 6) * 0.1;
      ctx.fillStyle = '#b06cf0';
      ctx.beginPath(); ctx.ellipse(0, -26, 26, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // capa
    ctx.fillStyle = this.hurtFlash > 0 ? '#fff' : '#3a2a4a';
    ctx.beginPath();
    ctx.moveTo(-2, -44);
    ctx.quadraticCurveTo(-16, -24 + breathe, -10, -2);
    ctx.lineTo(2, -6);
    ctx.closePath(); ctx.fill();
    // pernas
    ctx.strokeStyle = this.hurtFlash > 0 ? '#fff' : '#2a2335'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(4, -10); ctx.lineTo(5, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(-4, -11); ctx.lineTo(-3, 0); ctx.stroke();
    // torso
    ctx.strokeStyle = this.hurtFlash > 0 ? '#fff' : '#4a3a63'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, -38 - breathe); ctx.stroke();
    // braço com emissor de energia
    ctx.strokeStyle = this.hurtFlash > 0 ? '#fff' : '#4a3a63'; ctx.lineWidth = 4;
    var aim = this.state === 'shootPrep' || this.state === 'shoot' ? -0.2 : 0.6;
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(9, -30 + aim * 8); ctx.stroke();
    ctx.fillStyle = '#b06cf0';
    ctx.shadowColor = '#b06cf0'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(11, -30 + aim * 8, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    // cabeça com visor
    ctx.fillStyle = this.hurtFlash > 0 ? '#fff' : '#d8b8a0';
    ctx.beginPath(); ctx.arc(1, -44 - breathe, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2335';
    ctx.beginPath(); ctx.arc(0, -46 - breathe, 6, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillStyle = '#e84a8a';
    ctx.shadowColor = '#e84a8a'; ctx.shadowBlur = 6;
    ctx.fillRect(2, -46 - breathe, 5, 2);
    ctx.shadowBlur = 0;
  } else {
    /* armadura de combate (parte 3) */
    var core = this.coreOpen > 0;
    // pernas mecânicas
    ctx.fillStyle = this.hurtFlash > 0 ? '#fff' : '#4a3a63';
    ctx.fillRect(-20, -28, 12, 28);
    ctx.fillRect(8, -28, 12, 28);
    // corpo blindado
    ctx.fillStyle = this.hurtFlash > 0 ? '#fff' : '#5d4a7a';
    ctx.beginPath();
    ctx.moveTo(-24, -28); ctx.lineTo(-18, -62); ctx.lineTo(18, -62); ctx.lineTo(24, -28);
    ctx.closePath(); ctx.fill();
    // ombreiras
    ctx.fillStyle = this.hurtFlash > 0 ? '#fff' : '#3a2a4a';
    ctx.fillRect(-30, -64, 14, 10);
    ctx.fillRect(16, -64, 14, 10);
    // lança-mísseis no ombro
    ctx.fillStyle = '#2a2335';
    ctx.fillRect(-28, -70, 10, 6);
    // núcleo vulnerável
    if (core) {
      var pulse = 0.5 + Math.sin(this.animT * 10) * 0.5;
      ctx.fillStyle = 'rgba(255,80,80,' + (0.5 + pulse * 0.5) + ')';
      ctx.shadowColor = '#ff5050'; ctx.shadowBlur = 16;
    } else {
      ctx.fillStyle = '#374a63';
    }
    ctx.beginPath(); ctx.arc(0, -46, 8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    // cabine com Serah
    ctx.fillStyle = 'rgba(110,231,255,0.25)';
    ctx.fillRect(-8, -62, 16, 8);
    ctx.fillStyle = '#e84a8a';
    ctx.fillRect(-2, -60, 5, 2);
    // braço-canhão
    ctx.fillStyle = this.hurtFlash > 0 ? '#fff' : '#4a3a63';
    ctx.fillRect(18, -54, 22, 10);
    ctx.fillStyle = '#b06cf0';
    ctx.beginPath(); ctx.arc(42, -49, 4, 0, Math.PI * 2); ctx.fill();
  }

  // efeito da varredura de laser
  if (this.sweepFx && this.sweepFx > 0) {
    this.sweepFx -= 1 / 60;
    ctx.strokeStyle = 'rgba(255,80,80,' + (this.sweepFx / 0.3) + ')';
    ctx.shadowColor = '#ff5050'; ctx.shadowBlur = 12;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(20, -18);
    ctx.lineTo(440, -18);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
};

/* ---------- fábrica de chefes ---------- */
var Bosses = {
  create: function (type, x, y, opts) {
    switch (type) {
      case 'vigiaPrime': return new VigiaPrime(x, y, opts);
      case 'carapacaBoss': return new CarapacaBoss(x, y, opts);
      case 'ursoAlfa': return new UrsoAlfa(x, y, opts);
      case 'aveRainha': return new AveRainha(x, y, opts);
      case 'dinoBoss': {
        var d = new Dino(x, y, Object.assign({ hp: 380 }, opts || {}));
        d.isBoss = true;
        d.nameKey = 'boss_dino';
        return d;
      }
      case 'serah': return new Serah(x, y, opts);
    }
    return new VigiaPrime(x, y, opts);
  }
};
