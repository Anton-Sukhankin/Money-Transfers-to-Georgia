import { openCurrencyPicker } from '../../../ui/currency-picker.js';
import { mountBudgetVariants } from './budget-variants.mjs';
import { comparisonParametersDescription } from '../../../shared/comparison-copy.mjs';
import { banks, compare, parseBudget, validate } from '../../model.mjs';
import { parameterQuery, readParameters } from '../../comparison-location.mjs';
import { archiveDetails, archiveRoutes, bankMarks, comparisonForExample } from './tbc-example.mjs';

const byId = id => document.getElementById(id);
const editor = byId('editor');
const editorDescription = byId('editor-description');
editorDescription.textContent = comparisonParametersDescription;
const form = byId('parameters');
const query = new URLSearchParams(location.search);
const currencyPreview = query.get('editor') === 'currency';
const fullEditor = currencyPreview || query.get('editor') === 'full';
const usesFullscreenLoader = !fullEditor || query.get('theme') === 'base';
const entryPreview = currencyPreview && query.get('screen') === 'entry';
const settingsPage = currencyPreview && !entryPreview && query.get('screen') !== 'results';
if (fullEditor) {
  document.body.classList.add('full-editor-preview');
  editor.querySelectorAll('.field').forEach(field => field.remove());
  editor.querySelector('.dialog-actions').before(byId('full-editor-fields').content.cloneNode(true));
  if (query.get('theme') === 'base') {
    byId('currency-feedback').replaceWith(byId('gel-state-template').content.cloneNode(true));
  }
  editor.querySelector('.primary').textContent = entryPreview ? 'Сравнить варианты' : 'Применить';
  editor.querySelector('.dialog-actions .secondary').remove();
}
const detail = byId('detail');
const bank = byId('bank');
const budget = byId('budget');
const scenario = byId('scenario');
const sample = byId('sample');
const rowOptions = [...document.querySelectorAll('input[name="cards"]')];
const routeTemplate = byId('route-template');
const resultList = byId('result-list');
if (fullEditor && query.get('theme') !== 'base') {
  resultList.before(byId('loss-reference'));
}
const loader = byId('comparison-loader');
const playground = document.querySelector('.playground');
const resultCount = new Intl.PluralRules('ru');
const resultForms = { one: 'способ', few: 'способа', many: 'способов', other: 'способов' };

const requested = readParameters(query);
let applied = compare(requested ?? { budget: '150 000', bank: 'tbc', conditions: [] });
let longNames = false;
const longMethodNames = {
  a: 'Банковский перевод с зачислением на счёт в выбранном банке получения',
  b: 'Перевод через сервис с зачислением в банк, указанный в заявке получателя',
};

let currency = 'RUB';
let rubleDraft = '';
function renderPresets() {
  const presets = form.querySelector('.draft-presets');
  presets.replaceChildren();
  const rubles = currency === 'RUB';
  for (const amount of rubles ? [30000, 100000, 150000, 350000] : [500, 1000, 3000, 5000]) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.disabled = !rubles;
    chip.dataset.amount = String(amount);
    const formatted = amount.toLocaleString('ru-RU');
    chip.textContent = formatted + (rubles ? ' ₽' : ' ₾');
    chip.addEventListener('click', () => {
      budget.value = formatted;
      budget.dispatchEvent(new Event('input'));
    });
    presets.append(chip);
  }
}
function selectCurrency(next) {
  currency = next;
  form.querySelector('label[for="budget"]').textContent = next === 'RUB' ? 'Сумма перевода' : 'Сумма к получению';
  const unavailable = next === 'GEL';
  const trigger = form.querySelector('.currency-trigger');
  trigger.textContent = next;
  trigger.dataset.currency = next;
  trigger.setAttribute('aria-label', 'Выбрать валюту суммы, сейчас ' + next);
  budget.disabled = unavailable;
  budget.value = unavailable ? '' : rubleDraft;
  budget.placeholder = unavailable ? '—' : '0';
  form.querySelector('.primary').disabled = unavailable;
  renderPresets();
  syncPresets();
  showBudgetError('');
  byId('currency-feedback').hidden = !unavailable;
  if (query.get('theme') === 'base') {
    form.querySelector('.draft-banks').hidden = unavailable;
    form.querySelector('.draft-conditions').hidden = unavailable;
    form.querySelector('.dialog-actions').hidden = unavailable;
  }
}

