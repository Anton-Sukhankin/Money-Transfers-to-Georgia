const choices = document.querySelector('#choices');
const indicator = document.querySelector('.indicator');
const pause = document.querySelector('#pause');
const replay = document.querySelector('#replay');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const variants = [
  { id: 'ring', title: 'Кольцо', description: 'Белая дуга вращается по тонкому ободу.' },
  { id: 'spinner', title: 'Спиннер', description: 'Двенадцать штрихов загораются по кругу.', parts: 12 },
  { id: 'dots', title: 'Три точки', description: 'Точки плавно поднимаются по очереди.', parts: 3 },
  { id: 'bars', title: 'Волна', description: 'Пять полос меняют высоту волной.', parts: 5 },
  { id: 'line', title: 'Полоса загрузки', description: 'Светлый сегмент проходит по дорожке.', parts: 1 },
];
let selected;

function restart() {
  const loader = document.createElement('span');
  loader.className = 'loader ' + selected.id;
  for (let i = 0; i < (selected.parts ?? 0); i++) {
    const part = document.createElement('i');
    part.style.setProperty('--i', i);
    loader.append(part);
  }
  indicator.replaceChildren(loader);
  indicator.removeAttribute('data-paused');
  pause.textContent = 'Пауза';
  pause.disabled = replay.disabled = reducedMotion.matches;
}

function select(id) {
  selected = variants.find(variant => variant.id === id) ?? variants[0];
  if (location.hash !== '#' + selected.id) history.replaceState(null, '', '#' + selected.id);
  for (const button of choices.children) button.setAttribute('aria-pressed', String(button.value === selected.id));
  restart();
}

for (const { id, title, description } of variants) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = id;
  button.innerHTML = '<span class="mark" aria-hidden="true"></span><span><strong>' + title
    + '</strong><small>' + description + '</small></span>';
  button.addEventListener('click', () => select(id));
  choices.append(button);
}
pause.addEventListener('click', () => {
  pause.textContent = indicator.toggleAttribute('data-paused') ? 'Продолжить' : 'Пауза';
});
replay.addEventListener('click', restart);
reducedMotion.addEventListener('change', restart);
window.addEventListener('hashchange', () => select(location.hash.slice(1)));
select(location.hash.slice(1));
