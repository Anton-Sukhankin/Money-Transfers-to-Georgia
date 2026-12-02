// Distances and durations for the web prototype. The browser owns the keyboard and edge gestures.
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = 'cubic-bezier(0.2, 0, 0, 1)';
const presetAmountId = 'paper-preset-amount';

export function stopPresetAmountMotion(input) {
  input?.getAnimations?.().find(animation => animation.id === presetAmountId)?.cancel();
}

export function animatePresetAmount(input) {
  if (!input?.animate) return;
  const fade = reduced();
  const playing = input.getAnimations().find(animation => animation.id === presetAmountId);
  const current = playing ? getComputedStyle(input) : null;
  const from = { opacity: current?.opacity ?? 0.58 };
  const to = { opacity: 1 };
  if (!fade) {
    from.transform = current?.transform ?? 'translateX(-4px)';
    to.transform = 'translateX(0)';
  }
  playing?.cancel();
  return input.animate([from, to], { id: presetAmountId, duration: fade ? 100 : 150, easing: ease });
}

export function enterPage(node, direction = 'forward') {
  if (!node?.animate) return;
  const fade = reduced() || direction === 'refresh';
  const from = { opacity: 0.65 };
  const to = { opacity: 1 };
  if (!fade) {
    from.transform = 'translateX(' + (direction === 'back' ? -8 : 8) + 'px)';
    to.transform = 'translateX(0)';
  }
  return node.animate([from, to], {
    id: 'paper-page-' + direction, duration: fade ? 100 : direction === 'back' ? 160 : 220, easing: ease,
  });
}

export function moveSheet(node, closing = false) {
  if (!node?.animate) return;
  const fade = reduced();
  const current = getComputedStyle(node);
  const from = { opacity: closing ? current.opacity : 0 };
  const to = { opacity: closing ? 0 : 1 };
  if (!fade) {
    from.transform = closing ? current.transform : 'translateY(16px)';
    to.transform = closing ? 'translateY(12px)' : 'translateY(0)';
  }
  // Sample the visible frame above before replacing a still-running entrance.
  node.getAnimations().filter(animation => animation.id.startsWith('paper-')).forEach(animation => animation.cancel());
  return node.animate([from, to], {
    id: closing ? 'paper-sheet-close' : 'paper-sheet-open', duration: fade ? 100 : closing ? 150 : 350,
    easing: ease, fill: closing ? 'forwards' : 'none',
  });
}

// Keep the native dialog modal until its exit finishes. Ignore repeated dismissals.
export function dismissSheet(node, dismiss) {
  if (node?.getAnimations().some(animation => animation.id === 'paper-sheet-close')) return;
  const exit = moveSheet(node, true);
  if (exit) exit.onfinish = () => { if (node.isConnected) dismiss(); };
  else dismiss();
}
