import { parameterQuery, readParameters } from '../comparison-location.mjs';
import { comparisonForExample, archiveDetails, bankMarks } from './results/tbc-example.mjs';

const query = new URLSearchParams(location.search);
const example = query.get('example') ?? (query.has('route') ? '' : 'tbc');
const params = readParameters(query) ?? { budget: '150 000', bank: 'tbc', conditions: [] };
const snapshot = comparisonForExample(params, example);
const route = snapshot.results.find(item => item.id === (query.get('route') ?? 'korona'));
const parameters = parameterQuery(params);
if (example === 'tbc') parameters.set('example', 'tbc');
parameters.set('screen', 'results');
parameters.set('editor', 'currency');
parameters.set('theme', 'base');
const resultsPage = new URL('./results/', location.href);
resultsPage.search = parameters;
const referringPage = document.referrer && new URL(document.referrer);
const methodMarks = {
  usdt: new URL('./method-marks/service.svg', import.meta.url),
  interbank: new URL('./method-marks/interbank.svg', import.meta.url),
  agent: new URL('./method-marks/agent.svg', import.meta.url),
  iban: new URL('./method-marks/iban.svg', import.meta.url),
  a: new URL('./method-marks/interbank.svg', import.meta.url),
  b: new URL('./method-marks/service.svg', import.meta.url),
};

function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function setValue(selector, value) {
  document.querySelector(selector).firstChild.textContent = value + ' ';
}

function showDetails(item) {
  const info = archiveDetails[item.id];
  const extra = info ?? {};
  document.title = item.method + ' · Подробности перевода';
  document.querySelector('#method-name').textContent = item.method;
  document.querySelector('.method-description').textContent = extra.description ?? item.condition;
  document.querySelector('.method-icon img').src = methodMarks[item.id];
  setValue('.amount', item.received);
  document.querySelector('.duration').textContent = 'Срок ' + (extra.duration ?? item.duration);
  document.querySelector('.cta-note').textContent = 'Сумма рассчитана для выбранного бюджета.';
  if (info) {
    setValue('.transfer-metrics dd', info.loss);
    setValue('.transfer-metrics div:last-child dd', info.rating);
    document.querySelector('.loss-percent').textContent = '−' + item.lossPercent + ' %';
    document.querySelector('.numbers div:nth-child(3) dd').textContent = item.received + ' GEL';
    setValue('.numbers .difference dd', info.loss + ' GEL');
    document.querySelector('.difference dd span').textContent = '· ' + item.lossPercent + '%';
    document.querySelector('#info-receipt .detail-body > p').textContent = 'Разница со справочным курсом уже отражена в сумме к получению.';
    const banks = document.createElement('section');
    banks.className = 'other-banks';
    banks.append(element('h3', 'Другие банки для этого способа'), element('p', info.otherBanks));
    document.querySelector('.information').append(banks);
  } else {
    document.querySelector('.transfer-metrics').remove();
    const values = item.rows.map(row => {
      const pair = document.createElement('div');
      pair.append(element('dt', row.label), element('dd', row.value));
      return pair;
    });
    document.querySelector('.numbers').replaceChildren(...values);
    document.querySelector('#info-receipt .detail-body > p').remove();
  }
  const receipt = document.querySelector('#info-wallet .instructions');
  receipt.replaceChildren();
  for (const [title, body] of (extra.receipt ?? [[snapshot.bank, item.context]])) {
    receipt.append(element('h3', title), element('p', body));
  }
  const list = document.querySelector('#info-checklist ul');
  list.replaceChildren(...(extra.preparation ?? item.steps.map(step => step.text)).map(line => element('li', line)));
  if (item.template) list.after(element('p', item.template));
  if (item.id === 'agent') {
    const note = element('aside', '');
    note.className = 'agent-notice';
    const icon = element('span', 'i');
    icon.setAttribute('aria-hidden', 'true');
    note.append(icon, element('p', 'Проверьте, есть ли у агента страховой депозит и офис, куда можно прийти лично.'));
    list.before(note);
  }
}

if (!route) {
  location.replace(resultsPage);
} else {
  const back = document.querySelector('.screen-back');
  resultsPage.hash = 'route-' + route.id;
  back.href = resultsPage;
  parameters.set('from', 'detail');
  parameters.set('screen', 'edit');
  parameters.set('route', route.id);
  document.querySelector('#edit').href = './results/?' + parameters;
  document.querySelector('.comparison-values strong').textContent = snapshot.bank;
  document.querySelector('.comparison-values > span').textContent = 'Бюджет ' + snapshot.displayBudget + ' ₽';
  document.querySelector('.bank-mark img').src = bankMarks[params.bank];
  if (route.id !== 'korona') showDetails(route);
  const exchangeFooter = document.querySelector('.exchange-footer');
  if (route.id === 'korona') {
    exchangeFooter.hidden = false;
  } else if (['usdt', 'agent'].includes(route.id)) {
    const action = exchangeFooter.querySelector('a');
    action.removeAttribute('href');
    action.setAttribute('role', 'link');
    action.setAttribute('aria-disabled', 'true');
    action.setAttribute('aria-describedby', 'exchange-unavailable');
    const note = document.querySelector('#exchange-unavailable');
    note.textContent = route.id === 'usdt' ? 'Ссылка на обменник пока недоступна.' : 'Ссылка на агента пока недоступна.';
    note.hidden = false;
    exchangeFooter.hidden = false;
  }
  document.querySelector('main').hidden = false;
}

for (const row of document.querySelectorAll('.info-row')) {
  const dialog = document.getElementById(row.getAttribute('aria-controls'));
  row.addEventListener('click', () => dialog.showModal());
  dialog.querySelector('.dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}
if (new URLSearchParams(location.search).get('from') === 'results' &&
    referringPage && referringPage.origin === resultsPage.origin && referringPage.pathname === resultsPage.pathname) {
  document.querySelector('.screen-back').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    history.back();
  });
}
