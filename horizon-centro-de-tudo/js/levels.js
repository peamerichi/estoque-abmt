/* ============================================================
   LEVELS — dados e construção das 5 fases + cenários (parallax).
   Helpers:
     G(x1, x2)      chão sólido (topo em y=650)
     B(x, y, w, h)  bloco sólido
     P(x, y, w)     plataforma atravessável (só por cima)
   Para criar uma fase nova, copie um LEVELS[n] e ajuste (README).
   ============================================================ */

function G(x1, x2, ytop) { return { x: x1, y: (ytop || 650), w: x2 - x1, h: 720 - (ytop || 650) + 80, solid: true }; }
function B(x, y, w, h) { return { x: x, y: y, w: w, h: h, solid: true }; }
function P(x, y, w) { return { x: x, y: y, w: w, h: 12, oneway: true }; }

var LEVELS = [
  /* ================= FASE 1 — PRIMEIRO CONTATO ================= */
  {
    id: 1, nameKey: 'lv1_name', objKey: 'lv1_obj', theme: 'ruins',
    width: 4300, height: 720, music: 'ruins',
    playerStart: { x: 60, y: 560 },
    terrain: [
      G(0, 1000), G(1090, 2200), G(2290, 3450), G(3530, 4300),
      B(760, 590, 60, 60),                    // obstáculo para ensinar o pulo
      P(1180, 560, 120), P(1420, 500, 110),
      P(2450, 560, 130), P(2650, 480, 120), P(2850, 400, 130),  // escada p/ caixa escondida
      P(3050, 560, 110)
    ],
    crates: [
      { x: 1180, y: 620, rarity: 'comum' },
      { x: 1750, y: 620, rarity: 'incomum', content: { t: 'weapon', id: 'sword' } },
      { x: 2500, y: 620, rarity: 'comum' },
      { x: 2890, y: 370, rarity: 'raro', hidden: true },        // difícil de alcançar
      { x: 3600, y: 620, rarity: 'comum' }
    ],
    enemies: [
      { type: 'vigia', x: 1450, y: 616, opts: { x1: 1330, x2: 1640 } },
      { type: 'caca', x: 2000, y: 618 },
      { type: 'vigia', x: 2600, y: 616, opts: { x1: 2480, x2: 2760 } },
      { type: 'caca', x: 3000, y: 618 },
      { type: 'vigia', x: 3250, y: 616, opts: { x1: 3150, x2: 3400 } }
    ],
    checkpoints: [{ x: 2320, y: 650 }, { x: 3560, y: 650 }],
    tutorials: [
      { x: 120, msgKey: 'tut_move' },
      { x: 640, msgKey: 'tut_jump' },
      { x: 1000, msgKey: 'tut_attack' },
      { x: 1620, msgKey: 'tut_crate' },
      { x: 1900, msgKey: 'tut_switch' },
      { x: 2330, msgKey: 'tut_checkpoint' }
    ],
    bosses: [
      { type: 'vigiaPrime', x: 4000, y: 584, opts: { x1: 3800, x2: 4180 }, arena: { x1: 3680, x2: 4300 } }
    ],
    exitX: 4200
  },

  /* ================= FASE 2 — ROTAS DE CARGA ================= */
  {
    id: 2, nameKey: 'lv2_name', objKey: 'lv2_obj', theme: 'cargo',
    width: 4700, height: 720, music: 'cargo',
    playerStart: { x: 60, y: 560 },
    terrain: [
      G(0, 900), G(980, 2350), G(2440, 3700), G(3790, 4700),
      // pilhas de contêineres
      B(1250, 570, 120, 80), B(1310, 490, 120, 80),
      B(2000, 570, 120, 80),
      B(2800, 570, 140, 80), B(2860, 490, 140, 80), B(2920, 410, 140, 80),
      P(1550, 540, 120), P(1720, 470, 120),
      P(3350, 560, 120), P(3520, 480, 120)
    ],
    crates: [
      { x: 700, y: 620, rarity: 'comum' },
      { x: 1330, y: 460, rarity: 'incomum' },                   // topo do contêiner
      { x: 1760, y: 440, rarity: 'raro', hidden: true },
      { x: 2960, y: 380, rarity: 'epico', hidden: true },       // topo da pilha alta
      { x: 3560, y: 450, rarity: 'incomum' },
      { x: 3900, y: 620, rarity: 'comum' }
    ],
    enemies: [
      { type: 'vigia', x: 700, y: 616, opts: { x1: 580, x2: 860 } },
      // Carapaça carregando a LANÇA — intercepte a carga!
      { type: 'carapaca', x: 1500, y: 604, opts: { x1: 1050, x2: 2200, cargo: { t: 'weapon', id: 'spear' }, dropTier: 'raro' } },
      { type: 'caca', x: 2100, y: 618 },
      { type: 'carapaca', x: 2700, y: 604, opts: { x1: 2500, x2: 3300 } },
      { type: 'vigia', x: 3100, y: 616, opts: { x1: 3000, x2: 3250 } },
      { type: 'caca', x: 3450, y: 618 },
      { type: 'vigia', x: 3950, y: 616, opts: { x1: 3850, x2: 4100 } }
    ],
    checkpoints: [{ x: 2470, y: 650 }, { x: 3820, y: 650 }],
    tutorials: [
      { x: 1150, msgKey: 'tut_carapaca' }
    ],
    bosses: [
      { type: 'carapacaBoss', x: 4350, y: 582, opts: { x1: 4050, x2: 4560 }, arena: { x1: 3980, x2: 4700 } }
    ],
    exitX: 4600
  },

  /* ================= FASE 3 — FLORESTA MECÂNICA ================= */
  {
    id: 3, nameKey: 'lv3_name', objKey: 'lv3_obj', theme: 'forest',
    width: 4800, height: 720, music: 'forest',
    playerStart: { x: 60, y: 560 },
    terrain: [
      G(0, 1100), G(1180, 1900), G(2000, 3200), G(3290, 4800),
      // galhos/plataformas da floresta
      P(800, 540, 110),
      P(1250, 550, 100), P(1450, 480, 100), P(1650, 410, 100),
      P(2200, 560, 120), P(2400, 480, 110), P(2600, 400, 110), P(2800, 330, 120), // subida p/ arco
      P(3400, 550, 120), P(3600, 470, 110),
      B(2450, 590, 70, 60), B(3700, 580, 80, 70)   // troncos caídos (obstáculos)
    ],
    crates: [
      { x: 830, y: 510, rarity: 'incomum' },
      { x: 1680, y: 380, rarity: 'raro', hidden: true },
      { x: 2830, y: 300, rarity: 'raro', content: { t: 'weapon', id: 'bow' }, hidden: true }, // ARCO
      { x: 3100, y: 620, rarity: 'comum' },
      { x: 3630, y: 440, rarity: 'incomum' },
      { x: 4100, y: 620, rarity: 'comum' }
    ],
    enemies: [
      { type: 'caca', x: 700, y: 618 },
      { type: 'vigia', x: 1000, y: 616, opts: { x1: 900, x2: 1080 } },
      { type: 'urso', x: 1600, y: 592 },
      { type: 'caca', x: 2300, y: 618 },
      { type: 'vigia', x: 2700, y: 616, opts: { x1: 2600, x2: 2900 } },
      { type: 'urso', x: 3000, y: 592 },
      { type: 'caca', x: 3500, y: 618 },
      { type: 'caca', x: 3560, y: 618 },
      { type: 'vigia', x: 4000, y: 616, opts: { x1: 3900, x2: 4150 } }
    ],
    checkpoints: [{ x: 2030, y: 650 }, { x: 3320, y: 650 }, { x: 4150, y: 650 }],
    tutorials: [
      { x: 2900, msgKey: 'tut_charge' }
    ],
    bosses: [
      { type: 'ursoAlfa', x: 4450, y: 574, opts: {}, arena: { x1: 4250, x2: 4800 } }
    ],
    exitX: 4700
  },

  /* ================= FASE 4 — CÉU DE FERRO ================= */
  {
    id: 4, nameKey: 'lv4_name', objKey: 'lv4_obj', theme: 'sky',
    width: 4900, height: 720, music: 'sky',
    playerStart: { x: 60, y: 460 },
    terrain: [
      // picos e passarelas com muitos vãos — cair é perigoso
      G(0, 600, 550), G(700, 1150, 580), G(1280, 1700, 550),
      G(1830, 2400, 590), G(2520, 3000, 550), G(3130, 3700, 580),
      G(3800, 4900, 560),
      P(610, 500, 90), P(1170, 500, 90), P(1720, 500, 90),
      P(2420, 510, 90), P(3020, 500, 90), P(3720, 500, 80),
      P(950, 420, 100), P(2100, 430, 110), P(2750, 400, 100),
      P(3300, 420, 110), P(3450, 340, 100)
    ],
    crates: [
      { x: 970, y: 390, rarity: 'incomum' },
      { x: 2130, y: 400, rarity: 'incomum' },
      { x: 3480, y: 310, rarity: 'epico', hidden: true },
      { x: 4000, y: 530, rarity: 'comum' },
      { x: 4300, y: 530, rarity: 'raro' }
    ],
    enemies: [
      { type: 'ave', x: 500, y: 300 },
      { type: 'vigia', x: 900, y: 546, opts: { x1: 760, x2: 1080 } },
      { type: 'ave', x: 1500, y: 280 },
      { type: 'ave', x: 1600, y: 340 },
      { type: 'caca', x: 2000, y: 558 },
      { type: 'vigia', x: 2250, y: 556, opts: { x1: 2100, x2: 2350 } },
      { type: 'ave', x: 2700, y: 260 },
      { type: 'caca', x: 3300, y: 548 },
      { type: 'ave', x: 3500, y: 300 },
      { type: 'vigia', x: 3550, y: 546, opts: { x1: 3450, x2: 3650 } },
      { type: 'ave', x: 4100, y: 280 },
      { type: 'ave', x: 4200, y: 340 }
    ],
    checkpoints: [{ x: 1860, y: 590 }, { x: 3160, y: 580 }, { x: 3830, y: 560 }],
    tutorials: [],
    bosses: [
      { type: 'aveRainha', x: 4500, y: 250, opts: {}, arena: { x1: 4150, x2: 4900 } }
    ],
    exitX: 4800, exitY: 490
  },

  /* ================= FASE 5 — CENTRO DE TUDO ================= */
  {
    id: 5, nameKey: 'lv5_name', objKey: 'lv5_obj', theme: 'fortress',
    width: 5400, height: 720, music: 'fortress',
    playerStart: { x: 60, y: 560 },
    terrain: [
      G(0, 1500), G(1600, 2200), G(2320, 3600), G(3700, 5400),
      // corredores tecnológicos
      B(600, 500, 40, 150), B(1100, 500, 40, 150),
      P(750, 540, 120), P(920, 470, 120),
      P(1620, 550, 100), P(1900, 490, 110),
      P(2500, 560, 120), P(2700, 480, 120),
      P(3900, 550, 120), P(4080, 470, 120),
      B(3050, 570, 80, 80)
    ],
    movers: [
      { x: 1510, y: 560, w: 90, h: 14, x2: 1510, y2: 380, speed: 60 },   // elevador
      { x: 2210, y: 540, w: 100, h: 14, x2: 2210, y2: 400, speed: 55 }
    ],
    hazards: [
      { x: 840, y: 510, w: 8, h: 140, period: 2.4, onTime: 1.0, offset: 0 },     // lasers de segurança
      { x: 1750, y: 510, w: 8, h: 140, period: 2.0, onTime: 0.9, offset: 0.7 },
      { x: 2900, y: 510, w: 8, h: 140, period: 2.2, onTime: 1.0, offset: 0.3 },
      { x: 3450, y: 510, w: 8, h: 140, period: 1.8, onTime: 0.8, offset: 1.0 }
    ],
    crates: [
      { x: 950, y: 440, rarity: 'raro', hidden: true },
      { x: 1930, y: 460, rarity: 'raro' },
      { x: 2730, y: 450, rarity: 'epico', hidden: true },
      { x: 3200, y: 620, rarity: 'incomum' },
      { x: 4110, y: 440, rarity: 'epico', hidden: true },
      { x: 4300, y: 620, rarity: 'raro' }
    ],
    enemies: [
      // máquinas de todas as fases anteriores
      { type: 'vigia', x: 500, y: 616, opts: { x1: 400, x2: 700 } },
      { type: 'caca', x: 900, y: 618 },
      { type: 'caca', x: 960, y: 618 },
      { type: 'vigia', x: 1300, y: 616, opts: { x1: 1200, x2: 1450 } },
      { type: 'carapaca', x: 1800, y: 604, opts: { x1: 1650, x2: 2150, dropTier: 'raro' } },
      { type: 'ave', x: 2500, y: 300 },
      { type: 'vigia', x: 2600, y: 616, opts: { x1: 2400, x2: 2800 } },
      { type: 'caca', x: 3300, y: 618 },
      { type: 'ave', x: 3400, y: 280 },
      { type: 'urso', x: 3900, y: 592 },
      { type: 'vigia', x: 4200, y: 616, opts: { x1: 4100, x2: 4350 } }
    ],
    checkpoints: [{ x: 2350, y: 650 }, { x: 3730, y: 650 }, { x: 4480, y: 650 }],
    tutorials: [],
    bosses: [
      // Dinossauro Mecânico guarda o portão interno
      { type: 'dinoBoss', x: 4650, y: 572, opts: {}, arena: { x1: 4420, x2: 5000 } },
      // Serah espera na área final
      { type: 'serah', x: 5200, y: 598, opts: { x1: 5010, x2: 5340 }, arena: { x1: 5000, x2: 5400 }, final: true }
    ],
    exitX: 5330
  }
];

