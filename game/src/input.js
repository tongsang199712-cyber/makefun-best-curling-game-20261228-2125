// Keyboard and mouse: aiming, charging the weight, and scrubbing to sweep.
// Sweeping strength comes from how fast the mouse scrubs side to side (or holding S),
// the way a real sweeper's effort is all in the stroke rate.

import { VIEW_W, VIEW_H } from "./config.js";

export function createInput(canvas) {
  const input = {
    mouseX: VIEW_W / 2, mouseY: VIEW_H / 2, mouseDown: false,
    keys: new Set(), scrub: 0, clicked: null, pressed: new Set(),
    lastMouseX: VIEW_W / 2, lastMoveAt: performance.now(),
  };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * VIEW_W,
      ((event.clientY - rect.top) / rect.height) * VIEW_H,
    ];
  }

  canvas.addEventListener("pointermove", (event) => {
    const [x, y] = toCanvas(event);
    const now = performance.now();
    const dt = Math.max(8, now - input.lastMoveAt);
    const speed = Math.abs(x - input.lastMouseX) / dt; // px per ms, sideways scrubbing
    input.scrub = Math.min(1, input.scrub * 0.55 + speed * 0.85);
    input.lastMouseX = x;
    input.lastMoveAt = now;
    input.mouseX = x;
    input.mouseY = y;
  });
  canvas.addEventListener("pointerdown", (event) => {
    const [x, y] = toCanvas(event);
    input.mouseX = x; input.mouseY = y;
    input.mouseDown = true;
    input.clicked = { x, y };
  });
  window.addEventListener("pointerup", () => { input.mouseDown = false; });
  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener("keyup", (event) => input.keys.delete(event.code));
  window.addEventListener("blur", () => { input.keys.clear(); input.mouseDown = false; });

  // Called once per frame after the game has read the edge-triggered state.
  input.endFrame = (dt) => {
    input.clicked = null;
    input.pressed.clear();
    input.scrub *= Math.exp(-dt * 5.5); // effort fades the moment you stop scrubbing
  };
  input.sweepStrength = () => {
    const held = input.keys.has("KeyS") || input.mouseDown ? 0.82 : 0;
    return Math.max(held, input.scrub);
  };
  return input;
}
