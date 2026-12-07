// Keyboard and mouse input: movement keys, action keys and click-to-pass/shoot.
// The world reads a fresh snapshot each fixed step; actions are queued and taken once.
export const ACTION_SHOOT = 1;
export const ACTION_PASS = 2;
export const ACTION_CLICK = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;
export const ACTION_SPRINT = 32;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

/** Attach listeners to `canvas` and return the input snapshot reader. */
export function createInput(canvas) {
  const down = new Set();
  let queued = 0;
  let clickX = 0;
  let clickY = 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    down.add(event.code);
    if (event.code === 'Space') {
      queued |= ACTION_SHOOT;
      event.preventDefault();
    } else if (event.code === 'KeyX') queued |= ACTION_PASS;
    else if (event.code === 'Enter') queued |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
  }

  function onKeyUp(event) {
    down.delete(event.code);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    queued |= ACTION_CLICK;
  }

  function onBlur() {
    down.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Normalised movement vector from the keys currently held. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of down) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting() {
      return down.has('ShiftLeft') || down.has('ShiftRight');
    },
    /** Take and clear the queued one-shot actions. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    clickPoint() {
      return { x: clickX, y: clickY };
    },
  };
}
