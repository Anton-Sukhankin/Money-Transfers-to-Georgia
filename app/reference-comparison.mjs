import { recipients, senders } from './playgrounds/results-variants/banks.mjs';
import { koronaAccountInstructions, paperExampleItems } from '../ui/paper/data.mjs';
import { parseBudget, parseRubBudget, rublesForReceipt } from './model.mjs';
import { createRoute, evaluateRoute, moneyValue, unknownValue } from './route-model.mjs';
import { koronaCashOption } from './korona-cash.mjs';
import { getUsdtCashPreview, getUsdtTargetQuote } from './usdt-offers.mjs';

const displayBudget = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const money = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const referenceBudget = parseBudget('150 000');
const referenceTotal = 473130;
const cashExample = 450000;
const exampleMinorUnits = new Map(paperExampleItems.map(item => [item.id, parseBudget(item.amount)]));
const referenceSource = { kind: 'demo', reference: 'docs/calculation.md#reference-case' };

export function referenceComparison(parameters, { incomplete = false } = {}) {
  const budget = parseRubBudget(parameters);
  const sender = senders.find(bank => bank.id === parameters.sender);
  const recipient = recipients.find(bank => bank.id === parameters.bank);
  if (budget === null || !sender || !recipient) {
    return { parameters: { ...parameters }, state: 'unsupported', results: [] };
  }
  const formattedBudget = displayBudget.format(budget / 100);
  const comparison = {
    budget: { minor: budget, currency: 'RUB' },
    conditions: [...(parameters.conditions ?? [])],
    calculatedAt: new Date().toISOString(),
  };
  // Scale the Paper examples for an interactive visual demonstration.
  // This scenario supplies no bank-specific tariff or quote.
  const scale = value => Math.round(value * budget / referenceBudget);
  const total = scale(referenceTotal);
  const withSelectedBanks = value => value?.replaceAll(/TBC(?: Bank)?|Альфа-Банке/gu, name => {
    if (name === 'Альфа-Банке') return sender.id === 'alfa' ? name : 'банке «' + sender.label + '»';
    return recipient.id === 'tbc' ? name : recipient.label;
  });
  const results = paperExampleItems.map(item => {
    const usdtPreview = item.id === 'usdt' ? getUsdtCashPreview(parameters, incomplete ? 'partial' : 'complete') : null;
    const creditUnknown = usdtPreview ? usdtPreview.amountMinor == null : incomplete && item.id === 'korona';
    const missingCredit = usdtPreview?.reason ?? 'Зачисление на счёт не подтверждено.';
    const delivery = item.id === 'usdt' ? 'cash' : 'account';
    const route = createRoute({
      methodId: item.id, channel: 'archive-demo', senderId: sender.id,
      recipientId: delivery === 'account' ? recipient.id : null,
      providerId: item.id === 'korona' ? 'korona' : null, delivery,
    });
    const evidence = { source: referenceSource, scope: { routeId: route.id, budget: comparison.budget } };
    const evaluation = evaluateRoute(route, comparison, {
      steps: [{
        id: 'example', operation: 'quote',
        amountOut: creditUnknown ? unknownValue(missingCredit, evidence)
          : moneyValue(usdtPreview?.amountMinor ?? scale(exampleMinorUnits.get(item.id)), 'GEL', evidence, 'estimated'),
      }],
      totalDebit: unknownValue('В учебном примере полное списание банка не проверялось.', evidence),
      referenceAmount: moneyValue(total, 'GEL', evidence, 'estimated'),
      duration: creditUnknown ? unknownValue('Срок зачисления не подтверждён.', evidence)
        : { value: item.time, status: 'estimated', evidence },
    });
    const received = evaluation.received.value?.minor;
    const { detail } = item;
    return {
      ...item,
      evaluation,
      amount: creditUnknown ? null : money.format(received / 100),
      amountUnknown: creditUnknown,
      lossAmount: creditUnknown ? undefined : money.format((total - received) / 100),
      lossPercent: creditUnknown ? undefined : item.lossPercent,
      time: creditUnknown ? undefined : item.time,
      listTime: creditUnknown ? undefined : item.listTime,
      detail: {
        ...detail,
        subtitle: withSelectedBanks(detail.subtitle),
        costRows: [
          ['Справочный курс НБГ', '0,031542 GEL за 1 RUB'],
          ['По справочному курсу', money.format(total / 100) + ' GEL'],
        ],
        resultNotice: creditUnknown ? missingCredit : undefined,
        costNote: creditUnknown ? missingCredit
          : 'Расчёт для суммы ' + formattedBudget + ' RUB. Разница со справочной суммой уже учтена в результате.',
        receipt: detail.receipt.map(([title, copy, kind]) => [withSelectedBanks(title), withSelectedBanks(copy), kind]),
        steps: detail.steps.map(withSelectedBanks),
        notice: withSelectedBanks(detail.notice),
        ...(item.id === 'korona' && koronaAccountInstructions(recipient)),
        otherBanks: detail.otherBanks && recipients.filter(bank => bank.id !== recipient.id).map(bank => bank.label).join(', '),
        actionDescriptions: {
          ...detail.actionDescriptions,
          receipt: withSelectedBanks(detail.actionDescriptions.receipt),
        },
        providerPreview: item.id === 'usdt'
          ? 'Уточните у обменника валюту, сумму и место выдачи.'
          : 'Уточните у платёжного агента реквизиты, сумму и способ зачисления.',
      },
    };
  });
  const account = results.find(item => item.id === 'korona');
  const cash = koronaCashOption(account, { amountMinor: scale(cashExample), source: referenceSource });
  return { parameters: { ...parameters, budget: formattedBudget }, results, state: 'ready', exampleOrder: true,
    koronaForms: { account, cash } };
}

