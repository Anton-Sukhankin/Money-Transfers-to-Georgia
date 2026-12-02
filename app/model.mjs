import { banks } from '../shared/banks.mjs';
import { createRoute, evaluateRoute, moneyValue } from './route-model.mjs';
export { banks };

export const options = [
  { id: 'night', label: 'Ночь или выходной' }, { id: 'subscription', label: 'Подписка' },
].map(option => ({ ...option, note: 'нет котировок' }));

export const initial = { budget: '150 000', bank: 'bog', conditions: [] };

export function parseBudget(text) {
  const normalized = String(text ?? '').trim().replace(/[\u00a0\u202f]/g, ' ');
  const match = /^(\d{1,3}(?: \d{3})+|\d+)(?:[,.](\d{1,2}))?$/.exec(normalized);
  if (!match) return null;
  const whole = Number(match[1].replace(/ /g, ''));
  if (whole > 99999999) return null;
  const cents = whole * 100 + Number((match[2] || '').padEnd(2, '0'));
  return cents > 0 ? cents : null;
}

export function parseRubBudget({ budget, currency = 'RUB' }) {
  return currency === 'RUB' ? parseBudget(budget) : null;
}

export function validate({ budget, currency = 'RUB' }) {
  if (currency === 'GEL' && !String(budget ?? '').trim()) return 'Введите сумму к получению в лари.';
  if (!String(budget ?? '').trim()) return 'Введите общий бюджет в рублях.';
  return parseBudget(budget) === null ? 'Введите сумму от 0,01 до 99 999 999,99 ' + currency + ', до двух знаков после запятой.' : '';
}

// Invert a demo conversion at full precision, rounding the budget up to a kopeck.
export function rublesForReceipt(target, sampleReceipt, sampleBudget) {
  const amount = BigInt(target) * BigInt(sampleBudget);
  const divisor = BigInt(sampleReceipt);
  const budget = (amount + divisor - 1n) / divisor;
  return budget <= 9999999999n ? Number(budget) : null;
}

const digits = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const money = cents => digits.format(cents / 100);

const direct = {
  condition: 'Нужен собственный счёт в банке получения.',
  context: 'В этом примере зачисление идёт напрямую на собственный счёт. Перед выбором сверьте банк и валюту счёта.',
  steps: [{ id: 'bank', text: 'Сверить название банка получения.' }, { id: 'account', text: 'Проверить валюту и владельца счёта.' }],
  template: 'Перевод на собственный счёт [получатель].',
};
const transit = {
  condition: 'Предусмотрен промежуточный банк.',
  context: 'Для получения в Credo предусмотрен транзит через Bank of Georgia.',
  steps: [{ id: 'bank', text: 'Различить конечный и промежуточный банки в заявке.' }, { id: 'account', text: 'Сверить данные конечного получателя.' }],
  template: 'Транзит [промежуточный банк] для [конечный получатель].',
};
const service = {
  condition: 'Банк получения должен совпадать с заявкой.',
  context: 'В заявке сервиса укажите выбранный банк получения.',
  steps: [{ id: 'bank', text: 'Сверить банк получения в заявке сервиса.' }],
};

const methods = [
  { id: 'a', method: 'Банковский перевод', fee: 300000, rate: 300, displayRate: '0,030000',
    duration: '1–3 рабочих дня', branches: { bog: direct, tbc: direct, credo: transit } },
  { id: 'b', method: 'Через сервис переводов', fee: 150000, rate: 295, displayRate: '0,029500',
    duration: 'До одного рабочего дня', branches: { bog: service, tbc: service } },
];

const demonstrationSource = { kind: 'demo', reference: 'prototype/demo-cases.md' };

// Amounts are integer minor units. Both currencies have 100 minor units.
// A rate of 300 / 10000 gives 0.030000 GEL/RUB. Round half up once.
export function compare(params) {
  const budget = parseRubBudget(params);
  const bank = banks.find(item => item.id === params.bank);
  if (budget === null || !bank || !Array.isArray(params.conditions) ||
      params.conditions.some(id => !options.some(option => option.id === id))) throw new Error('Некорректные параметры сравнения');
  const comparison = {
    budget: { minor: budget, currency: 'RUB' },
    conditions: [...params.conditions],
    calculatedAt: new Date().toISOString(),
  };
  const results = [];
  for (const method of methods) {
    const branch = method.branches[bank.id];
    if (!branch || params.conditions.length || budget <= method.fee) continue;
    const exchanged = budget - method.fee;
    const amount = Math.floor((exchanged * method.rate + 5000) / 10000);
    if (!amount) continue;
    const route = createRoute({
      methodId: method.id, channel: method.id === 'a' && bank.id === 'credo' ? 'transit' : 'demo',
      senderId: params.sender, recipientId: bank.id, delivery: 'account',
    });
    const evidence = { source: demonstrationSource, scope: { routeId: route.id } };
    const totalDebit = moneyValue(budget, 'RUB', evidence);
    const fee = moneyValue(method.fee, 'RUB', evidence);
    const exchangeAmount = moneyValue(exchanged, 'RUB', { derivedFrom: [totalDebit, fee], ...evidence });
    const rate = { value: method.rate, baseUnits: 10000, baseCurrency: 'RUB', quoteCurrency: 'GEL', evidence };
    const credit = moneyValue(amount, 'GEL', { derivedFrom: [exchangeAmount, rate], ...evidence });
    const steps = [
      { id: 'debit', operation: 'debit', amountIn: totalDebit, amountOut: exchangeAmount, fee, operatorId: route.senderId },
      ...(route.channel === 'transit' ? [{ id: 'transit', operation: 'transfer', amountIn: exchangeAmount,
        amountOut: exchangeAmount, operatorId: 'bog' }] : []),
      { id: 'exchange', operation: 'exchange', amountIn: exchangeAmount, amountOut: credit, rate },
      { id: 'credit', operation: 'credit', amountIn: credit, amountOut: credit, operatorId: bank.id },
    ];
    const evaluation = evaluateRoute(route, comparison, {
      steps, totalDebit, duration: { value: method.duration, status: 'confirmed', evidence },
    });
    results.push({
      ...branch, id: method.id, method: method.method, duration: method.duration, amount,
      evaluation,
      received: money(evaluation.received.value.minor), rows: [
        { label: 'Общий бюджет', value: money(evaluation.totalDebit.value.minor) + ' RUB' },
        { label: 'Комиссия внутри бюджета', value: money(steps[0].fee.value.minor) + ' RUB' },
        { label: 'Сумма для обмена', value: money(steps[1].amountIn.value.minor) + ' RUB' },
        { label: 'Курс обмена', value: method.displayRate + ' GEL/RUB' },
        { label: 'К получению', value: money(evaluation.received.value.minor) + ' GEL' },
      ],
    });
  }
  results.sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));
  const emptyKind = params.conditions.length ? 'conditions' : methods.some(method => method.branches[bank.id]) ? 'budget' : 'bank';
  const emptyReason = {
    budget: 'При этом бюджете после комиссии не остаётся денег для обмена.',
    conditions: 'Для выбранных дополнительных условий нет котировок.',
    bank: 'Для выбранного банка нет вариантов перевода.',
  }[emptyKind];
  return { params: { ...params, conditions: [...params.conditions] }, displayBudget: compact.format(budget / 100),
    bank: bank.label, labels: options.filter(option => params.conditions.includes(option.id)).map(option => option.label),
    results, emptyReason, emptyKind: results.length ? undefined : emptyKind };
}
