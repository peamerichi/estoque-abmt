/* ============================================================
   PLAYER — o sobrevivente.
   Movimento (andar/correr/pular), escudo de energia como vida,
   invulnerabilidade após dano, ataque, troca de arma, interação.
   Também define Physics, compartilhado com os inimigos.
   ============================================================ */

/* ---------- física compartilhada (AABB vs plataformas) ---------- */
var Physics = {
  /* move a entidade e resolve colisões; marca onGround/hitWall */
  move: function (e, dt, world) {
    e.onGround = false;
    e.hitWall = false;

    // eixo X
    e.x += e.vx * dt;
    var i, s;
    for (i = 0; i < world.solids.length; i++) {
      s = world.solids[i];
      if (U.aabb(e, s)) {
        if (e.vx > 0) e.x = s.x - e.w;
        else if (e.vx < 0) e.x = s.x + s.w;
        e.hitWall = true;
      }
    }
    e.x = U.clamp(e.x, 0, world.width - e.w);

    // eixo Y
    e.vy = Math.min(e.vy + CFG.GRAVITY * dt, CFG.MAX_FALL);
    var prevBottom = e.y + e.h;
    e.y += e.vy * dt;
    for (i = 0; i < world.solids.length; i++) {
      s = world.solids[i];
      if (U.aabb(e, s)) {
        if (e.vy > 0 && prevBottom <= s.y + 1) {
          e.y = s.y - e.h; e.vy = 0; e.onGround = true;
        } else if (e.vy < 0) {
          e.y = s.y + s.h; e.vy = 0;
        } else if (e.vy > 0) {
          // encravado lateralmente enquanto cai: empurra para fora
          e.y = s.y - e.h; e.vy = 0; e.onGround = true;
        }
      }
    }
    // plataformas atravessáveis (só de cima para baixo)
    if (e.vy >= 0 && !e.dropThrough) {
      for (i = 0; i < world.oneways.length; i++) {
        s = world.oneways[i];
        if (U.aabb(e, s) && prevBottom <= s.y + 6) {
          e.y = s.y - e.h; e.vy = 0; e.onGround = true;
          e.groundPlat = s;
        }
      }
    }
  },

  /* verdadeiro se houver chão logo à frente (evita cair de bordas) */
  groundAhead: function (e, world, dir) {
    var probe = { x: (dir > 0 ? e.x + e.w + 4 : e.x - 8), y: e.y + e.h + 4, w: 4, h: 12 };
    for (var i = 0; i < world.solids.length; i++) if (U.aabb(probe, world.solids[i])) return true;
    for (i = 0; i < world.oneways.length; i++) if (U.aabb(probe, world.oneways[i])) return true;
    return false;
  }
};

/* ---------- jogador ---------- */
function Player(x, y) {
  this.x = x; this.y = y;
  this.w = CFG.PLAYER.W; this.h = CFG.PLAYER.H;
  this.vx = 0; this.vy = 0;
  this.facing = 1;
  this.onGround = false;
  this.shield = CFG.PLAYER.MAX_SHIELD;
  this.maxShield = CFG.PLAYER.MAX_SHIELD;
  this.invuln = 0;
  this.dead = false;
  this.deadT = 0;
  this.attackCd = 0;
  this.attackAnim = 0;
  this.meleeArc = 0;
  this.comboN = 0;
  this.comboTimer = 0;
  this.coyote = 0;
  this.jumpBuf = 0;
  this.animT = 0;
  this.stepT = 0;
  this.charging = false;
  this.chargeT = 0;
  this.hurtT = 0;
  this.weapon = SaveSys.data.weapons[0] || 'pistol';
  if (SaveSys.data.weapons.indexOf(this.weapon) < 0) this.weapon = 'pistol';
}