export function referenceTargetComparison(parameters, { incomplete = false } = {}) {
  const target = parseBudget(parameters.budget);
  const snapshot = { parameters: { ...parameters }, results: [], state: 'unsupported' };
  if (target === null) return snapshot;
  snapshot.parameters.budget = displayBudget.format(target / 100);
  if (parameters.conditions?.length) {
    return { ...snapshot, description: 'Для обратного расчёта с выбранными условиями нет учебных данных.' };
  }

  function price(id, budget, form) {
    if (budget === null) return null;
    const priced = referenceComparison({
      ...parameters, currency: 'RUB', budget: displayBudget.format(budget / 100),
    }, { incomplete });
    const item = form ? priced.koronaForms?.[form] : priced.results.find(result => result.id === id);
    if (!item?.amount || parseBudget(item.amount) < target) return null;
    const requiredRub = money.format(budget / 100);
    return { ...item, requiredRub, requiredRubMinor: budget, detail: {
      ...item.detail,
      costRows: [
        ['Цель получения', money.format(target / 100) + ' GEL'],
        ['Нужно отправить · ориентир', requiredRub + ' RUB'],
        ...item.detail.costRows.filter(([label]) => label !== 'Бюджет перевода'),
      ],
      costNote: 'Оценка по учебным данным. Фактическая сумма зависит от условий на момент перевода.',
    } };
  }

  const account = price('korona', rublesForReceipt(target, exampleMinorUnits.get('korona'), referenceBudget), 'account');
  const cash = price('korona', rublesForReceipt(target, cashExample, referenceBudget), 'cash');
  const offer = getUsdtTargetQuote(parameters, target, incomplete ? 'partial' : 'complete');
  const results = [...exampleMinorUnits].map(([id, amount]) => {
    if (id === 'korona') return account ?? cash;
    return price(id, id === 'usdt' ? offer?.budgetMinor ?? null : rublesForReceipt(target, amount, referenceBudget));
  }).filter(Boolean);
  if (!results.length) return { ...snapshot, description: 'Для этой суммы в лари нет учебной оценки. Попробуйте изменить сумму.' };
  return { ...snapshot, results, state: 'ready',
    koronaForms: account && cash ? { account, cash } : undefined, usdtTargetOffer: offer };
}
