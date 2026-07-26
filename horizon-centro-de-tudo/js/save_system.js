/* ============================================================
   SAVE SYSTEM — salvamento automático em localStorage.
   Salva: progresso de fases, armas, itens, recursos,
   configurações e progresso da história.
   ============================================================ */
var SaveSys = (function () {
  var KEY = 'horizon_save_v1';

  function defaults() {
    return {
      unlocked: 1,                 // maior fase liberada
      completed: [false, false, false, false, false],
      weapons: ['pistol'],         // armas encontradas
      ammo: { bullets: 24 },
      shieldCells: 1,
      coins: 0,
      scrap: 0,
      story: { introSeen: false, endingSeen: false, levelIntroSeen: [false, false, false, false, false] },
      settings: {
        musicVol: 0.7,
        sfxVol: 0.9,
        vibration: true,
        controlSize: 'medium',     // small | medium | large
        quality: 'mid',            // low | mid | high
        language: 'pt-BR'
      },
      bestStats: {}                // por fase: {time, kills, crates}
    };
  }

  var data = defaults();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        // mescla com defaults para tolerar saves de versões antigas
        var d = defaults();
        for (var k in d) if (parsed[k] !== undefined) d[k] = parsed[k];
        for (var s in defaults().settings) {
          if (!d.settings || d.settings[s] === undefined) {
            d.settings = d.settings || {};
            d.settings[s] = defaults().settings[s];
          }
        }
        data = d;
      }
    } catch (e) { data = defaults(); }
    return data;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* armazenamento indisponível */ }
  }

  function reset() {
    var settings = data.settings;   // preserva configurações
    data = defaults();
    data.settings = settings;
    save();
  }

  function hasSave() {
    return data.unlocked > 1 || data.completed[0] || data.weapons.length > 1 || data.coins > 0 || data.story.introSeen;
  }

  return {
    load: load,
    save: save,
    reset: reset,
    hasSave: hasSave,
    get data() { return data; }
  };
})();
