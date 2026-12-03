// Distances and durations for the web prototype. The browser owns the keyboard and edge gestures.
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = 'cubic-bezier(0.2, 0, 0, 1)';
const easeExit = 'cubic-bezier(0.4, 0, 1, 1)';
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

const progressKey = '--paper-modal-progress';
const modalAnimations = new WeakMap();
function modalProgress(dialog) {
  return Number(getComputedStyle(dialog).getPropertyValue(progressKey));
}

// Include the clear space under the sheet and use the viewport above the keyboard.
function measureTravel(surface, dialog) {
  const viewport = window.visualViewport;
  const bottom = viewport?.scale === 1 ? viewport.offsetTop + viewport.height : window.innerHeight;
  const matrix = getComputedStyle(surface).transform;
  const offset = matrix === 'none' ? 0 : new DOMMatrixReadOnly(matrix).m42;
  const distance = Math.max(1, bottom - surface.getBoundingClientRect().top + offset);
  dialog.style.setProperty('--paper-modal-travel', distance + 'px');
  return distance;
}

function animateModal(dialog, from, to, id, duration, easing) {
  modalAnimations.get(dialog)?.cancel();
  dialog.style.setProperty(progressKey, String(to));
  const animation = dialog.animate([{ [progressKey]: from }, { [progressKey]: to }], {
    id, duration: reduced() ? 100 : duration, easing,
  });
  modalAnimations.set(dialog, animation);
  dialog.dispatchEvent(new Event('paper-modal-motion', { bubbles: true }));
  return animation;
}

export function moveSheet(surface, closing = false, kind = 'sheet') {
  const dialog = surface.closest('dialog');
  const from = closing ? modalProgress(dialog) : 0;
  measureTravel(surface, dialog);
  return animateModal(dialog, from, closing ? 0 : 1, 'paper-' + kind + (closing ? '-close' : '-open'),
    closing ? 200 : 350, closing ? easeExit : ease);
}

export function beginSheetPull(surface) {
  const dialog = surface.closest('dialog');
  const from = modalProgress(dialog);
  const distance = measureTravel(surface, dialog);
  modalAnimations.get(dialog)?.cancel();
  dialog.style.setProperty(progressKey, String(from));
  return { dialog, from, distance };
}

export function pullSheet(pull, delta) {
  pull.dialog.style.setProperty(progressKey, String(Math.max(0, Math.min(1, pull.from - delta / pull.distance))));
}

export function restoreSheet(dialog) {
  return animateModal(dialog, modalProgress(dialog), 1, 'paper-sheet-settle', 160, ease);
}

// Keep the native dialog modal until its exit finishes. Ignore repeated dismissals.
export function dismissSheet(surface, dismiss, kind = 'sheet') {
  const dialog = surface.closest('dialog');
  if (dialog.hasAttribute('data-leaving')) return;
  dialog.dataset.leaving = '';
  const exit = moveSheet(surface, true, kind);
  exit.onfinish = () => { if (dialog.isConnected) dismiss(); };
}

export function moveModalStep(surface, closing = false) {
  const fade = reduced();
  const property = fade ? 'opacity' : 'transform';
  const shown = fade ? 1 : 'translateX(0)';
  const hidden = fade ? 0 : 'translateX(100%)';
  const from = closing ? getComputedStyle(surface)[property] : hidden;
  surface.getAnimations().filter(animation => animation.id.startsWith('paper-step-')).forEach(animation => animation.cancel());
  return surface.animate([{ [property]: from }, { [property]: closing ? hidden : shown }], {
    id: 'paper-step-' + (closing ? 'back' : 'forward'), duration: fade ? 100 : closing ? 160 : 220,
    easing: closing ? easeExit : ease, fill: closing ? 'forwards' : 'none',
  });
}
