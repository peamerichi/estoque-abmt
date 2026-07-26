/* ============================================================
   CONFIG — constantes globais, armas e raridades.
   Sistema de armas modular: para criar uma arma nova, adicione
   uma entrada em CFG.WEAPONS (ver README).
   ============================================================ */
var CFG = {
  VW: 960,            // largura lógica da tela
  VH: 540,            // altura lógica da tela
  GRAVITY: 1500,
  MAX_FALL: 900,

  PLAYER: {
    W: 26, H: 46,
    WALK: 165, RUN: 250,
    JUMP: 560,
    MAX_SHIELD: 100,
    INVULN: 1.6,        // segundos de invulnerabilidade após dano
    COYOTE: 0.10,
    JUMP_BUFFER: 0.12
  },

  RARITY: {
    comum:   { key: 'rarity_comum',   color: '#9aa7b0', glow: 'rgba(154,167,176,0.35)' },
    incomum: { key: 'rarity_incomum', color: '#4cd964', glow: 'rgba(76,217,100,0.35)'  },
    raro:    { key: 'rarity_raro',    color: '#3da9fc', glow: 'rgba(61,169,252,0.4)'   },
    epico:   { key: 'rarity_epico',   color: '#b06cf0', glow: 'rgba(176,108,240,0.45)' }
  },

  /* --------------------------------------------------------
     ARMAS — base modular.
     type: 'melee' | 'ranged'
     dmg: dano por golpe/projétil
     cd: tempo entre ataques (s) — quanto menor, mais rápida
     range: alcance em pixels
     ammo: tipo de munição consumida (null = infinita)
     charge: permite carregar o ataque (arco)
     pierce: atravessa parte de defesas (lança vs escudo do Carapaça)
     combo: nº de golpes em sequência (espada)
     -------------------------------------------------------- */
  WEAPONS: {
    pistol: {
      id: 'pistol', nameKey: 'w_pistol', descKey: 'w_pistol_d',
      type: 'ranged', dmg: 12, cd: 0.32, range: 460, rarity: 'comum',
      ammo: 'bullets', projSpeed: 680, projType: 'bullet', sfx: 'shoot'
    },
    sword: {
      id: 'sword', nameKey: 'w_sword', descKey: 'w_sword_d',
      type: 'melee', dmg: 14, cd: 0.28, range: 56, rarity: 'incomum',
      combo: 3, sfx: 'slash'
    },
    bow: {
      id: 'bow', nameKey: 'w_bow', descKey: 'w_bow_d',
      type: 'ranged', dmg: 15, cd: 0.5, range: 640, rarity: 'raro',
      ammo: null, projSpeed: 430, projType: 'arrow',
      charge: true, chargeMax: 1.0, chargeMult: 2.4, sfx: 'bow'
    },
    spear: {
      id: 'spear', nameKey: 'w_spear', descKey: 'w_spear_d',
      type: 'melee', dmg: 24, cd: 0.6, range: 88, rarity: 'epico',
      pierce: true, sfx: 'slash'
    }
  },

  // Ordem de troca de armas
  WEAPON_ORDER: ['pistol', 'sword', 'bow', 'spear'],

  // Limite de partículas por qualidade gráfica
  PARTICLE_CAP: { low: 60, mid: 140, high: 260 }
};

/* Utilidades matemáticas usadas em todos os sistemas */
var U = {
  clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
  lerp: function (a, b, t) { return a + (b - a) * t; },
  dist: function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); },
  rnd: function (a, b) { return a + Math.random() * (b - a); },
  rndi: function (a, b) { return Math.floor(U.rnd(a, b + 1)); },
  pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
  aabb: function (a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  },
  // centro de uma entidade
  cx: function (e) { return e.x + e.w / 2; },
  cy: function (e) { return e.y + e.h / 2; },
  fmtTime: function (s) {
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
};