/* ============================================================
   Construção do mundo a partir da definição da fase
   ============================================================ */
var LevelBuilder = {
  build: function (def) {
    var world = {
      def: def,
      width: def.width,
      height: def.height,
      solids: [],
      oneways: [],
      movers: [],
      hazards: [],
      enemies: [],
      crates: [],
      pickups: [],
      checkpoints: [],
      arenas: [],
      tutorials: [],
      player: null,
      camera: { x: 0, y: 0 },
      time: 0,
      stats: { time: 0, kills: 0, crates: 0, items: 0, cratesTotal: def.crates.length },
      exit: { x: def.exitX, y: (def.exitY || 580), w: 44, h: 72, open: false },
      bossActive: null
    };

    def.terrain.forEach(function (t) {
      if (t.oneway) world.oneways.push(t);
      else world.solids.push(t);
    });

    (def.movers || []).forEach(function (m) {
      var mv = { x: m.x, y: m.y, w: m.w, h: m.h, oneway: true, mover: true,
                 ox: m.x, oy: m.y, x2: m.x2, y2: m.y2, speed: m.speed, dir: 1, mvx: 0, mvy: 0 };
      world.oneways.push(mv);
      world.movers.push(mv);
    });

    (def.hazards || []).forEach(function (h) {
      world.hazards.push({ x: h.x, y: h.y, w: h.w, h: h.h, period: h.period, onTime: h.onTime, offset: h.offset, on: false });
    });

    def.crates.forEach(function (c) { world.crates.push(LootSys.makeCrate(c)); });

    def.enemies.forEach(function (e) {
      var en = Enemies.create(e.type, e.x, e.y, e.opts || {});
      world.enemies.push(en);
    });

    def.checkpoints.forEach(function (c) {
      world.checkpoints.push({ x: c.x, y: c.y, w: 20, h: 64, active: false });
    });

    (def.tutorials || []).forEach(function (t) {
      world.tutorials.push({ x: t.x, msgKey: t.msgKey, shown: false });
    });

    (def.bosses || []).forEach(function (b) {
      var boss = Bosses.create(b.type, b.x, b.y, b.opts || {});
      boss.dormant = true;
      boss.noTarget = true;
      world.enemies.push(boss);
      world.arenas.push({ x1: b.arena.x1, x2: b.arena.x2, boss: boss, triggered: false, final: !!b.final });
    });

    world.player = new Player(def.playerStart.x, def.playerStart.y);
    return world;
  },

  updateMovers: function (world, dt) {
    world.movers.forEach(function (m) {
      var tx = m.dir > 0 ? m.x2 : m.ox;
      var ty = m.dir > 0 ? m.y2 : m.oy;
      var dx = tx - m.x, dy = ty - m.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 2) { m.dir *= -1; m.mvx = 0; m.mvy = 0; return; }
      m.mvx = dx / dist * m.speed;
      m.mvy = dy / dist * m.speed;
      m.x += m.mvx * dt;
      m.y += m.mvy * dt;
    });
    world.hazards.forEach(function (h) {
      var t = (world.time + h.offset) % h.period;
      h.on = t < h.onTime;
      if (h.on) {
        var pl = world.player;
        if (pl && !pl.dead && U.aabb(h, pl)) pl.takeDamage(10, 0);
      }
    });
  }
};

