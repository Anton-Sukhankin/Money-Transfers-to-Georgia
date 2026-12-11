import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, parseBudget } from './model.mjs';
import { routeDataComparison } from './route-data-comparison.mjs';
import { readVerifiedRoute } from './route-data-sources.mjs';
import { createRoute, evaluateRoute, moneyValue, unknownValue } from './route-model.mjs';
import { getUsdtOffers, getUsdtDetail } from './usdt-offers.mjs';
import { readNbgSnapshot } from '../scripts/check-route-sources.mjs';

const params = { bank: 'tbc', sender: 'alfa', currency: 'RUB', budget: '150000', conditions: [] };

test('Учебный бюджет от суммы в GEL согласован с прямым расчётом и лимитами USDT', () => {
  const query = { ...params, currency: 'GEL', budget: '1000' };
  const modes = { mode: 'complete', view: 'methods' };
  const snapshot = routeDataComparison(query, modes);
  assert.equal(snapshot.state, 'ready');
  assert.equal(snapshot.results.length, 5);
  assert.equal(snapshot.parameters.currency, 'GEL');
  assert.equal(snapshot.koronaForms.account.requiredRubMinor, 3281960);
  assert.equal(snapshot.koronaForms.cash.requiredRubMinor, 3333334);
  assert.equal(snapshot.usdtTargetOffer.budgetMinor, 3234343);
  for (const result of [...snapshot.results, snapshot.koronaForms.cash]) {
    assert.ok(parseBudget(result.amount) >= 100000);
    assert.equal(result.evaluation.comparison.budget.minor, result.requiredRubMinor);
  }
  const partial = routeDataComparison(query, { ...modes, mode: 'partial' });
  assert.equal(partial.koronaForms, undefined);
  assert.equal(partial.results.find(item => item.id === 'korona').requiredRubMinor, 3333334);
  assert.equal(routeDataComparison(query, { ...modes, mode: 'verified' }).state, 'unsupported');
  assert.equal(routeDataComparison({ ...query, conditions: ['night'] }, modes).state, 'unsupported');
  const lowTarget = routeDataComparison({ ...query, budget: '100' }, modes);
  assert.equal(lowTarget.usdtTargetOffer.budgetMinor, 1500000);
  assert.equal(lowTarget.results.find(item => item.id === 'usdt').evaluation.received.value.minor, 46459);
  const highTarget = routeDataComparison({ ...query, budget: '20000' }, modes);
  assert.equal(highTarget.usdtTargetOffer.platform, 'Учебное объявление');
  assert.ok(parseBudget(highTarget.results.find(item => item.id === 'usdt').amount) >= 2000000);
});
const accountRoute = createRoute({ methodId: 'test', channel: 'transfer', recipientId: 'tbc', delivery: 'account' });
const comparison = { budget: { minor: 15000000, currency: 'RUB' }, dataMode: 'verified', calculatedAt: '2026-12-01T06:00:00Z' };
const source = { kind: 'test', reference: 'control' };
const credit = (minor, evidence = { source }) => moneyValue(minor, 'GEL', evidence);
const debit = minor => moneyValue(minor, 'RUB', { source });
const account = (received, totalDebit = debit(15000000), referenceAmount = credit(470805)) =>
  evaluateRoute(accountRoute, comparison, { steps: [{ id: 'credit', operation: 'credit', amountOut: received }], totalDebit, referenceAmount });

