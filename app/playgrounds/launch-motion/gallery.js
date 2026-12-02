import { renderSplash } from './animations.js';

const variants = [
  ['routes', 'Маршруты', 'Одна сумма проходит разными путями от отправителя к получателю.'],
  ['compare', 'Сравнение', 'Три стопки монет показывают, сколько можно получить при одном бюджете.'],
  ['prism', 'Призма', 'Три объёмных слоя собираются вместе — сумма, срок и надёжность одного способа.'],
];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const template = document.querySelector('#preview');
const gallery = document.querySelector('#gallery');
const previews = variants.map(([variant, title, description]) => {
  const card = template.content.firstElementChild.cloneNode(true);
  card.dataset.variant = variant;
  card.querySelector('h2').textContent = title;
  card.querySelector('.description').textContent = description;
  const button = card.querySelector('button');
  button.setAttribute('aria-label', 'Повторить заставку «' + title + '»');
  const canvas = card.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  gallery.append(card);
  let progress = 1;
  let frame = 0;

  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 3);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    renderSplash(ctx, variant, progress, width, height);
  }

  function play() {
    cancelAnimationFrame(frame);
    if (reduceMotion.matches) {
      progress = 1;
      draw();
      return;
    }
    const start = performance.now();
    function tick(now) {
      progress = Math.min(1, Math.max(0, (now - start) / 3000));
      draw();
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }

  new ResizeObserver(draw).observe(canvas);
  button.addEventListener('click', play);
  return { card, play, variant, button };
});

const replayAll = document.querySelector('#replay-all');
function playAll() { previews.forEach(preview => { if (!preview.card.hidden) preview.play(); }); }
document.querySelector('#variant').addEventListener('change', event => {
  const selected = event.target.value;
  const single = selected !== 'all';
  gallery.toggleAttribute('data-single', single);
  replayAll.textContent = single ? 'Повторить' : 'Повторить все';
  for (const preview of previews) {
    preview.card.hidden = single && selected !== preview.variant;
    preview.button.hidden = single;
  }
  playAll();
});
replayAll.addEventListener('click', playAll);
reduceMotion.addEventListener('change', playAll);
playAll();