if (fullEditor) {
  if (currencyPreview) document.body.classList.add('currency-preview');
  const trigger = form.querySelector('.currency-trigger');
  function chooseCurrency(event) {
    openCurrencyPicker(event.currentTarget, currency, next => {
      if (currency === 'RUB') rubleDraft = budget.value;
      selectCurrency(next);
    }, query.get('theme') === 'base' ? trigger : undefined);
  }
  trigger.addEventListener('click', chooseCurrency);
  byId('choose-currency')?.addEventListener('click', chooseCurrency);
  mountBudgetVariants(form, query.get('currency-variant'));
  renderPresets();
  budget.addEventListener('input', syncPresets);
  for (const id of ['tbc', 'bog', 'credo', 'liberty', 'basis']) {
    const row = document.createElement('label');
    const mark = new Image(24, 24);
    mark.src = bankMarks[id];
    mark.alt = '';
    const circle = document.createElement('span');
    circle.className = 'bank-mark';
    circle.append(mark);
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'recipient';
    radio.value = id;
    row.append(circle, banks.find(item => item.id === id).label, radio);
    editor.querySelector('.draft-banks').append(row);
  }
} else {
  for (const item of banks) bank.add(new Option(item.label, item.id));
}

function syncPresets() {
  const cents = parseBudget(budget.value);
  for (const chip of form.querySelectorAll('[data-amount]')) {
    chip.setAttribute('aria-pressed', String(cents === Number(chip.dataset.amount) * 100));
  }
}

function loadSample(value) {
  longNames = value === 'long';
  applied = compare({ budget: longNames ? '99 999 999,99' : '150 000', bank: 'tbc', conditions: [] });
  sample.value = value;
  scenario.value = 'auto';
}

function updateLabUrl() {
  const url = new URL(location.href);
  url.searchParams.set('cards', document.body.dataset.cards);
  url.searchParams.set('sample', longNames ? 'long' : 'normal');
  history.replaceState(null, '', url);
}

const layout = rowOptions.find(option => option.value === query.get('cards'));
if (layout) {
  layout.checked = true;
  document.body.dataset.cards = layout.value;
  byId('row-lab').hidden = false;
  const link = byId('experiment-link');
  link.href = location.pathname;
  link.textContent = 'Вернуться к исходной выдаче';
  loadSample(query.get('sample') === 'normal' ? 'normal' : 'long');
  for (const option of rowOptions) {
    option.addEventListener('change', () => {
      document.body.dataset.cards = option.value;
      updateLabUrl();
    });
  }
  sample.addEventListener('change', () => {
    loadSample(sample.value);
    updateLabUrl();
    render({ announce: true });
  });
}

function displayedSnapshot() {
  if (scenario.value === 'empty') return compare({ ...applied.params, budget: '1 500' });
  return layout ? applied : comparisonForExample(applied.params, query.get('example'));
}

function showLoader() {
  playground.hidden = true;
  loader.hidden = false;
  window.scrollTo(0, 0);
  loader.querySelector('[role="status"]').focus({ preventScroll: true });
}

function closeLoader() {
  loader.hidden = true;
  playground.hidden = false;
}

function duringComparison(finish) {
  if (!usesFullscreenLoader) { finish(); return; }
  showLoader();
  requestAnimationFrame(() => requestAnimationFrame(finish));
}

