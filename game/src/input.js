// Keyboard and mouse, read once a frame. Movement is A/D or the arrow keys,
// aiming follows the mouse, firing is click or held Space, dash is Shift or
// right click. Edge-triggered actions (confirm, pause, dash, mute, restart)
// are consumed with takeActions so one press never fires twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const DASH_KEYS = new Set(['ShiftLeft', 'ShiftRight']);
const MUTE_KEYS = new Set(['KeyM']);
const RESTART_KEYS = new Set(['KeyR']);
const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let firing = false;
  let mouseX = 640;
  let mouseY = 200;
  let mouseInside = false;

  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  function onKeyDown(event) {
    if (CONFIRM_KEYS.has(event.code)) {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE_KEYS.has(event.code)) actions |= ACTION_PAUSE;
    else if (DASH_KEYS.has(event.code)) actions |= ACTION_DASH;
    else if (MUTE_KEYS.has(event.code)) actions |= ACTION_MUTE;
    else if (RESTART_KEYS.has(event.code)) actions |= ACTION_RESTART;
    if (LEFT_KEYS.has(event.code) || RIGHT_KEYS.has(event.code)) event.preventDefault();
    keys.add(event.code);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const p = toGame(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
    mouseInside = true;
  }

  function onMouseDown(event) {
    const p = toGame(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
    if (event.button === 0) {
      firing = true;
      actions |= ACTION_CONFIRM;
    } else if (event.button === 2) actions |= ACTION_DASH;
    event.preventDefault();
  }

  function onMouseUp(event) {
    if (event.button === 0) firing = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    keys.clear();
    firing = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('blur', onBlur);

  return {
    /** -1, 0 or 1: which way around the ring the ship is steering. */
    move() {
      const left = keys.has('KeyA') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** Aim point in game coordinates (the mouse, or straight up before it moves). */
    aim() {
      return { x: mouseX, y: mouseY, inside: mouseInside };
    },
    isFiring() {
      return firing || keys.has('Space');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