Player.prototype.update = function (dt, world) {
  var st = Input.state;

  if (this.dead) {
    this.deadT += dt;
    this.vx *= 0.9;
    Physics.move(this, dt, world);
    return;
  }

  /* ----- movimento horizontal ----- */
  var speed = st.run ? CFG.PLAYER.RUN : CFG.PLAYER.WALK;
  var target = st.moveX * speed;
  var accel = this.onGround ? 2400 : 1400;
  if (this.hurtT > 0) { target = 0; this.hurtT -= dt; }
  if (this.vx < target) this.vx = Math.min(this.vx + accel * dt, target);
  else if (this.vx > target) this.vx = Math.max(this.vx - accel * dt, target);
  if (Math.abs(st.moveX) > 0.1 && this.hurtT <= 0) this.facing = st.moveX > 0 ? 1 : -1;

  /* ----- pulo (coyote time + buffer) ----- */
  if (this.onGround) this.coyote = CFG.PLAYER.COYOTE;
  else this.coyote -= dt;
  if (st.jumpPressed) this.jumpBuf = CFG.PLAYER.JUMP_BUFFER;
  else this.jumpBuf -= dt;
  if (this.jumpBuf > 0 && this.coyote > 0) {
    this.vy = -CFG.PLAYER.JUMP;
    this.coyote = 0; this.jumpBuf = 0;
    AudioSys.sfx('jump');
    FX.burst(U.cx(this), this.y + this.h, { n: 4, color: '#9fb4cc', spMax: 80, life: 0.3, grav: 200 });
  }
  // pulo variável: soltar cedo corta a subida
  if (!st.jumpHeld && this.vy < -180) this.vy = -180;

  Physics.move(this, dt, world);

  // carregado por plataformas móveis
  if (this.onGround && this.groundPlat && this.groundPlat.mover) {
    this.x += this.groundPlat.mvx * dt;
    this.y += this.groundPlat.mvy * dt;
  }
  this.groundPlat = null;

  /* ----- ataque ----- */
  this.attackCd -= dt;
  this.attackAnim -= dt;
  this.meleeArc -= dt;
  this.comboTimer -= dt;
  var w = CFG.WEAPONS[this.weapon];

  if (w.charge) {
    // arco: segurar para carregar, soltar para atirar
    if (st.attackPressed && this.attackCd <= 0) { this.charging = true; this.chargeT = 0; AudioSys.sfx('charge'); }
    if (this.charging) {
      if (st.attackHeld) {
        var before = this.chargeT;
        this.chargeT = Math.min(this.chargeT + dt, w.chargeMax);
        if (before < w.chargeMax && this.chargeT >= w.chargeMax) AudioSys.sfx('bowFull');
      }
      if (st.attackReleased || (!st.attackHeld && this.chargeT > 0.02)) {
        Weapons.attack(this, world, this.chargeT);
        this.charging = false; this.chargeT = 0;
      }
    }
  } else if (st.attackPressed) {
    Weapons.attack(this, world);
  }

  /* ----- troca de arma ----- */
  if (st.switchPressed) this.cycleWeapon();

  /* ----- invulnerabilidade / animação ----- */
  this.invuln -= dt;
  this.animT += dt * (Math.abs(this.vx) > 10 ? (st.run ? 1.6 : 1) : 0);

  // som de passos
  if (this.onGround && Math.abs(this.vx) > 40) {
    this.stepT -= dt;
    if (this.stepT <= 0) { AudioSys.sfx('step'); this.stepT = st.run ? 0.22 : 0.32; }
  }

  // caiu do mapa
  if (this.y > world.height + 60) this.takeDamage(999, 0, true);
};

Player.prototype.cycleWeapon = function () {
  var owned = CFG.WEAPON_ORDER.filter(function (id) { return SaveSys.data.weapons.indexOf(id) >= 0; });
  if (owned.length < 2) return;
  var i = owned.indexOf(this.weapon);
  this.weapon = owned[(i + 1) % owned.length];
  this.charging = false; this.chargeT = 0;
  AudioSys.sfx('swap');
  FX.toast(I18N.t(CFG.WEAPONS[this.weapon].nameKey), 1.2);
};

Player.prototype.takeDamage = function (dmg, dir, ignoreInvuln) {
  if (this.dead) return;
  if (this.invuln > 0 && !ignoreInvuln) return;
  this.shield -= dmg;
  this.invuln = CFG.PLAYER.INVULN;
  this.hurtT = 0.25;
  this.vx = (dir || -this.facing) * 220;
  this.vy = -200;
  AudioSys.sfx('hurt');
  AudioSys.vibrate(60);
  FX.screenFlash('#ff5050', 0.2);
  FX.addShake(5, 0.2);
  FX.burst(U.cx(this), U.cy(this), { n: 10, colors: ['#6ee7ff', '#3da9fc'], spMax: 240, life: 0.5, glow: true });
  if (this.shield <= 0) {
    this.shield = 0;
    this.dead = true;
    this.deadT = 0;
    this.vy = -300;
    AudioSys.sfx('defeat');
    AudioSys.vibrate([80, 60, 120]);
  }
};

Player.prototype.heal = function (n) {
  this.shield = Math.min(this.shield + n, this.maxShield);
  FX.burst(U.cx(this), U.cy(this), { n: 8, color: '#6ee7ff', spMax: 120, life: 0.5, grav: -100, glow: true });
};

/* ---------- desenho: boneco simplificado com roupa,
   escudo de energia e arma equipada ---------- */