function addResult(result) {
  const card = routeTemplate.content.cloneNode(true);
  const name = longNames ? (longMethodNames[result.id] ?? result.method) : result.method;
  card.querySelector('.route-name').textContent = name;
  card.querySelector('.route-value').textContent = result.received;
  card.querySelector('.route-icon').dataset.mark = result.id === 'a' ? 'interbank' : result.id;

  const duration = card.querySelector('.route-duration');
  const time = result.duration || archiveDetails[result.id]?.duration;
  duration.textContent = time ?? '';
  duration.hidden = !time;

  if (result.lossPercent != null) {
    card.querySelector('.result-card').classList.add('with-loss');
    card.querySelector('.loss-value').textContent = '−' + result.lossPercent + ' %';
    card.querySelector('.route-loss').hidden = false;
  }

  const more = card.querySelector('.route-open');
  more.setAttribute('aria-label', 'Открыть подробности · ' + name);
  more.id = 'route-' + result.id;
  if (layout) {
    more.addEventListener('click', () => openDetails(result, name));
  } else {
    more.addEventListener('click', () => {
      const params = parameterQuery(applied.params);
      params.set('from', 'results');
      params.set('route', result.id);
      if (query.get('example') === 'tbc') params.set('example', 'tbc');
      history.replaceState({ ...history.state, returnRoute: more.id, resultScroll: window.scrollY }, '');
      location.assign('../?' + params);
    });
  }
  resultList.append(card);
}

function render({ announce = false } = {}) {
  const snapshot = displayedSnapshot();
  const view = scenario.value === 'auto' ? (snapshot.results.length ? 'results' : 'empty') : scenario.value;
  document.querySelector('.applied').hidden = view === 'empty' || view === 'error';
  const entryQuery = parameterQuery(snapshot.params);
  entryQuery.set('from', 'playground');
  if (query.get('example') === 'tbc') entryQuery.set('example', 'tbc');
  byId('back-to-entry').href = '../../?' + entryQuery;
  if (currencyPreview) {
    entryQuery.set('editor', 'currency');
    entryQuery.set('screen', 'entry');
    byId('back-to-entry').href = '?' + entryQuery;
  }
  byId('applied-budget').textContent = snapshot.displayBudget + '\u00a0₽';
  byId('applied-bank').textContent = snapshot.bank;
  byId('applied-conditions').textContent = snapshot.labels.join(' · ');
  byId('applied-conditions').hidden = !snapshot.labels.length;
  byId('applied-mark').src = bankMarks[snapshot.params.bank];
  byId('results').hidden = view !== 'results';
  byId('state').hidden = view === 'results';
  byId('results-description').hidden = view !== 'results' || snapshot.results.length < 2;
  byId('loss-reference').hidden = view !== 'results' || !snapshot.results.some(result => result.lossPercent != null);

  let message;
  if (view === 'results') {
    const count = snapshot.results.length;
    message = count + ' ' + resultForms[resultCount.select(count)];
    byId('results-count').textContent = message;
    resultList.replaceChildren();
    snapshot.results.forEach(addResult);
  } else {
    const content = {
      loading: ['Сравниваем варианты…', '', ''],
      empty: snapshot.params.conditions.length
        ? ['Для этих условий пока нет расчёта', 'Отключите дополнительные условия, чтобы сравнить способы для выбранного банка и суммы.', 'unsupported-conditions']
        : ['Нет подходящих способов', snapshot.results.length ? 'Попробуйте изменить сумму или выбрать другой банк.' : snapshot.emptyReason, 'no-matches'],
      error: ['Не удалось завершить расчёт', 'Попробуйте ещё раз. Банк, сумма и выбранные условия уже указаны.', 'calculation-error'],
    }[view];
    const [title, explanation, illustration] = content;
    byId('state').dataset.view = view;
    byId('state-title').textContent = title;
    byId('state-message').textContent = explanation;
    byId('state-message').hidden = !explanation;
    byId('state-indicator').hidden = Boolean(illustration);
    const art = byId('state-art');
    art.hidden = !illustration;
    if (illustration) art.src = new URL(`./state-art/${illustration}.png`, import.meta.url).href;
    byId('retry').hidden = view !== 'error';
    byId('state-edit').hidden = view === 'loading';
    message = title;
  }
  if (announce) byId('announcement').textContent = message;
}

