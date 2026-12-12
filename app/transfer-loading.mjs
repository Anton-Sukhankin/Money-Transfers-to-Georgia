const duration = 3500;
const stepsPerTurn = 60;

// Each card takes one turn on top, then rises two levels as its neighbours move.
function cardPose(index, turn, progress) {
  const level = (index - turn + 3) % 3;
  const u = (1 - Math.cos(Math.PI * progress)) / 2;
  const wave = Math.sin(Math.PI * u);
  const travel = 65 * wave;
  const slide = -0.42 * travel;
  const moving = level === 0;
  const x = moving ? slide + travel : slide;
  const y = moving ? -12 + 24 * u - 10 * Math.sin(2 * Math.PI * u) : 12 * (level - 1 - u);
  const angle = moving ? -0.37 * wave : 0;
  const tilt = moving ? 0.56 + 0.21 * wave : 0.56;

  return {
    transform: `translate(${x}px, ${y}px) rotate(${angle}rad) scaleY(${tilt}) rotate(-0.55rad)`,
    // Change depth only when the moving card is clear of the stack.
    zIndex: moving ? (progress < 0.5 ? 3 : 0) : 3 - level,
  };
}

const frames = [0, 1, 2].map(index =>
  Array.from({ length: 3 * stepsPerTurn + 1 }, (_, step) =>
    cardPose(index, Math.floor(step / stepsPerTurn), (step % stepsPerTurn) / stepsPerTurn)));

export const restingCards = frames.map(poses => poses[0]);

export function playTransferLoading(surface) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const animations = Array.from(surface.querySelectorAll('.transfer-loading-card'), (card, index) =>
    card.animate(frames[index], { duration }));
  return {
    finished: Promise.allSettled(animations.map(animation => animation.finished)),
    cancel: () => animations.forEach(animation => animation.cancel()),
  };
}
