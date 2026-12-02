// Keyboard and pointer input for Verdant Seasons.
// Held keys steer the gardener; one-shot presses (tool use, tool switch,
// end day, pause) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.
// Mouse position is kept in logical 1280x720 coordinates, and clicks are
// queued with their position, so a click on a plot always lands on it.

export const ACTION_CONFIRM = 1; // Space / Enter / click: use the tool
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_TOOL_WATER = 8;
export const ACTION_TOOL_HARVEST = 16;
export const ACTION_TOOL_COMPOST = 32;
export const ACTION_TOOL_HOE = 64;
export const ACTION_SELL_ALL = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SEED_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };

export function createInput(target, canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let seedKey = -1;
  let mouse = { x: 640, y: 400, inside: false };
  let clicks = [];

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyN') { if (!event.repeat) actions |= ACTION_END_DAY; }
    else if (event.code === 'KeyQ') { if (!event.repeat) actions |= ACTION_TOOL_WATER; }
    else if (event.code === 'KeyH') { if (!event.repeat) actions |= ACTION_TOOL_HARVEST; }
    else if (event.code === 'KeyC') { if (!event.repeat) actions |= ACTION_TOOL_COMPOST; }
    else if (event.code === 'KeyX') { if (!event.repeat) actions |= ACTION_TOOL_HOE; }
    else if (event.code === 'KeyB') { if (!event.repeat) actions |= ACTION_SELL_ALL; }
    else if (event.code in SEED_KEYS) { if (!event.repeat) seedKey = SEED_KEYS[event.code]; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => { up = down = left = right = false; });

  target.addEventListener('pointermove', (event) => {
    mouse = { ...toLogical(event), inside: true };
  });
  target.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse = { ...p, inside: true };
    clicks.push(p);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Steering direction, each axis -1, 0 or 1. */
    axis() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    mouse() { return mouse; },
    takeClicks() { const c = clicks; clicks = []; return c; },
    takeSeedKey() { const k = seedKey; seedKey = -1; return k; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
