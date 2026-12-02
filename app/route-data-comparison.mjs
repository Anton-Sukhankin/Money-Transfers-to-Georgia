import { parseRubBudget } from './model.mjs';
import { createRoute, evaluateRoute, unknownValue } from './route-model.mjs';
import { readDemoRoute, readVerifiedRoute } from './route-data-sources.mjs';
import { routeDataModes } from './preview-data.mjs';
import { referenceComparison, referenceTargetComparison } from './reference-comparison.mjs';
import { koronaCashOption } from './korona-cash.mjs';

function verifiedUsdtResult(parameters, comparison) {
  const source = { kind: 'research', reference: 'sources/usdt-alfa-tbc-2026-11-30.md#p2p-source-audit' };
  const route = createRoute({ methodId: 'usdt', channel: 'p2p-to-cash',
    senderId: parameters.sender, providerId: 'gaus', delivery: 'cash' });
  const evidence = { source, scope: { routeId: route.id, budget: comparison.budget } };
  const missing = unknownValue('Нет подключённого источника актуальных P2P-объявлений.', evidence);
  return {
    id: 'usdt', methodId: 'usdt', name: 'USDT через P2P и обменник',
    dataMode: 'verified', amount: null, amountUnknown: true,
    evaluation: evaluateRoute(route, comparison, {
      totalDebit: missing, duration: unknownValue('Срок всего маршрута не подтверждён.', evidence),
      steps: [{ id: 'purchase', operation: 'purchase', amountOut: missing },
        { id: 'exchange', operation: 'exchange', operatorId: 'gaus',
          amountOut: unknownValue('Для выдачи нужен объём после вывода и котировка на него.', evidence) }],
    }),
  };
}

const money = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const budgetFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const formatAmount = amount => money.format(amount.minor / 100);
const formatValue = value => value?.value ? formatAmount(value.value) + ' ' + value.value.currency : 'Неизвестна';

function presentRoute(evaluation, view, dataMode) {
  const { route, received, duration } = evaluation;
  const withdrawal = evaluation.steps.find(step => step.operation === 'withdrawal');
  const amountEstimated = received.status === 'estimated';
  const receiptLabel = withdrawal ? 'На руки после снятия' : 'На счёт';
  const resultLabel = amountEstimated ? receiptLabel + ' · ориентир' : receiptLabel;
  const quote = evaluation.steps.find(step => step.operation === 'quote');
  const costRows = [
    ...(dataMode === 'verified' ? [['Набор данных', routeDataModes.verified.description]] : []),
    ...(quote?.amountOut ? [
      ['Расчёт оператора на 30.11.2026', formatValue(quote.amountOut)],
      ['К оплате по расчёту оператора', formatValue(quote.amountIn)],
    ] : []),
    ...view.detail.costRows,
    ...(withdrawal ? [
      ['На счёт', formatValue(evaluation.accountCredit)],
      ['Комиссия за снятие', formatValue(withdrawal.fee)],
    ] : []),
  ];
  return {
    ...view, id: route.id, methodId: route.methodId,
    name: withdrawal ? 'Зачисление и снятие наличных' : 'Зачисление на счёт',
    dataMode, evaluation,
    amount: received.value ? formatAmount(received.value) : null,
    amountUnknown: received.status === 'unknown', amountEstimated,
    time: duration?.value ?? undefined,
    detail: {
      ...view.detail,
      quoteLabel: resultLabel,
      resultLabel,
      costRows,
      resultNotice: amountEstimated ? 'Сумма на руки рассчитана по ориентировочной комиссии за снятие.' : received.reason,
      receipt: withdrawal ? [...view.detail.receipt, [
        'Снятие наличных',
        withdrawal.fee.value ? 'При расчёте учтена комиссия из выбранного набора данных.'
          : 'Уточните комиссию, прежде чем рассчитывать сумму на руки.',
      ]] : view.detail.receipt,
    },
  };
}

export function routeDataComparison(parameters, { mode = 'partial', view = 'withdrawal', withdrawalFee } = {}) {
  if (!Object.hasOwn(routeDataModes, mode)) throw new Error('Неизвестный набор данных');
  if (parameters.currency === 'GEL' && view === 'methods') {
    if (mode === 'verified') return { parameters, dataMode: mode, state: 'unsupported', results: [],
      description: 'В проверенном наборе нет данных для расчёта бюджета от суммы получения. Выберите учебные данные или укажите сумму отправки в рублях.' };
    return { ...referenceTargetComparison(parameters, { incomplete: mode === 'partial' }), dataMode: mode };
  }
  const budgetMinor = parseRubBudget(parameters);
  if (budgetMinor === null) {
    return { parameters: { ...parameters }, state: 'unsupported', dataMode: mode, results: [] };
  }
  if (view === 'methods' && mode !== 'verified') {
    const snapshot = referenceComparison(parameters, { incomplete: mode === 'partial' });
    if (!snapshot.koronaForms) return { ...snapshot, dataMode: mode };
    const results = snapshot.results.map(item => ({ ...item, dataMode: mode }));
    return { ...snapshot, dataMode: mode, results, koronaForms: {
      account: results.find(item => item.id === 'korona'), cash: { ...snapshot.koronaForms.cash, dataMode: mode },
    } };
  }
  const conditions = [...(parameters.conditions ?? [])];
  const comparison = {
    budget: { minor: budgetMinor, currency: 'RUB' },
    conditions, dataMode: mode,
    calculatedAt: new Date().toISOString(),
  };
  const verified = mode === 'verified';
  const data = verified ? readVerifiedRoute(parameters)
    : readDemoRoute({ ...parameters, conditions }, mode, withdrawalFee);
  const snapshot = {
    parameters: { ...parameters, conditions, budget: budgetFormat.format(budgetMinor / 100) },
    results: [],
    dataMode: mode,
    state: conditions.length || verified ? 'unsupported' : 'empty',
    description: verified ? 'Для выбранных параметров в проверенном срезе нет сведений.' : undefined,
  };
  if (!data) return snapshot;

  const account = evaluateRoute(data.route, comparison, data);
  if (view === 'methods') {
    const accountItem = { ...presentRoute(account, data.view, mode), id: 'korona', name: 'Золотая Корона' };
    const quote = data.steps.find(step => step.operation === 'quote' && step.amountOut);
    const cash = { ...koronaCashOption(accountItem, { quote }), dataMode: mode };
    return { ...snapshot, state: 'ready', description: undefined,
      results: [accountItem, verifiedUsdtResult(parameters, comparison)], koronaForms: { account: accountItem, cash } };
  }
  const cashRoute = createRoute({ ...data.route, delivery: 'cash-after-withdrawal' });
  const withdrawal = { operation: 'withdrawal', amountIn: account.accountCredit, fee: data.fee };
  const cash = evaluateRoute(cashRoute, comparison, {
    steps: [...data.steps, withdrawal],
    totalDebit: data.totalDebit,
    duration: unknownValue('Срок до выдачи наличных неизвестен.'),
  });
  return {
    ...snapshot, state: 'ready', description: undefined,
    results: [account, cash].map(evaluation => presentRoute(evaluation, data.view, mode)),
  };
}
