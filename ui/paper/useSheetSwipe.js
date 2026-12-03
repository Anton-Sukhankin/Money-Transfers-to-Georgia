import { useLayoutEffect, useRef } from 'react';
import { beginSheetPull, pullSheet, restoreSheet } from './motion.js';

const interactiveTarget = 'button, a, input, label, textarea, select, iframe, [contenteditable=true]';

// A pull belongs to the sheet only if it started at the top and moved down.
// Leave the first upward/horizontal movement and long-press selection native.
export function useSheetSwipe(surfaceRef, requestClose, enabled = true) {
  const close = useRef(requestClose);
  useLayoutEffect(() => { close.current = requestClose; });
  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface || !enabled) return;
    let touch = null;
    function settle() {
      if (touch?.pull) restoreSheet(touch.pull.dialog);
    }
    function start(event) {
      if (event.touches.length !== 1) { cancel(); return; }
      const target = event.target;
      if (!surface.contains(target) || target.closest(interactiveTarget) || !window.getSelection()?.isCollapsed) return;
      const t = event.touches[0];
      const bounds = surface.getBoundingClientRect();
      if (t.clientX < bounds.left || t.clientX > bounds.right || t.clientY < bounds.top || t.clientY > bounds.bottom) return;
      const pane = surface.querySelector('[data-screen-scroll]');
      if (pane?.scrollTop > 1) return;
      if (surface.closest('dialog').hasAttribute('data-leaving')) return;
      touch = { id: t.identifier, x: t.clientX, y: t.clientY, distance: 0 };
    }
    function move(event) {
      if (!touch) return;
      if (event.touches.length !== 1 || !event.cancelable || !window.getSelection()?.isCollapsed) { cancel(); return; }
      const t = event.touches[0];
      if (t.identifier !== touch.id) { cancel(); return; }
      const dx = Math.abs(t.clientX - touch.x);
      const dy = t.clientY - touch.y;
      if (!touch.pull) {
        if (Math.max(dx, Math.abs(dy)) < 6) return;
        if (dy <= dx) { touch = null; return; }
        touch.pull = beginSheetPull(surface);
      }
      event.preventDefault();
      touch.distance = Math.max(0, dy);
      pullSheet(touch.pull, touch.distance);
    }
    function end() {
      if (!touch) return;
      const threshold = Math.min(96, Math.max(48, surface.offsetHeight * 0.23));
      if (touch.distance < threshold || close.current() !== true) settle();
      touch = null;
    }
    function cancel() { settle(); touch = null; }
    surface.addEventListener('touchstart', start, { passive: true });
    surface.addEventListener('touchmove', move, { passive: false });
    surface.addEventListener('touchend', end);
    surface.addEventListener('touchcancel', cancel);
    return () => {
      surface.removeEventListener('touchstart', start);
      surface.removeEventListener('touchmove', move);
      surface.removeEventListener('touchend', end);
      surface.removeEventListener('touchcancel', cancel);
    };
  }, [surfaceRef, enabled]);
}
