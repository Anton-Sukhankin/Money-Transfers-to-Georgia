// Read-only research replay. No value returned here is a customer quote.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

async function readJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json', 'Accept-Language': 'en-US' },
    signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(url.hostname + ' HTTP ' + response.status);
  return response.json();
}

export async function readNbgSnapshot(date, read = readJson) {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error('Нужна календарная дата YYYY-MM-DD');
  }
  const officialUrl = new URL('https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/');
  officialUrl.search = new URLSearchParams({ currencies: 'RUB', date });
  const currencyUrl = new URL('https://tariffcompare.nbg.gov.ge/api/Currency/currencies?v1=true');
  const commercialUrl = new URL('https://tariffcompare.nbg.gov.ge/api/Exchanges/get-exchanges');
  // Reproduce the historical comparison for the same GEL filter and channel as the protocol.
  commercialUrl.search = new URLSearchParams({ SubjectIds: '11', CurrencyId: '126', UserType: 'PhysicalPerson',
    ExchangeType: 'MobileBank', OperationType: 'Buy', Datetime: date + 'T06:00:00Z', Amount: '4723.95' });
  const [official, units, banks] = await Promise.all([officialUrl, currencyUrl, commercialUrl].map(url => read(url)));
  // The dated endpoint can return the preceding fixing, e.g. 28 November for 30 November.
  // Preserve its date. Never merge it with today's data or a previously cached response.
  assert.equal(official.length, 1, 'Единственный датированный срез НБГ');
  const [fixing] = official;
  const reference = fixing.currencies.find(row => row.code === 'RUB');
  const unit = units.find(row => row.id === 126 && row.code === 'RUB' && row.isActive);
  const bank = banks.find(row => row.name === 'TBC Bank');
  const buy = bank?.exchanges.find(row => row.exchangeType === 'MobileBank')?.exchangeRates
    .find(row => row.operationType === 'Buy');
  assert.ok(reference && reference.quantity === 100 && unit?.kCoeficient === reference.quantity, 'Номинал RUB');
  assert.ok(Date.parse(fixing.date) <= Date.parse(date) &&
    fixing.date.slice(0, 10) === reference.validFromDate?.slice(0, 10), 'Дата действия ориентира');
  assert.ok(Number.isFinite(reference.rate) && reference.rate > 0, 'Справочный курс');
  assert.ok(Number.isFinite(buy?.value) && buy.value > 0 && typeof buy.isSpecial === 'boolean', 'Покупка RUB в мобильном TBC');
  return { requestedDate: date, validFrom: reference.validFromDate, base: 'RUB', units: reference.quantity,
    quote: 'GEL', referenceRate: reference.rate, tbcMobileBuy: buy.value, isSpecial: buy.isSpecial };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const date = process.argv[2] ?? '2026-12-01';
    const first = await readNbgSnapshot(date);
    const second = await readNbgSnapshot(date);
    assert.deepEqual(second, first, 'Повторное чтение датированного среза дало другой результат');
    console.log(JSON.stringify(second));
  } catch (error) {
    console.error('Срез не подтверждён:', error.message);
    process.exitCode = 1;
  }
}