function showBudgetError(message) {
  const error = byId('budget-error');
  error.classList.toggle('empty-budget-error', Boolean(message) && !budget.value.trim());
  error.textContent = message;
  error.hidden = !message;
  budget.setAttribute('aria-invalid', String(Boolean(message)));
  const description = [fullEditor ? '' : 'budget-help', message ? 'budget-error' : ''].filter(Boolean).join(' ');
  if (description) budget.setAttribute('aria-describedby', description);
  else budget.removeAttribute('aria-describedby');
}

function resetForm() {
  const current = displayedSnapshot().params;
  budget.value = current.budget;
  if (fullEditor) {
    rubleDraft = current.budget;
    selectCurrency('RUB');
    byId('parameters').elements.recipient.value = current.bank;
    syncPresets();
    for (const input of form.querySelectorAll('[name="condition"]')) {
      input.checked = current.conditions.includes(input.value);
    }
    form.querySelector('.draft-fields').scrollTop = 0;
  } else bank.value = current.bank;
  showBudgetError('');
}

function openEditor() {
  if (!layout) {
    const params = parameterQuery(displayedSnapshot().params);
    params.set('editor', 'currency');
    params.set('screen', 'edit');
    params.set('from', 'results');
    if (!fullEditor || query.get('theme') === 'base') params.set('theme', 'base');
    if (query.get('example') === 'tbc') params.set('example', 'tbc');
    location.assign('?' + params);
    return;
  }
  resetForm();
  editor.showModal();
}

function openDetails(result, name) {
  byId('open-agent-preparation').hidden = result.id !== 'agent';
  byId('detail-heading').textContent = name;
  byId('detail-context').textContent = 'Бюджет ' + applied.displayBudget + '\u00a0₽ · ' + applied.bank;
  byId('detail-amount').textContent = result.received + '\u00a0GEL';
  const rows = (result.rows ?? [
    { label: 'Бюджет в примере', value: applied.displayBudget + ' ₽' },
    { label: 'К получению в примере', value: result.received + ' GEL' },
    ...(result.duration ? [{ label: 'Срок в примере', value: result.duration }] : []),
  ]).map(({ label, value }) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    return row;
  });
  byId('detail-costs').replaceChildren(...rows);
  const context = result.timingNote ?? result.context ?? result.condition;
  byId('detail-condition').textContent = context ?? '';
  byId('detail-condition').closest('section').hidden = !context && !result.steps?.length;
  byId('detail-steps').replaceChildren(...(result.steps ?? []).map(({ text }) => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  const template = byId('detail-template');
  template.textContent = result.template ?? '';
  template.hidden = !result.template;
  detail.showModal();
  byId('detail-heading').focus();
}

for (const button of document.querySelectorAll('[data-edit]')) button.addEventListener('click', openEditor);
byId('open-agent-preparation').addEventListener('click', () => byId('agent-preparation').showModal());
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}

byId('parameters').addEventListener('submit', event => {
  event.preventDefault();
  if (currency === 'GEL') return;
  const selectedBank = fullEditor ? byId('parameters').elements.recipient.value : bank.value;
  const conditions = fullEditor ? new FormData(form).getAll('condition') : applied.params.conditions;
  const draft = { budget: budget.value, bank: selectedBank, conditions };
  const error = validate(draft);
  showBudgetError(error);
  if (error) {
    budget.focus();
    return;
  }
  if (entryPreview || settingsPage) {
    const params = parameterQuery(draft);
    params.set('editor', 'currency');
    params.set('screen', 'results');
    if (query.get('theme') === 'base') params.set('theme', 'base');
    if (query.get('example') === 'tbc') params.set('example', 'tbc');
    duringComparison(() => {
      if (settingsPage) location.replace('?' + params);
      else location.assign('?' + params);
    });
    return;
  }
  editor.close();
  duringComparison(() => applyComparison(draft, conditions));
});