test('Пять способов, два бюджета и разный уровень доступных данных', () => {
  const reference = { interbank: 463194, agent: 457990, iban: 448861, korona: 457044 };
  for (const budget of [150000, 350000]) {
    const parameters = { ...params, budget: String(budget) };
    const list = mode => routeDataComparison(parameters, { mode, view: 'methods' });
    const complete = list('complete');
    for (const [method, originalMinor] of Object.entries(reference)) {
      const row = complete.results.find(item => item.id === method);
      assert.equal(row.evaluation.received.value.minor, Math.round(originalMinor * budget / 150000), method);
      assert.equal(parseBudget(row.amount), row.evaluation.received.value.minor);
      assert.equal(row.evaluation.received.status, 'estimated');
      assert.equal(row.evaluation.totalDebit.value, null);
      assert.equal(row.evaluation.loss.value, null);
    }
    const { offers } = getUsdtOffers(parameters);
    const usdt = complete.results.find(item => item.id === 'usdt');
    const cash = getUsdtDetail(offers[0], 'cash', parameters);
    assert.equal(usdt.evaluation.received.value.minor, cash.amountMinor);
    assert.equal(cash.amountMinor, budget === 150000 ? 464614 : 1084099);
    assert.equal(complete.koronaForms.cash.evaluation.received.value.minor, budget * 3);
    const partial = list('partial');
    assert.equal(partial.koronaForms.account.amount, null);
    assert.equal(partial.results.find(row => row.id === 'usdt').amount === null, budget === 350000);
    const verified = list('verified');
    assert.deepEqual(verified.results.map(item => item.id), ['korona', 'usdt']);
    assert.ok(verified.results.every(item => item.amount === null && item.evaluation.loss.value === null));
    assert.equal(verified.koronaForms.cash.amount, null);
    const quote = verified.koronaForms.account.evaluation.steps[0].amountOut;
    if (budget === 150000) {
      assert.equal(quote.status, 'historical');
      assert.equal(quote.evidence.source.observedOn, '2026-11-30');
      assert.equal(account(quote).received.value, null);
    } else assert.equal(quote, null);
  }
});

test('Валюту, бюджет, банк и условия проверяем до выбора источника', () => {
  for (const change of [{ currency: 'USD' }, { currency: null }, { budget: '-1' }, { budget: '0' }, { budget: '150000.001' }]) {
    const wrong = { ...params, ...change };
    for (const mode of ['verified', 'partial', 'complete']) {
      for (const view of ['withdrawal', 'methods']) {
        assert.deepEqual(routeDataComparison(wrong, { mode, view }).results, []);
      }
    }
    assert.equal(readVerifiedRoute(wrong), null);
    assert.deepEqual(getUsdtOffers(wrong).offers, []);
  }
  for (const change of [{ bank: 'bog' }, { sender: 'vtb' }, { bank: null }, { conditions: ['night'] }]) {
    assert.equal(routeDataComparison({ ...params, ...change }, { mode: 'verified', view: 'methods' }).state, 'unsupported');
  }
});

test('Комиссия внутри общего бюджета и комиссия при выплате учтены по одному разу', () => {
  for (const budget of [150000, 350000]) {
    const parameters = { ...params, budget: String(budget) };
    for (const branch of compare(parameters).results) {
      const { steps, received, totalDebit } = branch.evaluation;
      const exchange = steps.find(step => step.operation === 'exchange');
      const { fee } = steps[0];
      assert.equal(totalDebit.value.minor, budget * 100);
      assert.equal(fee.value.minor + exchange.amountIn.value.minor, totalDebit.value.minor);
      assert.equal(received.value.minor, Math.round(exchange.amountIn.value.minor * exchange.rate.value / exchange.rate.baseUnits));
    }
    const atlas = getUsdtOffers(parameters).offers[0];
    const credited = getUsdtDetail(atlas, 'account', parameters);
    assert.equal(credited.amountMinor, Math.round((atlas.amountMinor - 100) * 2.54) - 200);
    if (budget === 350000) {
      assert.equal(atlas.paymentMinor, 34999965);
      assert.equal(getUsdtDetail(atlas, 'cash', parameters).amountMinor, Math.round((atlas.amountMinor - 766) * 2.56));
    }
  }
  // A bank surcharge is known separately. Compare only with a benchmark on the same full debit.
  assert.equal(account(credit(441000), debit(15007900)).loss.value, null);
  const sameDebit = credit(471053, { source, scope: { debitBasis: { minor: 15007900, currency: 'RUB' } } });
  assert.equal(account(credit(441000), debit(15007900), sameDebit).loss.value.minor, 30053);
  assert.equal(account(credit(441000), debit(15000000), sameDebit).loss.value, null);
  assert.equal(account(credit(441000)).loss.value.minor, 29805);
});

