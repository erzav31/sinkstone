// Keyboard and mouse, translated into the few things the rules understand: a walk direction, a jump,
// a hotbar slot, and a click on a cell. The canvas is scaled by CSS, so pointer pixels are mapped back
// to the 1280x800 drawing surface first.
import { VIEW, cellAt } from './config.js';

export function createInput(canvas, audio) {
  const down = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, inside: false };
  // The cell clicked, not merely that a click happened: the pointer can move before the next frame,
  // and a dig must land where the player aimed it.
  let digCell = null;
  let placeCell = null;
  let slotQueued = -1;
  let confirmQueued = false;
  let restartQueued = false;

  function pointerOf(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    Object.assign(mouse, pointerOf(event), { inside: true });
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    Object.assign(mouse, pointerOf(event), { inside: true });
    if (audio) audio.unlock();
    const cell = cellAt(mouse.x, mouse.y);
    if (event.button === 2) placeCell = cell;
    else if (event.button === 0) digCell = cell;
    // The title and end screens both say a click begins the run, so a click must also confirm.
    confirmQueued = true;
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (audio) audio.unlock();
    down.add(event.code);
    if (event.code.startsWith('Digit')) {
      const n = Number.parseInt(event.code.slice(5), 10);
      if (n >= 1 && n <= 6) slotQueued = n - 1;
    }
    if (event.code === 'KeyR') restartQueued = true;
    if (event.code === 'Enter' || event.code === 'Space') confirmQueued = true;
  });
  window.addEventListener('keyup', (event) => down.delete(event.code));
  window.addEventListener('blur', () => down.clear());

  const held = (...codes) => codes.some((code) => down.has(code));

  return {
    mouse,
    move() {
      return {
        left: held('KeyA', 'ArrowLeft'),
        right: held('KeyD', 'ArrowRight'),
      };
    },
    jump() {
      return held('KeyW', 'ArrowUp', 'Space');
    },
    /** The slot key pressed since the last call, or -1. */
    takeSlot() {
      const slot = slotQueued;
      slotQueued = -1;
      return slot;
    },
    /** Clicks since the last call, as the cell that was under the pointer when it was pressed. */
    takeClicks() {
      const result = { dig: digCell, place: placeCell };
      digCell = null;
      placeCell = null;
      return result;
    },
    /** Enter/space and R, consumed once. */
    takeActions() {
      const result = { confirm: confirmQueued, restart: restartQueued };
      confirmQueued = false;
      restartQueued = false;
      return result;
    },
  };
}
