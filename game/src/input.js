// Keyboard and mouse, read once a frame: which keys are held, which were pressed since the last
// frame (an edge, cleared by endFrame), and where the pointer is in the game's own 1280x720
// coordinates whatever the window size. Keys the game uses never scroll the page.

import { VIEW } from './config.js';

const HELD_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyQ', 'KeyD', 'KeyP', 'KeyM', 'KeyR',
  'KeyH', 'Enter', 'Escape', 'Digit1', 'Digit2', 'Numpad1', 'Numpad2',
]);

export function createInput(canvas) {
  const held = new Set();
  const edges = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, down: false, moved: false };

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width > 0 ? VIEW.width / rect.width : 1;
    const sy = rect.height > 0 ? VIEW.height / rect.height : 1;
    mouse.x = (event.clientX - rect.left) * sx;
    mouse.y = (event.clientY - rect.top) * sy;
    mouse.moved = true;
  }

  window.addEventListener('keydown', (event) => {
    if (HELD_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) edges.add(event.code);
    held.add(event.code);
  });

  window.addEventListener('keyup', (event) => {
    if (HELD_KEYS.has(event.code)) event.preventDefault();
    held.delete(event.code);
  });

  window.addEventListener('blur', () => {
    held.clear();
    mouse.down = false;
  });

  canvas.addEventListener('mousemove', toGame);
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      mouse.down = true;
      edges.add('Mouse0');
      toGame(event);
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    isHeld(code) {
      return held.has(code);
    },
    anyHeld(...codes) {
      for (let index = 0; index < codes.length; index += 1) if (held.has(codes[index])) return true;
      return false;
    },
    wasPressed(code) {
      return edges.has(code);
    },
    /** A press taken once: the edge is removed, so a frame's later fixed steps never see it again. */
    takePressed(code) {
      if (!edges.has(code)) return false;
      edges.delete(code);
      return true;
    },
    /** Thrust as -1..1 on each axis, the way the ship reads it. */
    thrust() {
      let x = 0;
      let y = 0;
      if (this.anyHeld('KeyA', 'ArrowLeft')) x -= 1;
      if (this.anyHeld('KeyD', 'ArrowRight')) x += 1;
      if (this.anyHeld('KeyW', 'ArrowUp')) y -= 1;
      if (this.anyHeld('KeyS', 'ArrowDown')) y += 1;
      const length = Math.hypot(x, y);
      if (length > 1) {
        x /= length;
        y /= length;
      }
      return { x, y };
    },
    endFrame() {
      edges.clear();
      mouse.moved = false;
    },
  };
}
