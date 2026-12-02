import { compare, parseRubBudget } from './model.mjs';
import { koronaAccountInstructions, modelDetailItem } from '../ui/paper/data.mjs';
import { createRoute, moneyValue, unknownValue } from './route-model.mjs';

const exampleSource = { kind: 'demo', reference: 'prototype/demo-cases.md' };
const koronaSource = { kind: 'research', reference: 'sources/korona-alfa-tbc-2026-11-30.md', observedOn: '2026-11-30' };

export function readDemoRoute(parameters, mode, withdrawalFee) {
  const model = compare(parameters);
  const transfer = model.results.find(item => item.id === 'a');
  if (!transfer) return null;
  const { evaluation } = transfer;
  const evidence = { source: exampleSource };
  return {
    route: evaluation.route,
    steps: evaluation.steps,
    totalDebit: evaluation.totalDebit,
    duration: evaluation.duration,
    fee: withdrawalFee ?? (mode === 'complete'
      ? moneyValue(500, 'GEL', evidence)
      : unknownValue('Нет тарифа на снятие в учебном наборе.', evidence)),
    view: modelDetailItem(transfer),
  };
}

export function readVerifiedRoute(parameters) {
  const budgetMinor = parseRubBudget(parameters);
  if (budgetMinor === null || parameters.sender !== 'alfa' || parameters.bank !== 'tbc' || parameters.conditions?.length) return null;

  const route = createRoute({
    methodId: 'korona', channel: 'card-to-account', senderId: 'alfa',
    recipientId: 'tbc', providerId: 'korona', delivery: 'account',
  });
  const evidence = { source: koronaSource, scope: { routeId: route.id } };
  const missingCredit = unknownValue('Не подтверждено, сколько поступит на счёт TBC.', evidence);
  const quote = budgetMinor === 15000000 ? moneyValue(463600, 'GEL', {
    source: koronaSource,
    scope: { startingCountry: 'RU', destinationCountry: 'GE', budgetMinor },
    validUntil: null,
  }, 'historical') : null;
  return {
    route,
    steps: [
      { id: 'quote', operation: 'quote', operatorId: 'korona', amountOut: quote,
        amountIn: quote ? moneyValue(14999500, 'RUB', quote.evidence, quote.status) : null,
        fee: quote ? moneyValue(0, 'RUB', quote.evidence, quote.status) : null },
      { id: 'credit', operation: 'credit', operatorId: 'tbc', amountOut: missingCredit },
    ],
    totalDebit: unknownValue('Полное списание с карты Альфа-Банка не подтверждено.', evidence),
    duration: unknownValue('Срок зачисления на счёт не подтверждён.', evidence),
    fee: unknownValue('Комиссия за последующее снятие не проверена для этого маршрута.'),
    view: {
      methodId: route.methodId,
      detail: {
        subtitle: 'Через «Золотую Корону»',
        costRows: [['Полное списание банком', 'Не подтверждено']],
        costNote: quote
          ? 'Публичный калькулятор «Золотой Короны», срез от 30.11.2026. Приём выбранной карты и срок действия котировки не подтверждены.'
          : 'Для этого бюджета применимый расчёт оператора не сохранён.',
        receiptLayout: 'sequence',
        ...koronaAccountInstructions({ id: 'tbc', label: 'TBC Bank' }),
      },
    },
  };
}
