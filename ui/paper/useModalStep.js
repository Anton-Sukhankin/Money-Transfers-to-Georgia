import { useLayoutEffect, useRef } from 'react';
import { moveModalStep } from './motion.js';

// Keep the previous step painted and inert until the foreground has left.
export function useModalStep(open) {
  const surface = useRef(null);
  const leaving = useRef(false);
  useLayoutEffect(() => {
    leaving.current = false;
    if (!open) return;
    const node = surface.current;
    const entrance = moveModalStep(node);
    return () => {
      entrance.cancel();
      node.getAnimations().filter(animation => animation.id === 'paper-step-back').forEach(animation => animation.cancel());
    };
  }, [open]);
  function pop(done) {
    if (!surface.current || leaving.current) return;
    leaving.current = true;
    const node = surface.current;
    const exit = moveModalStep(node, true);
    exit.onfinish = () => { if (node.isConnected) done(); };
  }
  return [surface, pop];
}
