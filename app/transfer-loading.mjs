const duration = 2500;
const referenceDuration = 1340;
const starts = [25, 170, 325];
const arrivals = [425, 330, 265];
const departures = [675, 800, 955];
const exits = [280, 260, 255];

const clamp = value => Math.min(1, Math.max(0, value));
const ease = value => value * value * (3 - 2 * value);

function dotFrames(index) {
  const steps = Math.ceil(duration / 12);
  return Array.from({ length: steps + 1 }, (_, step) => {
    const offset = step / steps;
    const time = offset * referenceDuration;
    const arrival = clamp((time - starts[index]) / arrivals[index]);
    const exit = clamp((time - departures[index]) / exits[index]);
    // Shared drift keeps all three dots moving while they are in a row.
    const drift = (0.5 - offset) * 24;
    const x = (index - 1) * 14 + drift + 22 * (1 - ease(arrival)) - 43 * exit ** 2.7;
    const stretch = 1 + 0.24 * Math.sin(Math.PI * arrival) + 0.83 * ease(exit);
    return {
      offset,
      opacity: ease(clamp(arrival / 0.64)) * (1 - ease(exit)),
      transform: `translateX(${x}px) scale(${stretch}, ${1 / Math.sqrt(stretch)})`,
    };
  });
}

const frames = starts.map((_, index) => dotFrames(index));

export function playTransferLoading(surface) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const animations = Array.from(surface.querySelectorAll('.transfer-loading-dot'), (dot, index) =>
    dot.animate(frames[index], { duration }));
  return {
    finished: Promise.allSettled(animations.map(animation => animation.finished)),
    cancel: () => animations.forEach(animation => animation.cancel()),
  };
}