test('Чужой, просроченный или некорректный тариф снятия сохраняет зачисление, но не даёт суммы на руки', () => {
  const read = fee => routeDataComparison(params, { withdrawalFee: fee }).results;
  const [credited, originalCash] = read();
  const bogCash = createRoute({ ...originalCash.evaluation.route, recipientId: 'bog' });
  for (const fee of [credit(-1), credit(0.5), moneyValue(135, 'RUB', { source }),
    credit(135, { source, validUntil: '2000-12-01T06:00:00Z' }),
    credit(135, { source, scope: { routeId: bogCash.id } }), credit(135, { source, scope: { recipientId: 'bog' } }),
    credit(135, { source, scope: { budgetMinor: 35000000 } })]) {
    const [accountRow, cash] = read(fee);
    assert.equal(cash.evaluation.received.status, 'unknown');
    assert.equal(cash.amount, null);
    assert.deepEqual(cash.evaluation.accountCredit, credited.evaluation.received);
    assert.equal(accountRow.amount, credited.amount);
  }
  const [, ownCash] = read(credit(135, { source, scope: { recipientId: 'tbc', routeId: originalCash.id } }));
  assert.equal(ownCash.evaluation.received.value.minor, credited.evaluation.received.value.minor - 135);
});

test('Срок, бюджет, доказательство ставки и конечная валюта проверяются при расчёте', () => {
  const expires = { source, validUntil: '2026-12-01T06:00:00Z' };
  const rate = { value: 3.1387, baseUnits: 100, baseCurrency: 'RUB', quoteCurrency: 'GEL', evidence: expires };
  const missing = unknownValue('Источник не вернул котировку.');
  for (const value of [
    credit(470805, expires), credit(470805, { source, validFrom: '2026-12-02T00:00:00Z' }),
    credit(470805, { source, derivedFrom: [debit(15000000), rate] }),
    credit(470805, { source, derivedFrom: [missing] }),
    credit(470805, { source, scope: { budget: { minor: 35000000, currency: 'RUB' } } }),
    credit(470805, { source: { kind: 'demo' } }), credit(470805, {}), moneyValue(168274, 'USD', { source }),
  ]) {
    assert.equal(account(value).received.value, null);
    assert.equal(account(value).loss.value, null);
  }
  assert.equal(account(credit(470805, { source, validFrom: comparison.calculatedAt, validUntil: '2026-12-01T06:00:01Z' })).received.value.minor, 470805);
});

test('Котировка, её зависимости, зачисление и тариф снятия принадлежат соответствующим участкам того же маршрута', () => {
  const cashRoute = createRoute({ ...accountRoute, delivery: 'cash-after-withdrawal' });
  const bog = createRoute({ ...accountRoute, recipientId: 'bog' });
  const ownEvidence = { source, scope: { routeId: accountRoute.id, recipientId: 'tbc' } };
  const ownCredit = credit(450000, ownEvidence);
  const ownFee = credit(135, { source, scope: { routeId: cashRoute.id, recipientId: 'tbc' } });
  const cash = (input, fee) => evaluateRoute(cashRoute, comparison, {
    steps: [{ operation: 'credit', amountOut: input }, { operation: 'withdrawal', amountIn: input, fee }],
    totalDebit: debit(15000000),
  });
  for (const scope of [{ routeId: bog.id }, { recipientId: 'bog' }, { routeId: cashRoute.id }]) {
    const wrong = { source, scope };
    for (const transferred of [credit(450000, wrong), credit(450000, { ...ownEvidence, derivedFrom: [
      { value: 3, baseUnits: 100, evidence: wrong },
    ] })]) {
      assert.equal(account(transferred).received.value, null);
      assert.equal(account(transferred).accountCredit.value, null);
      assert.equal(cash(transferred, ownFee).received.value, null);
    }
  }
  const invalidFee = credit(135, { source, derivedFrom: [credit(135, { source, scope: { recipientId: 'bog' } })] });
  assert.equal(cash(ownCredit, invalidFee).received.value, null);
  assert.deepEqual(cash(ownCredit, invalidFee).accountCredit, ownCredit);
  assert.equal(account(ownCredit).received.value.minor, 450000);
  assert.equal(cash(ownCredit, ownFee).received.value.minor, 449865);
  const independentCredit = evaluateRoute(cashRoute, comparison, {
    steps: [{ operation: 'credit', amountOut: unknownValue('Зачисление не подтверждено') },
      { operation: 'withdrawal', amountIn: ownCredit, fee: ownFee }],
  });
  assert.equal(independentCredit.received.value, null);
});

