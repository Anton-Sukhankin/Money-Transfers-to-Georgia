import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, initial, parseBudget } from './model.mjs';
import { referenceComparison } from './reference-comparison.mjs';
import { routeDataComparison } from './route-data-comparison.mjs';
import { createRoute, evaluateRoute, moneyValue, unknownValue, withdrawalStep } from './route-model.mjs';
import { getUsdtDetail, getUsdtOffers } from './usdt-offers.mjs';

test('Границы формата и точность копеек', () => {
  for (const value of ['', '0', '-1', '5e5', '1,005', '10 00', '1.2.3', '100000000']) assert.equal(parseBudget(value), null);
  for (const [value, expected] of [['0,01', 1], ['150 000.01', 15000001], ['99 999 999,99', 9999999999]]) {
    assert.equal(parseBudget(value), expected);
  }
});
test('EX-05 и смена порядка при меньшем бюджете', () => {
  const amounts = budget => compare({ ...initial, budget }).results.map(row => [row.id, row.amount]);
  assert.deepEqual(amounts('150000'), [['a', 441000], ['b', 438075]]);
  assert.deepEqual(amounts('50000'), [['b', 143075], ['a', 141000]]);
  assert.deepEqual(amounts('1500'), []);
  assert.deepEqual(amounts('1500,17'), [['b', 1]]);
  assert.deepEqual(amounts('1500,16'), []);
  assert.deepEqual(amounts('90000'), [['a', 261000], ['b', 261075]].reverse());
  assert.deepEqual(amounts('91500'), [['a', 265500], ['b', 265500]]);
});
test('Область применимости, подготовка и общая сумма в расходах', () => {
  for (const bank of ['bog', 'tbc', 'credo', 'liberty', 'basis']) {
    const rows = compare({ ...initial, bank }).results;
    assert.equal(rows.length, ({ bog: 2, tbc: 2, credo: 1, liberty: 0, basis: 0 })[bank]);
    for (const row of rows) {
      assert.equal(row.rows.at(-1).value, row.received + ' GEL');
      if (row.id === 'b') assert.equal(row.template, undefined);
      else assert.equal(row.context.includes('транзит'), bank === 'credo');
    }
  }
  for (const conditions of [['night'], ['subscription'], ['subscription', 'night']]) {
    assert.deepEqual(compare({ ...initial, conditions }).results, []);
  }
});

test('Идентификатор относится к маршруту, а бюджет — к результату', () => {
  const first = compare({ ...initial, sender: 'alfa', bank: 'tbc' }).results[0].evaluation;
  const smaller = compare({ ...initial, sender: 'alfa', bank: 'tbc', budget: '100000' }).results[0].evaluation;
  const otherBank = compare({ ...initial, sender: 'alfa', bank: 'credo' }).results[0].evaluation;
  const otherSender = compare({ ...initial, sender: 'sber', bank: 'tbc' }).results[0].evaluation;
  assert.equal(first.route.id, smaller.route.id);
  assert.notEqual(first.route.id, otherBank.route.id);
  assert.notEqual(first.route.id, otherSender.route.id);
  assert.notEqual(first.route.id, createRoute({ ...first.route, providerId: 'other-service' }).id);
  assert.equal(smaller.comparison.budget.minor, 10000000);
  assert.equal(smaller.received.value.minor, 291000);
  assert.equal(otherBank.steps.find(step => step.id === 'transit').operatorId, 'bog');
  assert.equal(first.steps[0].fee.evidence.scope.routeId, first.route.id);
});

