// Keyboard, mouse and touch input, read as one small surface.
// The world asks for a direction, a dash, a hide and the menu actions;
// how the player produced them (keys, click, drag, buttons) is this file's job.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_HIDE = 8;
export const ACTION_MUTE = 16;

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};

export function createInput(canvas, dashButton, hideButton) {
  const held = new Set();
  let actions = 0;
  let sprintHeld = false;
  // A drag on the canvas is a virtual joystick: direction from the drag start.
  let drag = null;
  let joy = { x: 0, y: 0 };

  function press(action) {
    actions |= action;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const dir = KEYMAP[event.code];
    if (dir) {
      held.add(dir);
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprintHeld = true;
    else if (event.code === 'Space') { press(ACTION_DASH); event.preventDefault(); }
    else if (event.code === 'KeyE' || event.code === 'KeyH') press(ACTION_HIDE);
    else if (event.code === 'Enter') press(ACTION_CONFIRM);
    else if (event.code === 'KeyP' || event.code === 'Escape') press(ACTION_PAUSE);
    else if (event.code === 'KeyM') press(ACTION_MUTE);
  }

  function onKeyUp(event) {
    const dir = KEYMAP[event.code];
    if (dir) held.delete(dir);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprintHeld = false;
  }

  function pointerPos(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPointerDown(event) {
    drag = { start: pointerPos(event) };
    joy = { x: 0, y: 0 };
  }

  function onPointerMove(event) {
    if (!drag) return;
    const pos = pointerPos(event);
    const dx = pos.x - drag.start.x;
    const dy = pos.y - drag.start.y;
    const len = Math.hypot(dx, dy);
    const max = 60;
    const scale = len > max ? max / len : 1;
    joy = { x: (dx * scale) / max, y: (dy * scale) / max };
  }

  function onPointerUp() {
    drag = null;
    joy = { x: 0, y: 0 };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('click', () => press(ACTION_CONFIRM));
  if (dashButton) dashButton.addEventListener('click', () => press(ACTION_DASH));
  if (hideButton) hideButton.addEventListener('click', () => press(ACTION_HIDE));

  return {
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      x += joy.x;
      y += joy.y;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    sprinting() {
      return sprintHeld;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
