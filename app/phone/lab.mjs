import { mountDevicePreview } from './devices.mjs';
import { variants as detailVariants } from '../playgrounds/detail-variants/variants.mjs';
import { archiveRoutes } from '../playgrounds/results/tbc-example.mjs';

const views = new Map([
  ['playground', { title: 'HTML-полигон', path: '../playgrounds/' }],
  ['flow', { title: 'Базовый сценарий полигона', path: '../playgrounds/results/?example=tbc&editor=currency&screen=entry&theme=base' }],
  ['banks', { title: 'Другие банки', path: '../playgrounds/banks/#banks' }],
  ['currency', { title: 'Рубли и лари', path: '../playgrounds/results/?example=tbc&editor=currency' }],
  ['conditions', { title: 'Дополнительные условия', path: '../playgrounds/results/?example=tbc&editor=currency&screen=entry#conditions' }],
  ['budget', {
    title: 'Бюджет и валюта', path: '../playgrounds/results/?example=tbc&editor=currency&screen=entry&theme=base&currency-variant=divider',
    variant: { id: 'budgetVariant', control: 'budget-variant-control', type: 'budget-variant', ready: 'budget-variants-ready' },
  }],
  ['results', {
    title: 'Варианты перевода', path: '../playgrounds/results-variants/?embedded=1',
    variant: { id: 'resultsVariant', control: 'results-variant-control', type: 'results-variant', ready: 'results-variants-ready' },
  }],
  ['detail', {
    title: 'Подробности перевода', path: '../playgrounds/detail-variants/?embedded=1',
    variant: { id: 'detailVariant', control: 'detail-variant-control', type: 'detail-variant', ready: 'detail-variants-ready' },
  }],
]);

const page = document.querySelector('#page');
const query = new URLSearchParams(location.search);
const view = views.get(query.get('view')) ?? views.get('playground');
page.title = view.title;
const source = new URL(view.path, location.href);

if (query.get('view') === 'detail') {
  const variant = document.getElementById('detailVariant');
  for (const [id, info] of Object.entries(detailVariants)) variant.add(new Option(info.title, id));
  const method = document.getElementById('detailMethod');
  for (const route of archiveRoutes) method.add(new Option(route.method, route.id));
  method.value = archiveRoutes.some(route => route.id === query.get('method')) ? query.get('method') : 'korona';
  document.getElementById('detail-method-control').hidden = false;
  source.searchParams.set('method', method.value);
  if (Object.hasOwn(detailVariants, query.get('detailVariant'))) source.searchParams.set('variant', query.get('detailVariant'));
  for (const field of ['bank', 'sender', 'budget']) {
    if (query.has(field)) source.searchParams.set(field, query.get(field));
  }
  method.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('method', method.value);
    history.replaceState(null, '', url);
    page.contentWindow.postMessage({ type: 'detail-method', method: method.value }, location.origin);
  });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== page.contentWindow) return;
    if (event.data?.type === 'detail-variants-ready') {
      page.contentWindow.postMessage({ type: 'detail-method', method: method.value }, location.origin);
    }
    if (event.data?.type !== 'detail-choice') return;
    const choice = event.data.choice;
    if (!choice || !archiveRoutes.some(route => route.id === choice.method)) return;
    method.value = choice.method;
    const url = new URL(location.href);
    for (const key of ['sender', 'bank', 'budget', 'method']) url.searchParams.set(key, choice[key]);
    history.replaceState(null, '', url);
  });
}

if (view.variant) {
  const { id, control, type, ready } = view.variant;
  const select = document.getElementById(id);
  const requestedVariant = query.get(id);
  if (Array.from(select.options).some(option => option.value === requestedVariant)) select.value = requestedVariant;
  document.getElementById(control).hidden = false;

  function applyVariant() {
    page.contentWindow.postMessage({ type, variant: select.value }, location.origin);
  }

  select.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set(id, select.value);
    history.replaceState(null, '', url);
    applyVariant();
  });

  window.addEventListener('message', event => {
    if (event.origin === location.origin && event.source === page.contentWindow && event.data?.type === ready) {
      applyVariant();
    }
  });
}

page.src = source.href;
mountDevicePreview(page);
