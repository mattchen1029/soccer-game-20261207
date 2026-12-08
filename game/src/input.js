// Street Strikers — input.js
// One job: read the keyboard and the mouse and remember what the player is
// doing right now, in pitch coordinates. The game loop asks this module;
// it never moves a player itself.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    // Movement keys currently held, as a unit-ish vector set by the loop.
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    // Space is held to charge a shot; released to shoot.
    shootHeld: false,
    shootReleased: false,
    shootHeldTime: 0,
    // The last mouse click on the pitch (for a pass toward a point).
    click: null,
    // Any key pressed since the last check (menus listen for this).
    anyKey: false,
    // Mouse position in pitch coordinates, for aiming.
    mouseX: 0,
    mouseY: 0,
    mouseInside: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  function updateDerived() {
    state.up = keys.has('up');
    state.down = keys.has('down');
    state.left = keys.has('left');
    state.right = keys.has('right');
    state.sprint = keys.has('sprint');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    state.anyKey = true;
    if (KEYMAP[event.code]) {
      keys.add(KEYMAP[event.code]);
      updateDerived();
    }
    if (event.code === 'Space' && !event.repeat) {
      state.shootHeld = true;
      state.shootHeldTime = 0;
    }
    if (event.code === 'KeyM' && !event.repeat) state.toggleMute = true;
    if (event.code === 'KeyR' && !event.repeat) state.restartPressed = true;
    if (event.code === 'Enter' && !event.repeat) state.confirmPressed = true;
    if (event.code === 'KeyP' && !event.repeat) state.pausePressed = true;
  });

  window.addEventListener('keyup', (event) => {
    if (KEYMAP[event.code]) {
      keys.delete(KEYMAP[event.code]);
      updateDerived();
    }
    if (event.code === 'Space') {
      state.shootHeld = false;
      state.shootReleased = true;
    }
  });

  window.addEventListener('blur', () => {
    keys.clear();
    updateDerived();
    state.shootHeld = false;
  });

  function toPitch(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * 960,
      y: (event.clientY - rect.top) / rect.height * 600,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toPitch(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseInside = true;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toPitch(event);
    state.click = { x: p.x, y: p.y, button: event.button };
    state.anyKey = true;
  });

  // The loop calls this once per frame after reading the state.
  state.endFrame = function endFrame(dt) {
    if (state.shootHeld) state.shootHeldTime += dt;
    state.shootReleased = false;
    state.anyKey = false;
    state.click = null;
    state.toggleMute = false;
    state.restartPressed = false;
    state.confirmPressed = false;
    state.pausePressed = false;
  };

  // Movement direction from the held keys, normalised.
  state.moveVector = function moveVector() {
    const x = (state.right ? 1 : 0) - (state.left ? 1 : 0);
    const y = (state.down ? 1 : 0) - (state.up ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0 };
    return { x: x / len, y: y / len };
  };

  return state;
}
