export function createPointer(canvas, { onPick, onHover }) {
  const pointers = new Map();
  let drag = null;
  let pinch = null;
  let lastClick = 0;

  function ndcFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
    };
  }

  function onPointerDown(event) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    canvas.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0 };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) };
      drag = null;
    }
  }

  function onPointerMove(event) {
    const prev = pointers.get(event.pointerId);
    if (prev) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.dist > 0) onHover(null, { zoom: pinch.dist / dist });
      pinch.dist = dist;
      return;
    }
    if (drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 3) onHover(null, { orbitX: -dx * 0.008, orbitY: -dy * 0.006 });
      return;
    }
    onHover(ndcFromEvent(event));
  }

  function onPointerUp(event) {
    const moved = drag && drag.id === event.pointerId ? drag.moved : 99;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag && event.pointerId === drag.id) {
      drag = null;
      if (moved < 6) {
        const now = performance.now();
        const double = now - lastClick < 320;
        lastClick = now;
        onPick(ndcFromEvent(event), { double, shift: event.shiftKey });
      }
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    onHover(null, { zoom: event.deltaY > 0 ? 1.08 : 0.92 });
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return () => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
  };
}
