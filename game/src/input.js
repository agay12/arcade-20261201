// Input: keyboard, mouse and touch funnel into one intent object the
// simulation reads. Touch drags steer the core and auto-fire; mouse aims
// bolts and the left button (or Space) fires.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pointer: { x: 0, y: 0, down: false, active: false, touch: false },
    fire: false,
    dashEdge: false,
    anyEdge: false,
  };

  const keyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!input.keys.has(e.key)) {
      if (e.key === 'Shift' || e.key === 'e' || e.key === 'E') input.dashEdge = true;
      input.anyEdge = true;
    }
    input.keys.add(e.key);
  };
  const keyUp = (e) => input.keys.delete(e.key);

  const toField = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offX = (rect.width - 1280 * scale) / 2;
    const offY = (rect.height - 720 * scale) / 2;
    return {
      x: (clientX - rect.left - offX) / scale,
      y: (clientY - rect.top - offY) / scale,
    };
  };

  const mouseMove = (e) => {
    const p = toField(e.clientX, e.clientY);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.active = true;
    input.pointer.touch = false;
  };
  const mouseDown = (e) => {
    mouseMove(e);
    input.pointer.down = true;
    input.anyEdge = true;
  };
  const mouseUp = () => { input.pointer.down = false; };

  let touchId = null;
  const touchStart = (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    touchId = t.identifier;
    const p = toField(t.clientX, t.clientY);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.down = true;
    input.pointer.active = true;
    input.pointer.touch = true;
    input.anyEdge = true;
    if (e.touches.length > 1) input.dashEdge = true;
  };
  const touchMove = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier !== touchId) continue;
      const p = toField(t.clientX, t.clientY);
      input.pointer.x = p.x;
      input.pointer.y = p.y;
    }
  };
  const touchEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchId) {
        touchId = null;
        input.pointer.down = false;
      }
    }
  };

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('mouseup', mouseUp);
  canvas.addEventListener('touchstart', touchStart, { passive: false });
  canvas.addEventListener('touchmove', touchMove, { passive: false });
  canvas.addEventListener('touchend', touchEnd);
  canvas.addEventListener('touchcancel', touchEnd);

  /** Axis vector from WASD / arrows. */
  input.moveAxis = function moveAxis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('A') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('D') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('w') || this.keys.has('W') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('s') || this.keys.has('S') || this.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  };

  /** True while any fire control is held (Space, mouse, touch). */
  input.firing = function firing() {
    return this.keys.has(' ') || this.pointer.down;
  };

  input.focusing = function focusing() {
    return this.keys.has('Shift') || this.keys.has('ShiftLeft');
  };

  input.consumeEdges = function consumeEdges() {
    const out = { dash: this.dashEdge, any: this.anyEdge };
    this.dashEdge = false;
    this.anyEdge = false;
    return out;
  };

  return input;
}