test('Неполные данные о снятии сохраняют подтверждённую сумму на счёте', () => {
  const parameters = { ...initial, sender: 'alfa', bank: 'tbc' };
  const [account, cash] = routeDataComparison(parameters).results;
  assert.notEqual(account.id, cash.id);
  assert.equal(account.evaluation.route.methodId, cash.evaluation.route.methodId);
  assert.equal(account.evaluation.received.status, 'confirmed');
  assert.deepEqual(cash.evaluation.accountCredit.value, account.evaluation.received.value);
  assert.equal(cash.evaluation.received.status, 'unknown');
  assert.equal(cash.evaluation.duration.status, 'unknown');
  assert.equal(cash.evaluation.loss.status, 'unknown');
  assert.equal(cash.amount, null);
  assert.match(cash.detail.resultNotice, /Комиссия за снятие неизвестна/);
  assert.equal(cash.detail.costRows.find(([label]) => label === 'На счёт')[1], account.amount + ' GEL');

  const { route, comparison, steps, totalDebit, accountCredit } = cash.evaluation;
  const feeEvidence = { scope: { routeId: route.id }, source: { kind: 'test' } };
  const [sameAccount, knownCash] = routeDataComparison(parameters, { withdrawalFee: moneyValue(500, 'GEL', feeEvidence) }).results;
  assert.equal(knownCash.id, cash.id);
  assert.equal(knownCash.amountUnknown, false);
  assert.match(knownCash.amount, /^4\s405,00$/);
  assert.equal(sameAccount.amount, account.amount);
  assert.equal(knownCash.detail.resultNotice, undefined);
  const [, estimatedCash] = routeDataComparison(parameters, { withdrawalFee: moneyValue(500, 'GEL', feeEvidence, 'estimated') }).results;
  assert.equal(estimatedCash.amountEstimated, true);
  assert.match(estimatedCash.detail.resultNotice, /ориентировочной комиссии/);
  const referenceAmount = moneyValue(450000, 'GEL', feeEvidence);
  for (const [fee, status, expectedCash, expectedLoss] of [
    [moneyValue(0, 'GEL', feeEvidence), 'confirmed', 441000, 9000],
    [moneyValue(500, 'GEL', feeEvidence), 'confirmed', 440500, 9500],
    [moneyValue(500, 'GEL', feeEvidence, 'estimated'), 'estimated', 440500, undefined],
    [moneyValue(500, 'RUB', feeEvidence), 'unknown', undefined, undefined],
    [moneyValue(500000, 'GEL', feeEvidence), 'unknown', undefined, undefined],
  ]) {
    const result = evaluateRoute(route, comparison, {
      steps: [...steps.slice(0, -1), withdrawalStep(accountCredit, fee, route.recipientId)],
      totalDebit, referenceAmount,
    });
    assert.equal(result.received.status, status);
    assert.equal(result.received.value?.minor, expectedCash);
    assert.equal(result.loss.value?.minor, expectedLoss);
    assert.equal(result.accountCredit.value.minor, 441000);
  }
  const accountResult = evaluateRoute(account.evaluation.route, comparison, {
    steps: steps.slice(0, -1), totalDebit: unknownValue('Списание не подтверждено'), referenceAmount,
  });
  assert.equal(accountResult.received.status, 'confirmed');
  assert.equal(accountResult.loss.status, 'unknown');
});

test('Учебная комиссия и архивная котировка остаются в своих наборах данных', () => {
  const parameters = { ...initial, sender: 'alfa', bank: 'tbc' };
  const demo = routeDataComparison(parameters, { mode: 'complete' });
  const verified = routeDataComparison(parameters, {
    mode: 'verified', withdrawalFee: moneyValue(500, 'GEL', { source: { kind: 'demo' } }),
  });
  assert.equal(demo.results[1].evaluation.received.value.minor, 440500);
  assert.ok(demo.results.every(row => row.dataMode === 'complete'));
  assert.ok(verified.results.every(row => row.dataMode === 'verified' && row.amount === null));
  assert.equal(verified.results[1].evaluation.steps.at(-1).fee.status, 'unknown');
  assert.equal(verified.results[0].evaluation.steps[0].amountOut.evidence.source.kind, 'research');
  assert.match(verified.results[0].detail.costRows.find(([title]) => title.startsWith('Расчёт оператора'))[1], /4\s636,00 GEL/);
  assert.doesNotMatch(JSON.stringify(verified), /441000|440500|"kind":"demo"/);

  const differentBudget = routeDataComparison({ ...parameters, budget: '100000' }, { mode: 'verified' });
  assert.equal(differentBudget.results[0].evaluation.steps[0].amountOut, null);
  const unsupported = routeDataComparison({ ...parameters, bank: 'bog' }, { mode: 'verified' });
  assert.deepEqual(unsupported.results, []);
  assert.equal(unsupported.state, 'unsupported');
});

test('Эталонный сценарий связывает экранную сумму с учебной оценкой', () => {
  const input = { ...initial, sender: 'alfa', bank: 'tbc', budget: '100000' };
  const items = referenceComparison(input).results;
  assert.equal(items.length, 5);
  const crown = items.find(item => item.id === 'korona');
  assert.equal(parseBudget(crown.amount), crown.evaluation.received.value.minor);
  assert.equal(crown.evaluation.received.status, 'estimated');
  assert.equal(crown.evaluation.received.evidence.source.kind, 'demo');
  assert.equal(crown.evaluation.totalDebit.status, 'unknown');
  assert.equal(items.find(item => item.id === 'usdt').evaluation.route.delivery, 'cash');
});

