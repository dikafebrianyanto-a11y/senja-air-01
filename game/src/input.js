// input.js — keyboard, mouse-drag steering and touch buttons, folded into
// one small input state the flight model reads each frame.

export function createInput(canvas) {
  const keys = new Set();
  const state = { pitch: 0, roll: 0, throttle: 0, flaps: false };
  let drag = null;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    state.roll = clamp((e.clientX - drag.x) / 130);
    state.pitch = clamp(-(e.clientY - drag.y) / 130);
  });
  const endDrag = () => { drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  for (const btn of document.querySelectorAll('#touch button')) {
    const code = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }[btn.dataset.k];
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(code); });
    btn.addEventListener('pointerup', () => keys.delete(code));
    btn.addEventListener('pointerleave', () => keys.delete(code));
  }

  function clamp(v) { return Math.max(-1, Math.min(1, v)); }

  return {
    keys,
    read() {
      if (!drag) {
        state.roll = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0)
          - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
        state.pitch = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0)
          - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
      }
      state.throttle = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0)
        - (keys.has('ControlLeft') || keys.has('ControlRight') ? 1 : 0);
      state.flaps = keys.has('Space');
      return state;
    },
    pressed(code) {
      if (!keys.has(code)) return false;
      keys.delete(code);
      return true;
    },
  };
}
