import mark from '../../launch-wordmark.svg?raw';

const gallery = document.querySelector('#gallery');
const template = document.querySelector('#preview');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const variants = [
  { title: 'Лёгкое появление', scale: 0.96, duration: 300, easing: 'cubic-bezier(.2, 0, 0, 1)' },
  { title: 'Плавный рост', scale: 0.86, duration: 520, easing: 'cubic-bezier(.35, 0, .15, 1)' },
  { title: 'Отдаление', scale: 1.10, duration: 680, easing: 'cubic-bezier(.22, .61, .36, 1)' },
];

const previews = variants.map(variant => {
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector('h2').textContent = variant.title;
  card.querySelector('.description').textContent = `${Math.round(variant.scale * 100)}% → 100% · ${variant.duration} мс`;
  card.querySelector('.screen').innerHTML = mark;
  gallery.append(card);
  const svg = card.querySelector('svg');
  const button = card.querySelector('button');
  button.setAttribute('aria-label', 'Повторить — ' + variant.title);
  function replay() {
    svg.getAnimations().forEach(animation => animation.cancel());
    button.disabled = reduced.matches;
    if (reduced.matches) return;
    svg.animate(
      [{ opacity: 0, transform: `scale(${variant.scale})` }, { opacity: 1, transform: 'scale(1)' }],
      { duration: variant.duration, easing: variant.easing },
    );
  }
  button.addEventListener('click', replay);
  return replay;
});

const all = document.querySelector('#replay-all');
function replayAll() {
  all.disabled = reduced.matches;
  previews.forEach(replay => replay());
}
all.addEventListener('click', replayAll);
reduced.addEventListener('change', replayAll);
replayAll();
