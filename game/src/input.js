// Keyboard + mouse input. Keys are tracked by code; one-shot presses are queued
// so a tap between frames is never lost.

export const input = {
  keys: new Set(),
  pressed: new Set(),
  mouse: { x: 640, y: 384, down: false, clicked: false, active: false },
};

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL',
  'KeyZ', 'KeyX', 'KeyC', 'ShiftLeft', 'ShiftRight',
]);

export function attachInput(canvas, toGameCoords) {
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  const clearAll = () => {
    input.keys.clear();
    input.pressed.clear();
    input.mouse.down = false;
    input.mouse.clicked = false;
    input.blurred = true;
  };
  window.addEventListener('blur', clearAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); });

  canvas.addEventListener('mousemove', (e) => {
    input.mouse.active = true; // only a real mouse move counts as aiming
    const p = toGameCoords(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // left button only: no right/middle-click shots
    const p = toGameCoords(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export const down = (...codes) => codes.some((c) => input.keys.has(c));

// Consume a one-shot press (true once per physical press).
export function pressed(...codes) {
  let hit = false;
  for (const c of codes) if (input.pressed.delete(c)) hit = true;
  return hit;
}

export function moveVector() {
  let x = 0, y = 0;
  if (down('KeyA', 'ArrowLeft')) x -= 1;
  if (down('KeyD', 'ArrowRight')) x += 1;
  if (down('KeyW', 'ArrowUp')) y -= 1;
  if (down('KeyS', 'ArrowDown')) y += 1;
  if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

export function endFrame() {
  input.pressed.clear();
  input.mouse.clicked = false;
}