function applyComparison(draft, conditions) {
  applied = compare(draft);
  if (!layout) {
    const url = new URL(location.href);
    url.searchParams.set('budget', draft.budget);
    url.searchParams.set('bank', draft.bank);
    url.searchParams.delete('condition');
    for (const id of conditions) url.searchParams.append('condition', id);
    if (currencyPreview) url.searchParams.set('screen', 'results');
    url.hash = '';
    history.replaceState(null, '', url);
  }
  if (layout) {
    if (!sample.querySelector('[value="custom"]')) {
      const custom = new Option('Свои параметры', 'custom');
      custom.disabled = true;
      sample.add(custom);
    }
    sample.value = 'custom';
  }
  scenario.value = 'auto';
  closeLoader();
  render({ announce: true });
  byId('title').focus();
}

budget.addEventListener('input', () => showBudgetError(''));
scenario.addEventListener('change', () => {
  if (scenario.value !== 'loading' || !usesFullscreenLoader) { render({ announce: true }); return; }
  showLoader();
  // The state selector previews the animation, then restores the results and controls.
  setTimeout(() => {
    scenario.value = 'auto';
    closeLoader();
    render({ announce: true });
    scenario.focus();
  }, 1500);
});
byId('retry').addEventListener('click', () => {
  duringComparison(() => {
    scenario.value = 'auto';
    closeLoader();
    render({ announce: true });
    byId('title').focus();
  });
});

render();
if (query.get('theme') === 'base') document.body.classList.add('base-preview');
if (entryPreview || settingsPage) {
  document.body.classList.add('entry-preview');
  byId('results-preview').hidden = true;
  document.querySelector('.playground footer').hidden = true;
  const editorHeading = form.querySelector('.editor-heading');
  editorHeading.remove();
  byId('entry-preview').append(form);
  byId('entry-preview').hidden = false;
  if (settingsPage) {
    document.body.classList.add('settings-page');
    const title = byId('entry-title');
    title.textContent = 'Параметры сравнения';
    const closeLink = document.createElement('a');
    closeLink.className = 'close';
    closeLink.setAttribute('aria-label', 'Закрыть');
    const closeButton = editorHeading.querySelector('.close');
    closeLink.append(closeButton.querySelector('svg'));
    editorHeading.prepend(closeLink);
    closeButton.remove();
    const params = parameterQuery(applied.params);
    params.set('screen', 'results');
    if (query.get('example') === 'tbc') params.set('example', 'tbc');
    if (query.get('from') === 'detail') {
      const previous = parameterQuery(applied.params);
      previous.set('route', query.get('route') ?? 'korona');
      if (query.get('example') === 'tbc') previous.set('example', 'tbc');
      closeLink.href = '../?' + previous;
    } else closeLink.href = '?' + params;
    const referrer = document.referrer && new URL(document.referrer);
    const originPath = query.get('from') === 'detail' ? new URL('../', location.href).pathname : location.pathname;
    if (referrer && referrer.origin === location.origin && referrer.pathname === originPath) {
      closeLink.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.back();
      });
    }
    title.replaceWith(editorHeading);
    editorHeading.querySelector('h2').replaceWith(title);
  }
  document.title = byId('entry-title').textContent + ' · HTML-полигон';
  resetForm();
  if (query.get('mode') === 'gel') selectCurrency('GEL');
  if (location.hash === '#conditions') byId('conditions').scrollIntoView({ block: 'center' });
}

window.addEventListener('pageshow', async event => {
  if (event.persisted && !loader.hidden) closeLoader();
  const y = history.state?.resultScroll;
  const returnId = history.state?.returnRoute ?? location.hash.slice(1);
  if (!returnId?.startsWith('route-')) return;
  await document.fonts.ready;
  const row = byId(returnId);
  if (!row) return;
  row.focus({ preventScroll: true });
  if (Number.isFinite(y)) window.scrollTo(0, y);
  else row.scrollIntoView({ block: 'nearest' });
});