test('Публичные курсы сверяются по дате, направлению, номиналу, банку и каналу. Сбой оставляет срез неизвестным', async () => {
  const date = '2026-12-01';
  const currency = { code: 'RUB', quantity: 100, rate: 3.1387, validFromDate: date + 'T00:00:00Z' };
  const official = [{ date, currencies: [{ ...currency, code: 'USD', rate: 2.5 }, currency] }];
  const unit = { id: 126, code: 'RUB', kCoeficient: 100, isActive: true };
  const buy = { operationType: 'Buy', value: 2.8200002, isSpecial: true };
  const exchanges = [{ exchangeType: 'MobileBank', exchangeRates: [{ ...buy, operationType: 'Sell', value: 3.2 }, buy] }];
  const banks = [{ name: 'Other', exchanges: [] }, { name: 'TBC Bank', exchanges }];
  const reader = ([officialRows, units, bankRows]) => async url => {
    if (url.hostname === 'nbg.gov.ge') return officialRows;
    if (url.pathname.includes('/Currency/')) return units;
    assert.equal(url.searchParams.get('OperationType'), 'Buy');
    assert.equal(url.searchParams.get('Datetime'), date + 'T06:00:00Z');
    return bankRows;
  };
  const valid = reader([official, [unit], banks]);
  const first = await readNbgSnapshot(date, valid);
  assert.deepEqual(await readNbgSnapshot(date, valid), first);
  assert.deepEqual([first.base, first.units, first.quote, first.isSpecial], ['RUB', 100, 'GEL', true]);
  for (const [rub, referenceTetri, conditionalTetri] of [[150000, 470805, 423000], [350000, 1098545, 987000]]) {
    assert.equal(Math.round(rub * 100 * first.referenceRate / first.units), referenceTetri);
    assert.equal(Math.round(rub * 100 * first.tbcMobileBuy / first.units), conditionalTetri);
  }
  const preceding = '2026-11-28';
  const previous = await readNbgSnapshot(date, reader([[{ date: preceding, currencies: [
    { ...currency, validFromDate: preceding + 'T00:00:00Z' },
  ] }], [unit], banks]));
  assert.equal(previous.requestedDate, date);
  assert.equal(previous.validFrom.slice(0, 10), preceding);
  for (const inputs of [[[{ date: '2026-11-30', currencies: [currency] }], [unit], banks],
    [[{ date: '2026-12-02', currencies: [{ ...currency, validFromDate: '2026-12-02T00:00:00Z' }] }], [unit], banks],
    [official, [{ ...unit, kCoeficient: 1 }], banks], [official, [unit], []],
    [official, [unit], [{ name: 'TBC Bank', exchanges: [{ exchangeType: 'Branch', exchangeRates: [buy] }] }]]]) {
    await assert.rejects(readNbgSnapshot(date, reader(inputs)));
  }
  await assert.rejects(readNbgSnapshot(date, async () => { throw new Error('HTTP 503'); }), /HTTP 503/);
  assert.deepEqual(await readNbgSnapshot(date, valid), first);
});