test('Объём покупки считается вниз, а сумма из бумажного макета совпадает в карточке и выдаче', () => {
  const params = { ...initial, sender: 'alfa', bank: 'tbc', budget: '350 000' };
  const { offers } = getUsdtOffers(params, 'complete');
  assert.equal(new Set(offers.map(item => item.platformId)).size, 7);
  assert.equal(offers.length, 20);
  assert.equal(new Set(offers.map(item => item.id)).size, offers.length);
  const volumes = offers.map(item => item.amountMinor);
  assert.deepEqual(volumes, [...volumes].sort((a, b) => b - a));
  for (const offer of offers) {
    assert.ok(offer.paymentMinor <= offer.budgetMinor);
    assert.ok((offer.amountMinor + 1) * offer.priceMinor > offer.budgetMinor * 100);
    const cash = getUsdtDetail(offer, 'cash', params);
    assert.equal(cash.amountMinor, Math.round((offer.amountMinor - 766) * 256 / 100));
    assert.equal(cash.reason, '');
  }
  const first = offers[0];
  const cash = getUsdtDetail(first, 'cash', params);
  assert.equal(first.paymentMinor, 34999965);
  assert.equal(first.budgetMinor - first.paymentMinor, 35);
  assert.equal(cash.amountMinor, 1084099);
  const inResults = referenceComparison(params).results.find(item => item.id === 'usdt');
  assert.equal(inResults.evaluation.received.value.minor, cash.amountMinor);
  const mira = offers.find(offer => offer.seller === 'Mira Trade');
  assert.equal(getUsdtDetail(mira, 'cash', params).amountMinor, 1077555);
  assert.equal(getUsdtDetail(mira, 'cash', params).sellerTerms, null);
  const account = getUsdtDetail(first, 'account', params);
  assert.equal(account.provider, 'GeCrypto');
  assert.equal(account.amountMinor, 1077121);
  assert.equal(getUsdtDetail(mira, 'account', params).amountMinor, 1070628);
  for (const offer of offers) {
    const result = getUsdtDetail(offer, 'account', params);
    assert.equal(result.amountMinor, Math.round((offer.amountMinor - 100) * 254 / 100) - 200);
    assert.equal(result.reason, '');
  }
  assert.equal(getUsdtDetail(first, 'account', { ...params, bank: 'bog' }).amountMinor, account.amountMinor);
  assert.equal(getUsdtDetail(first, 'account', { ...params, bank: 'bog' }).providerUrl, null);
});

test('Полнота источников USDT, лимиты сделки и наличие котировки проверяются независимо', () => {
  const params = { ...initial, sender: 'alfa', bank: 'tbc', budget: '350000' };
  for (const extra of [{ budget: '14999,99' }, { sender: 'vtb' }, { conditions: ['night'] }]) {
    assert.equal(getUsdtOffers({ ...params, ...extra }, 'complete').status, 'empty');
  }
  assert.match(getUsdtOffers({ ...params, budget: '14999,99' }).message, /15\s000/);
  for (const [budget, expected] of [['15000', 46459], ['15000,01', 46459], ['550000', 1703585], ['99999999,99', 309742976]]) {
    const input = { ...params, budget };
    const { offers } = getUsdtOffers(input);
    assert.equal(offers.length, 1);
    assert.equal(offers[0].platform, 'Учебное объявление');
    assert.ok(offers[0].paymentMinor <= parseBudget(budget));
    assert.equal(getUsdtDetail(offers[0], 'cash', input).amountMinor, expected);
    assert.equal(referenceComparison(input).results.find(row => row.id === 'usdt').evaluation.received.value.minor, expected);
  }
  assert.equal(getUsdtOffers(params, 'verified').status, 'unavailable');
  assert.equal(getUsdtOffers({ ...params, budget: '150000' }, 'complete').offers.length, 9);
  const at400k = getUsdtOffers({ ...params, budget: '400000' }, 'complete').offers;
  assert.ok(at400k.some(offer => offer.seller === 'Alto Desk'));
  assert.ok(!at400k.some(offer => offer.seller === 'Cedar Trade'));
  const verified = routeDataComparison(params, { mode: 'verified', view: 'methods' }).results.find(item => item.id === 'usdt');
  assert.equal(verified.amount, null);
  assert.equal(verified.evaluation.received.evidence.source.kind, 'research');
  assert.equal(getUsdtOffers(params, 'partial').offers.length, 20);
  const partial = getUsdtDetail(getUsdtOffers(params, 'partial').offers[0], 'cash', params);
  assert.equal(partial.amount, null);
  assert.equal(partial.receipt.length, 4);
  assert.match(partial.reason, /курс обменника/);
  const partialAccount = getUsdtDetail(getUsdtOffers(params, 'partial').offers[0], 'account', params);
  assert.equal(partialAccount.amountMinor, null);
  assert.match(partialAccount.reason, /котировка/);
  assert.equal(routeDataComparison(params, { mode: 'partial', view: 'methods' }).results.find(item => item.id === 'usdt').amount, null);
});