Player.prototype.draw = function (ctx, time) {
  if (this.dead && this.deadT > 2) return;
  ctx.save();
  ctx.translate(U.cx(this), this.y + this.h);

  // pisca durante a invulnerabilidade
  if (this.invuln > 0 && Math.sin(this.invuln * 30) > 0) ctx.globalAlpha = 0.4;
  if (this.dead) {
    ctx.globalAlpha = Math.max(0, 1 - this.deadT / 2);
    ctx.rotate(this.facing * Math.min(this.deadT * 2, Math.PI / 2));
  }

  ctx.scale(this.facing, 1);
  var run = Math.abs(this.vx) > 190;
  var moving = Math.abs(this.vx) > 10;
  var swing = Math.sin(this.animT * (run ? 14 : 10)) * (moving ? 1 : 0);
  var breathe = Math.sin(time * 2) * 0.8;
  var airborne = !this.onGround;
  var legA = airborne ? 0.5 : swing * 0.7;
  var armA = airborne ? -0.4 : -swing * 0.6;

  // escudo de energia (aura) — proporcional à carga
  if (this.shield > 0 && SaveSys.data.settings.quality !== 'low') {
    var sr = this.shield / this.maxShield;
    ctx.save();
    ctx.globalAlpha *= 0.12 + sr * 0.1 + Math.sin(time * 3) * 0.03;
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath();
    ctx.ellipse(0, -this.h / 2, this.w * 0.9, this.h * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.lineWidth = 5;
  ctx.lineCap = 'round';

  // pernas (calça)
  ctx.strokeStyle = '#3a4a63';
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(6 * Math.sin(legA) + 3, -10 + Math.abs(Math.sin(legA)) * 2); ctx.lineTo(7 * Math.sin(legA) + 4, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-6 * Math.sin(legA) - 3, -10); ctx.lineTo(-7 * Math.sin(legA) - 2, 0); ctx.stroke();
  // botas
  ctx.fillStyle = '#2a3345';
  ctx.fillRect(7 * Math.sin(legA), -3, 9, 4);
  ctx.fillRect(-7 * Math.sin(legA) - 6, -3, 9, 4);

  // torso (jaqueta)
  ctx.strokeStyle = '#4c6b8a';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -34 - breathe); ctx.stroke();
  // detalhe da roupa
  ctx.strokeStyle = '#6a8fae';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-3, -32 - breathe); ctx.lineTo(-3, -22); ctx.stroke();

  // cabeça (capuz)
  ctx.fillStyle = '#e8c9a8';
  ctx.beginPath(); ctx.arc(1, -40 - breathe, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4c6b8a';
  ctx.beginPath(); ctx.arc(0, -41 - breathe, 6.5, Math.PI * 0.8, Math.PI * 2.05); ctx.fill();
  // visor/olho
  ctx.fillStyle = '#20303f';
  ctx.fillRect(3, -42 - breathe, 4, 2.5);

  // braço de trás
  ctx.strokeStyle = '#41597a';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(-5 * Math.sin(armA) - 3, -24); ctx.stroke();

  // arma na mão da frente
  var atk = this.attackAnim > 0;
  var wid = this.weapon;
  ctx.save();
  ctx.translate(4, -28);
  if (atk) ctx.rotate(-0.25);
  if (this.charging) ctx.rotate(-0.15 - this.chargeT * 0.1);
  switch (wid) {
    case 'pistol':
      ctx.fillStyle = '#c9d6e6';
      ctx.fillRect(2, -2, 13, 5);
      ctx.fillRect(3, 2, 4, 6);
      if (atk) { ctx.fillStyle = '#ffd66e'; ctx.beginPath(); ctx.arc(17, 0, 4, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'sword':
      ctx.rotate(atk ? 0.9 - this.attackAnim * 5 : -0.5);
      ctx.strokeStyle = '#bfe3ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(24, -8); ctx.stroke();
      ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(5, -1); ctx.stroke();
      break;
    case 'bow':
      ctx.strokeStyle = '#c9a26b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(6, 0, 11, -Math.PI / 2.3, Math.PI / 2.3); ctx.stroke();
      ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 1;
      var pull = this.charging ? Math.min(this.chargeT * 8, 7) : 0;
      ctx.beginPath(); ctx.moveTo(10, -10); ctx.lineTo(6 - pull, 0); ctx.lineTo(10, 10); ctx.stroke();
      if (this.charging) {
        ctx.strokeStyle = this.chargeT >= CFG.WEAPONS.bow.chargeMax ? '#9ef0ff' : '#c9a26b';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(6 - pull, 0); ctx.lineTo(18, 0); ctx.stroke();
      }
      break;
    case 'spear':
      ctx.rotate(atk ? -0.08 : -0.35);
      ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 3;
      var thrust = atk ? 10 : 0;
      ctx.beginPath(); ctx.moveTo(-8 + thrust, 2); ctx.lineTo(26 + thrust, -4); ctx.stroke();
      ctx.fillStyle = '#dfeaff';
      ctx.beginPath(); ctx.moveTo(34 + thrust, -6); ctx.lineTo(24 + thrust, -8); ctx.lineTo(26 + thrust, -1); ctx.closePath(); ctx.fill();
      break;
  }
  ctx.restore();

  // braço da frente
  ctx.strokeStyle = '#4c6b8a';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(5, -27); ctx.stroke();

  // arco visual do golpe corpo a corpo
  if (this.meleeArc > 0) {
    var wdef = CFG.WEAPONS[this.weapon];
    if (wdef.type === 'melee') {
      ctx.globalAlpha *= this.meleeArc / 0.22 * 0.7;
      ctx.strokeStyle = '#dff2ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, -26, wdef.range * 0.85, -1.1, 0.9);
      ctx.stroke();
    }
  }

  ctx.restore();
  ctx.globalAlpha = 1;
};
