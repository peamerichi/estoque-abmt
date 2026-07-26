/* ============================================================
   INPUT / MOBILE CONTROLS
   - Teclado: A/D ou setas, Shift corre, Espaço pula, J/mouse ataca,
     E interage, Q troca de arma, I inventário, Esc pausa.
   - Toque: joystick virtual à esquerda + botões grandes à direita.
   Os controles de toque são desenhados no canvas (Input.drawTouch).
   ============================================================ */
var Input = (function () {
  var keys = {};
  var state = {
    moveX: 0, run: false,
    jumpHeld: false, jumpPressed: false,
    attackHeld: false, attackPressed: false, attackReleased: false,
    interactPressed: false, switchPressed: false,
    pausePressed: false, inventoryPressed: false
  };
  // eventos de clique/toque (coordenadas lógicas) consumidos pela UI
  var clicks = [];
  var pointers = {};        // pointerId -> {x, y, zone}
  var joystick = { active: false, id: null, cx: 0, cy: 0, dx: 0, dy: 0 };
  var touchMode = false;    // vira true no primeiro toque
  var toLogical = null;     // função definida pelo main.js (px da tela -> coords lógicas)
  var canvasEl = null;

  // pressões vindas dos botões de toque (limpas a cada frame)
  var tPressed = {};
  var tHeld = {};

  /* ---------- layout dos botões de toque ---------- */
  function ctrlScale() {
    var s = SaveSys.data.settings.controlSize;
    return s === 'small' ? 0.82 : (s === 'large' ? 1.22 : 1.0);
  }

  function buttons() {
    var s = ctrlScale();
    var R = 34 * s;
    var W = CFG.VW, H = CFG.VH;
    return [
      { id: 'jump',     x: W - 62 * s,  y: H - 70 * s,  r: R * 1.25, label: 'PULO' },
      { id: 'attack',   x: W - 152 * s, y: H - 110 * s, r: R * 1.15, label: 'ATQ' },
      { id: 'switch',   x: W - 226 * s, y: H - 190 * s, r: R * 0.8,  label: 'Q' },
      { id: 'interact', x: W - 62 * s,  y: H - 180 * s, r: R * 0.85, label: 'E' }
    ];
  }

  function joyBase() {
    var s = ctrlScale();
    return { x: 110 * s, y: CFG.VH - 105 * s, r: 62 * s, knob: 26 * s };
  }

  /* ---------- teclado ---------- */
  function onKeyDown(e) {
    if (e.repeat) { keys[e.code] = true; return; }
    keys[e.code] = true;
    switch (e.code) {
      case 'Space': case 'ArrowUp': case 'KeyW': state.jumpPressed = true; break;
      case 'KeyJ': state.attackPressed = true; break;
      case 'KeyE': state.interactPressed = true; break;
      case 'KeyQ': state.switchPressed = true; break;
      case 'KeyI': state.inventoryPressed = true; break;
      case 'Escape': case 'KeyP': state.pausePressed = true; break;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    AudioSys.init();
  }
  function onKeyUp(e) {
    keys[e.code] = false;
    if (e.code === 'KeyJ') state.attackReleased = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') state.jumpUpFlag = true;
  }

  /* ---------- ponteiro (mouse + toque) ---------- */
  function zoneFor(p) {
    // durante o jogo, decide se o toque é joystick, botão ou clique de UI
    if (!Game.isPlayingInput()) return 'ui';
    var bs = buttons();
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (U.dist(p.x, p.y, b.x, b.y) <= b.r * 1.35) return b.id;
    }
    if (p.x < CFG.VW * 0.42 && p.y > CFG.VH * 0.35) return 'joy';
    return 'ui';
  }

  function onPointerDown(e) {
    AudioSys.init();
    var p = toLogical(e.clientX, e.clientY);
    if (e.pointerType !== 'mouse') touchMode = true;
    var zone = (e.pointerType === 'mouse' && Game.isPlayingInput() && !touchMode) ? 'mouse' : zoneFor(p);
    pointers[e.pointerId] = { x: p.x, y: p.y, zone: zone };

    if (zone === 'mouse') {
      state.attackPressed = true; tHeld.mouseatk = true;
    } else if (zone === 'joy') {
      joystick.active = true; joystick.id = e.pointerId;
      joystick.cx = p.x; joystick.cy = p.y; joystick.dx = 0; joystick.dy = 0;
    } else if (zone === 'ui') {
      clicks.push({ x: p.x, y: p.y, id: e.pointerId });
    } else {
      tPressed[zone] = true; tHeld[zone] = true;
    }
    if (canvasEl && canvasEl.setPointerCapture) {
      try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { }
    }
    e.preventDefault();
  }

  function onPointerMove(e) {
    var info = pointers[e.pointerId];
    var p = toLogical(e.clientX, e.clientY);
    if (info) { info.x = p.x; info.y = p.y; }
    if (joystick.active && e.pointerId === joystick.id) {
      joystick.dx = p.x - joystick.cx;
      joystick.dy = p.y - joystick.cy;
    }
    // arrasto para sliders da UI
    UI.pointerDrag(p.x, p.y, e.pointerId);
  }

  function onPointerUp(e) {
    var info = pointers[e.pointerId];
    if (info) {
      if (info.zone === 'joy' && e.pointerId === joystick.id) {
        joystick.active = false; joystick.dx = 0; joystick.dy = 0;
      } else if (info.zone === 'mouse') {
        tHeld.mouseatk = false; state.attackReleased = true;
      } else if (info.zone && info.zone !== 'ui') {
        tHeld[info.zone] = false;
        if (info.zone === 'attack') state.attackReleased = true;
      }
      delete pointers[e.pointerId];
    }
    UI.pointerUp(e.pointerId);
  }

  /* ---------- API por frame ---------- */
  function poll() {
    // teclado
    var mx = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    var run = !!(keys['ShiftLeft'] || keys['ShiftRight']);

    // joystick
    if (joystick.active) {
      var mag = Math.sqrt(joystick.dx * joystick.dx + joystick.dy * joystick.dy);
      var base = joyBase();
      if (mag > 8) {
        var v = U.clamp(mag / base.r, 0, 1);
        mx = (joystick.dx / mag) * v;
        run = v > 0.85;                     // empurrar até o fim = correr
      }
    }
    state.moveX = U.clamp(mx, -1, 1);
    state.run = run;

    // botões de toque
    if (tPressed.jump) state.jumpPressed = true;
    if (tPressed.attack) state.attackPressed = true;
    if (tPressed.interact) state.interactPressed = true;
    if (tPressed.switch) state.switchPressed = true;
    state.jumpHeld = !!(keys['Space'] || keys['ArrowUp'] || keys['KeyW'] || tHeld.jump);
    state.attackHeld = !!(keys['KeyJ'] || tHeld.attack || tHeld.mouseatk);
    tPressed = {};
  }

  function endFrame() {
    state.jumpPressed = false;
    state.attackPressed = false;
    state.attackReleased = false;
    state.interactPressed = false;
    state.switchPressed = false;
    state.pausePressed = false;
    state.inventoryPressed = false;
    clicks.length = 0;
  }

  /* ---------- desenho dos controles de toque ---------- */
  function drawTouch(ctx) {
    if (!touchMode) return;
    ctx.save();
    ctx.globalAlpha = 0.35;

    // joystick
    var jb = joyBase();
    var jx = joystick.active ? joystick.cx : jb.x;
    var jy = joystick.active ? joystick.cy : jb.y;
    ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(jx, jy, jb.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(160,210,255,0.25)';
    var kx = jx, ky = jy;
    if (joystick.active) {
      var mag = Math.sqrt(joystick.dx * joystick.dx + joystick.dy * joystick.dy) || 1;
      var lim = Math.min(mag, jb.r);
      kx = jx + joystick.dx / mag * lim; ky = jy + joystick.dy / mag * lim;
    }
    ctx.beginPath(); ctx.arc(kx, ky, jb.knob, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();

    // botões
    buttons().forEach(function (b) {
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = tHeld[b.id] ? 'rgba(120,200,255,0.5)' : 'rgba(80,120,180,0.28)';
      ctx.fill();
      ctx.strokeStyle = '#cfe8ff'; ctx.stroke();
      ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold ' + Math.round(b.r * 0.42) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, b.y);
    });
    ctx.restore();
  }

  function bind(canvas, toLogicalFn) {
    canvasEl = canvas;
    toLogical = toLogicalFn;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  return {
    bind: bind,
    poll: poll,
    endFrame: endFrame,
    drawTouch: drawTouch,
    state: state,
    clicks: clicks,
    isTouch: function () { return touchMode; },
    keys: keys
  };
})();
