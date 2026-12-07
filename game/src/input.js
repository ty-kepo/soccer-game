// Keyboard and mouse input for desktop play.
export const keys = new Set();
export const mouse = { x: 640, y: 360, down: false, clicked: false, used: false };

export function initInput(canvas, onAction) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) onAction('keydown', k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    onAction('keyup', k);
  });
  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    mouse.y = ((e.clientY - r.top) / r.height) * 720;
  }
  canvas.addEventListener('mousemove', (e) => { toGame(e); mouse.used = true; });
  canvas.addEventListener('mousedown', (e) => {
    toGame(e); mouse.down = true; mouse.clicked = true; mouse.used = true;
    onAction('mousedown', 'mouse');
  });
  window.addEventListener('mouseup', () => {
    if (mouse.down) onAction('mouseup', 'mouse');
    mouse.down = false;
  });
  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    if (t) { toGame(t); mouse.down = true; mouse.clicked = true; onAction('mousedown', 'mouse'); }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    mouse.down = false; onAction('mouseup', 'mouse'); e.preventDefault();
  }, { passive: false });
}

export function moveVector() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
}

export function sprinting() {
  return keys.has('shift');
}

export function consumeClick() {
  const c = mouse.clicked;
  mouse.clicked = false;
  return c;
}