/* ============================================================
   Cenários — fundos com profundidade (parallax) e plataformas
   temáticas. Formas geradas de modo determinístico.
   ============================================================ */
var Scenery = (function () {
  function h2(i) { var x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); }

  var THEMES = {
    ruins:    { sky: ['#2a1a3a', '#6a3a52', '#c96a52'], far: '#3a2a4a', mid: '#4a3550', ground: '#5d4a52', groundTop: '#8a6a62', plat: '#6d5a58' },
    cargo:    { sky: ['#1a2230', '#2a3a50', '#5d6a80'], far: '#26303f', mid: '#33404f', ground: '#3d4a5c', groundTop: '#6a7f96', plat: '#556878' },
    forest:   { sky: ['#152a20', '#2a4a38', '#5d8a62'], far: '#1d3528', mid: '#2a4535', ground: '#3a4a35', groundTop: '#5d7a4a', plat: '#4d5a3d' },
    sky:      { sky: ['#3a5a8a', '#6a8ab5', '#aac8e0'], far: '#4a6a95', mid: '#5d7aa5', ground: '#4d5a6c', groundTop: '#8a9ab0', plat: '#6d7a8c' },
    fortress: { sky: ['#0a0a15', '#151525', '#252540'], far: '#151522', mid: '#20203a', ground: '#2a2a45', groundTop: '#4a4a75', plat: '#3a3a5c' }
  };

  function drawBackground(ctx, world, time) {
    var th = THEMES[world.def.theme] || THEMES.ruins;
    var cam = world.camera;

    // céu com gradiente
    var g = ctx.createLinearGradient(0, 0, 0, CFG.VH);
    g.addColorStop(0, th.sky[0]); g.addColorStop(0.6, th.sky[1]); g.addColorStop(1, th.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CFG.VW, CFG.VH);

    // sol/lua
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = world.def.theme === 'fortress' ? '#4a4a90' : '#ffe9c8';
    ctx.beginPath(); ctx.arc(CFG.VW * 0.75 - cam.x * 0.03, 110, 42, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    // camada distante (parallax 0.15)
    ctx.fillStyle = th.far;
    var off = cam.x * 0.15;
    for (var i = 0; i < 24; i++) {
      var bx = i * 260 - (off % 260) - 260;
      var seed = Math.floor((off + i * 260) / 260);
      var hh = 120 + h2(seed) * 180;
      drawFarShape(ctx, world.def.theme, bx, CFG.VH - hh, 200, hh, seed, time);
    }

    // camada média (parallax 0.4)
    ctx.fillStyle = th.mid;
    off = cam.x * 0.4;
    for (i = 0; i < 16; i++) {
      var mx = i * 340 - (off % 340) - 340;
      var seed2 = Math.floor((off + i * 340) / 340);
      var mh = 80 + h2(seed2 + 50) * 140;
      drawMidShape(ctx, world.def.theme, mx, CFG.VH - mh, 260, mh, seed2, time);
    }

    // neblina suave junto ao chão
    var fog = ctx.createLinearGradient(0, CFG.VH - 160, 0, CFG.VH);
    fog.addColorStop(0, 'rgba(0,0,0,0)');
    fog.addColorStop(1, 'rgba(10,15,25,0.35)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, CFG.VH - 160, CFG.VW, 160);
  }

  function drawFarShape(ctx, theme, x, y, w, h, seed, time) {
    var r = h2(seed + 7);
    if (theme === 'forest') {
      // árvores gigantes
      ctx.fillRect(x + w * 0.4, y + h * 0.3, 20, h);
      ctx.beginPath(); ctx.arc(x + w * 0.4 + 10, y + h * 0.3, 45 + r * 25, 0, Math.PI * 2); ctx.fill();
    } else if (theme === 'sky') {
      // montanhas
      ctx.beginPath();
      ctx.moveTo(x - 40, CFG.VH);
      ctx.lineTo(x + w * 0.5, y);
      ctx.lineTo(x + w + 40, CFG.VH);
      ctx.closePath(); ctx.fill();
    } else if (theme === 'fortress') {
      // torres da fortaleza
      ctx.fillRect(x + 30, y, 60 + r * 60, h + 100);
      ctx.fillRect(x + 50, y - 30, 20, 40);
    } else {
      // prédios em ruínas / estruturas industriais
      ctx.fillRect(x + 20, y, 70 + r * 80, h + 100);
      if (r > 0.5) ctx.fillRect(x + 110, y + 40, 50, h + 60);
    }
  }

  function drawMidShape(ctx, theme, x, y, w, h, seed, time) {
    var r = h2(seed + 13);
    if (theme === 'forest') {
      ctx.fillRect(x + w * 0.3, y + h * 0.4, 14, h);
      ctx.beginPath(); ctx.arc(x + w * 0.3 + 7, y + h * 0.35, 34 + r * 18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w * 0.7, y + h * 0.5, 26 + r * 14, 0, Math.PI * 2); ctx.fill();
    } else if (theme === 'sky') {
      // nuvens
      ctx.globalAlpha = 0.5;
      var cx = x + ((time * 8 + seed * 60) % 400);
      ctx.beginPath();
      ctx.arc(cx, y + 30, 24, 0, Math.PI * 2);
      ctx.arc(cx + 26, y + 24, 30, 0, Math.PI * 2);
      ctx.arc(cx + 56, y + 32, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (theme === 'cargo') {
      // guindastes e contêineres
      ctx.fillRect(x + 30, y + h * 0.3, 90, h);
      ctx.fillRect(x + 40, y, 8, h * 0.4);
      ctx.fillRect(x + 20, y, 90, 8);
    } else if (theme === 'fortress') {
      ctx.fillRect(x + 20, y, 100, h + 100);
      // janelas acesas
      ctx.save();
      ctx.fillStyle = 'rgba(110,180,255,0.25)';
      for (var j = 0; j < 4; j++) {
        if (h2(seed * 4 + j) > 0.4) ctx.fillRect(x + 34 + (j % 2) * 40, y + 20 + Math.floor(j / 2) * 44, 16, 22);
      }
      ctx.restore();
    } else {
      ctx.fillRect(x + 10, y + 20, 60, h);
      ctx.fillRect(x + 90, y, 70 + r * 40, h + 40);
    }
  }

  /* plataformas e chão no espaço do mundo */
  function drawTerrain(ctx, world) {
    var th = THEMES[world.def.theme] || THEMES.ruins;
    var cam = world.camera;
    var view = { x: cam.x - 40, y: cam.y - 40, w: CFG.VW + 80, h: CFG.VH + 80 };

    world.solids.forEach(function (s) {
      if (!U.aabb(view, s)) return;
      ctx.fillStyle = th.ground;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = th.groundTop;
      ctx.fillRect(s.x, s.y, s.w, 8);
      // textura sutil
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (var i = 0; i < s.w; i += 46) {
        ctx.fillRect(s.x + i + (s.y % 30), s.y + 14, 20, 4);
      }
    });

    world.oneways.forEach(function (p) {
      if (!U.aabb(view, p)) return;
      if (p.mover) {
        ctx.fillStyle = '#4a5a75';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#6ee7ff';
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.fillStyle = 'rgba(110,231,255,0.4)';
        ctx.fillRect(p.x + 6, p.y + p.h, 4, 5);
        ctx.fillRect(p.x + p.w - 10, p.y + p.h, 4, 5);
      } else {
        ctx.fillStyle = th.plat;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = th.groundTop;
        ctx.fillRect(p.x, p.y, p.w, 4);
      }
    });

    // lasers de segurança
    world.hazards.forEach(function (hz) {
      if (!U.aabb(view, hz)) return;
      // emissores
      ctx.fillStyle = '#3a3a5c';
      ctx.fillRect(hz.x - 4, hz.y - 8, hz.w + 8, 8);
      ctx.fillRect(hz.x - 4, hz.y + hz.h, hz.w + 8, 8);
      if (hz.on) {
        ctx.fillStyle = 'rgba(255,80,80,0.85)';
        ctx.shadowColor = '#ff5050'; ctx.shadowBlur = 12;
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = 'rgba(255,80,80,0.12)';
        ctx.fillRect(hz.x + hz.w / 2 - 1, hz.y, 2, hz.h);
      }
    });

    // checkpoints
    world.checkpoints.forEach(function (c) {
      if (!U.aabb(view, c)) return;
      ctx.fillStyle = '#44506a';
      ctx.fillRect(c.x + 7, c.y - c.h, 6, c.h);
      var col = c.active ? '#4cd964' : '#8a97ab';
      ctx.fillStyle = col;
      if (c.active) { ctx.shadowColor = col; ctx.shadowBlur = 10; }
      ctx.beginPath();
      ctx.moveTo(c.x + 13, c.y - c.h + 4);
      ctx.lineTo(c.x + 13 + 22, c.y - c.h + 12);
      ctx.lineTo(c.x + 13, c.y - c.h + 20);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
    });

    // portal de saída
    var ex = world.exit;
    if (U.aabb(view, ex)) {
      ctx.fillStyle = '#2a3448';
      ctx.fillRect(ex.x - 6, ex.y - 6, ex.w + 12, ex.h + 6);
      if (ex.open) {
        var t = world.time;
        var pg = ctx.createLinearGradient(ex.x, ex.y, ex.x, ex.y + ex.h);
        pg.addColorStop(0, 'rgba(110,231,255,0.9)');
        pg.addColorStop(1, 'rgba(61,169,252,0.5)');
        ctx.fillStyle = pg;
        ctx.shadowColor = '#6ee7ff'; ctx.shadowBlur = 16 + Math.sin(t * 4) * 6;
        ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = '#151a28';
        ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
        ctx.fillStyle = '#ff5050';
        ctx.beginPath(); ctx.arc(ex.x + ex.w / 2, ex.y + 20, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  return { drawBackground: drawBackground, drawTerrain: drawTerrain, THEMES: THEMES };
})();
