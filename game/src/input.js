// Button House — mouse and keyboard, normalized to the 1280x800 stage
// so aiming feels the same at any window size.

import { STAGE } from './config.js';

export function attachInput(canvas, handlers) {
  const toStage = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE.width,
      y: ((event.clientY - rect.top) / rect.height) * STAGE.height,
    };
  };

  canvas.addEventListener('pointermove', (event) => {
    handlers.onPointerMove(toStage(event));
  });
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    handlers.onPointerDown(toStage(event));
  });
  canvas.addEventListener('pointerup', (event) => {
    handlers.onPointerUp(toStage(event));
  });
  canvas.addEventListener('pointercancel', () => handlers.onPointerUp(null));

  window.addEventListener('keydown', (event) => {
    if (event.repeat && event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') {
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
      event.preventDefault();
    }
    handlers.onKeyDown(event.code);
  });
  window.addEventListener('keyup', (event) => {
    handlers.onKeyUp(event.code);
  });
}

export function pointInRect(point, rect) {
  return (
    point &&
    point.x >= rect.x &&
    point.x <= rect.x + rect.w &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.h
  );
}
