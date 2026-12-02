// A route identifies a path. A result evaluates that path for one applied comparison.
export function createRoute({ methodId, channel, senderId = null, recipientId = null, providerId = null, delivery }) {
  const id = [methodId, channel, senderId, recipientId, providerId, delivery]
    .map(value => encodeURIComponent(value ?? '')).join('/');
  return { id, methodId, channel, senderId, recipientId, providerId, delivery };
}

export function moneyValue(minor, currency, evidence, status = 'confirmed') {
  return { value: { minor, currency }, status, evidence };
}

export function unknownValue(reason, evidence) {
  return { value: null, status: 'unknown', reason, evidence };
}

// Inspect the provenance of both money and unit rates, including derived inputs.
function evidenceIssue(input, comparison, route) {
  if (input?.value == null) return input?.reason ?? 'Не хватает исходного значения.';
  const { evidence, status, value } = input;
  if (typeof value === 'object' && 'minor' in value &&
      (!Number.isSafeInteger(value.minor) || value.minor < 0 || !value.currency)) return 'Некорректная сумма или валюта.';
  if (status != null && status !== 'confirmed' && status !== 'estimated') {
    return 'Для текущего расчёта нужно действующее значение.';
  }
  if (comparison?.dataMode === 'verified' && evidence?.source?.kind === 'demo') {
    return 'Для этого значения есть только учебные данные.';
  }
  if (comparison?.dataMode === 'verified' && !evidence?.source && !evidence?.derivedFrom?.length) {
    return 'Источник значения не указан.';
  }
  const at = Date.parse(comparison?.calculatedAt);
  const { validUntil, validFrom, scope } = evidence ?? {};
  if (route && scope && ((scope.routeId != null && scope.routeId !== route.id) ||
      ['senderId', 'recipientId', 'providerId', 'channel', 'delivery', 'methodId'].some(key =>
        scope[key] != null && scope[key] !== route[key]))) return 'Значение получено для другого банка или маршрута.';
  if ((validUntil != null && !(at < Date.parse(validUntil))) ||
      (validFrom != null && !(at >= Date.parse(validFrom)))) {
    return 'Срок действия значения для этого расчёта не подтверждён.';
  }
  if (comparison && ((scope?.budgetMinor != null && scope.budgetMinor !== comparison.budget.minor) ||
      (scope?.budget && (scope.budget.minor !== comparison.budget.minor || scope.budget.currency !== comparison.budget.currency)))) {
    return 'Значение получено для другого бюджета.';
  }
  for (const dependency of evidence?.derivedFrom ?? []) {
    const issue = evidenceIssue(dependency, comparison, route);
    if (issue) return issue;
  }
  return null;
}

function currentAmount(amount, comparison, route) {
  if (!amount?.value) return amount;
  const { value } = amount;
  const reason = !Number.isSafeInteger(value.minor) || value.minor < 0 || !value.currency
    ? 'Некорректная сумма или валюта.' : evidenceIssue(amount, comparison, route);
  return reason ? unknownValue(reason, { derivedFrom: [amount] }) : amount;
}

function creditRouteFor(route) {
  return route?.delivery === 'cash-after-withdrawal' ? createRoute({ ...route, delivery: 'account' }) : route;
}

export function withdrawalStep(amountIn, fee, operatorId, comparison, route) {
  amountIn = currentAmount(amountIn, comparison, creditRouteFor(route));
  fee = currentAmount(fee, comparison, route) ?? unknownValue('Комиссия за снятие неизвестна.');
  if (fee.evidence?.scope?.recipientId != null && fee.evidence.scope.recipientId !== operatorId) {
    fee = unknownValue('Тариф снятия получен для другого банка или маршрута.', { derivedFrom: [fee] });
  }
  const evidence = { derivedFrom: [amountIn, fee] };
  let amountOut = unknownValue('Комиссия за снятие неизвестна. Сумма на руки пока неизвестна.', evidence);
  if (amountIn?.value && fee.value && amountIn.value.currency === fee.value.currency) {
    amountOut = amountIn.value.minor >= fee.value.minor
      ? moneyValue(amountIn.value.minor - fee.value.minor, amountIn.value.currency, evidence,
        amountIn.status === 'confirmed' && fee.status === 'confirmed' ? 'confirmed' : 'estimated')
      : unknownValue('Суммы на счёте недостаточно для покрытия комиссии за снятие.', evidence);
  } else if (fee.value) {
    amountOut = unknownValue('Для суммы на руки нужны сумма на счёте и применимый расход в той же валюте.', evidence);
  } else if (!amountIn?.value) {
    amountOut = unknownValue('Сумма зачисления и комиссия за снятие не подтверждены.', evidence);
  }
  return { id: 'withdrawal', operation: 'withdrawal', amountIn, fee, amountOut, operatorId };
}

export function evaluateRoute(route, comparison, { steps, totalDebit, referenceAmount, duration }) {
  let finalStep = steps.at(-1);
  const isWithdrawal = finalStep?.operation === 'withdrawal';
  const creditRoute = creditRouteFor(route);
  const creditStep = steps.findLast(step => step.operation === 'credit');
  const accountCredit = currentAmount(creditStep?.amountOut, comparison, creditRoute);
  if (isWithdrawal) {
    finalStep = withdrawalStep(creditStep ? accountCredit : finalStep.amountIn, finalStep.fee, route.recipientId, comparison, route);
    steps = [...steps.slice(0, -1), finalStep];
  }
  // The withdrawal just validated credit and fee against their respective route IDs.
  let received = isWithdrawal ? finalStep.amountOut : currentAmount(finalStep?.amountOut, comparison, route);
  received ??= unknownValue('Нет суммы для выбранной формы получения.');
  if (received.value && received.value.currency !== 'GEL') {
    received = unknownValue('Для итога в лари не хватает обмена в GEL.', { derivedFrom: [received] });
  }
  totalDebit = currentAmount(totalDebit, comparison, creditRoute);
  referenceAmount = currentAmount(referenceAmount, comparison, route);
  // Unless explicitly scoped to the actual debit, a benchmark is for the comparison budget.
  const referenceBasis = referenceAmount?.evidence?.scope?.debitBasis ?? comparison.budget;
  const knownLossInputs = [totalDebit, received, referenceAmount].every(result => result?.value && result.status === 'confirmed');
  const loss = knownLossInputs &&
      totalDebit.value.currency === comparison.budget.currency &&
      totalDebit.value.currency === referenceBasis.currency && totalDebit.value.minor === referenceBasis.minor &&
      received.value.currency === referenceAmount.value.currency
    ? {
        ...moneyValue(referenceAmount.value.minor - received.value.minor, received.value.currency, {
          derivedFrom: [totalDebit, received, referenceAmount],
        }),
        referenceMinor: referenceAmount.value.minor,
      }
    : unknownValue('Для общих потерь нужны полное списание, конечное получение и справочный эквивалент.', {
        derivedFrom: [totalDebit, received, referenceAmount].filter(Boolean),
      });
  return { route, comparison, steps, finalStepId: finalStep?.id, received, accountCredit, totalDebit, referenceAmount, loss, duration };
}