test('Полный учебный список включает все пять способов при любом учебном наборе', () => {
  const parameters = { ...initial, sender: 'alfa', bank: 'tbc' };
  for (const mode of ['complete', 'partial']) {
    const snapshot = routeDataComparison(parameters, { mode, view: 'methods' });
    assert.deepEqual(snapshot.results.map(item => item.id).sort(), ['agent', 'iban', 'interbank', 'korona', 'usdt']);
    assert.equal(snapshot.results.filter(item => item.amountUnknown).length, mode === 'partial' ? 1 : 0);
    assert.ok(snapshot.results.every(item => item.dataMode === mode));
    assert.ok(snapshot.results.every(item => !item.detail.costRows.some(([label]) => label === 'Набор данных')));
    assert.equal(snapshot.results.find(item => item.id === 'korona').detail.subtitle, 'Зачисление на счёт TBC');
  }
});

test('У Короны зачисление и прямая выдача используют разные основания и результаты', () => {
  const parameters = { ...initial, sender: 'alfa', bank: 'tbc', budget: '150000' };
  const read = (mode, changes) => routeDataComparison({ ...parameters, ...changes }, { mode, view: 'methods' });
  const demo = read('complete').koronaForms;
  assert.equal(demo.account.evaluation.received.value.minor, 457044);
  assert.equal(demo.cash.evaluation.received.value.minor, 450000);
  assert.equal(demo.cash.evaluation.route.delivery, 'cash');
  assert.equal(demo.cash.evaluation.route.recipientId, null);
  assert.ok(demo.cash.detail.receipt.length && demo.cash.detail.steps.length);
  const { pickupDirectory, ...cashDetail } = demo.cash.detail;
  assert.doesNotMatch(JSON.stringify(cashDetail), /TBC|сняти|комиссия кассы/iu);
  assert.equal(read('complete', { bank: 'bog', budget: '100000' }).koronaForms.cash.evaluation.received.value.minor, 300000);
  assert.equal(read('partial').koronaForms.account.amountUnknown, true);
  const checked = read('verified').koronaForms.cash;
  assert.equal(pickupDirectory, checked.detail.pickupDirectory);
  assert.equal(demo.account.detail.pickupDirectory, undefined);
  assert.equal(pickupDirectory.source.kind, 'research');
  assert.match(pickupDirectory.source.reference, /#tbilisi-pickup$/);
  assert.deepEqual(pickupDirectory.points.map(point => point.id), ['AG90229', 'AG90228', 'AG90245', 'AG89608', 'AG91225']);
  for (const point of pickupDirectory.points) {
    const url = new URL(point.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), 'TBC Bank, ' + point.address + ', Tbilisi, Georgia');
  }
  for (const cash of [demo.cash, checked]) {
    const fee = cash.evaluation.steps.at(-1).fee;
    assert.equal(fee.value.minor, 0);
    assert.equal(fee.evidence.source.kind, 'research');
    assert.deepEqual(cash.detail.costRows.find(([title]) => title === 'Получение у оператора'),
      ['Получение у оператора', 'Бесплатно']);
  }
  assert.equal(checked.evaluation.received.value, null);
  assert.equal(checked.evaluation.steps[0].amountIn.value.minor, 14999500);
  assert.equal(checked.evaluation.steps[0].amountOut.value.minor, 463600);
  assert.equal(checked.evaluation.steps[0].fee.value.minor, 0);
  assert.equal(checked.evaluation.steps.at(-1).fee.value.minor, 0);
  assert.equal(checked.evaluation.totalDebit.value, null);
  const changed = read('verified', { budget: '100000' }).koronaForms.cash;
  assert.deepEqual(changed.evaluation.steps.map(step => step.operation), ['cash-pickup']);
  assert.doesNotMatch(JSON.stringify(changed.detail.costRows), /149.995|4.636|за отправку/u);
  assert.equal(read('verified', { bank: 'bog' }).koronaForms, undefined);
});
