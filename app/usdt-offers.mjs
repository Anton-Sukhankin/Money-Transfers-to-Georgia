import { banks, parseBudget, parseRubBudget, rublesForReceipt } from './model.mjs';
import { archiveRoutes } from './playgrounds/results/tbc-example.mjs';

const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const fixed = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rubles = minor => number.format(minor / 100) + ' RUB';
const usdt = minor => number.format(minor / 100) + ' USDT';
const controlBudget = 35000000;
const archiveCash = archiveRoutes.find(route => route.id === 'usdt');
const archiveAmountMinor = parseBudget(archiveCash.received);
const archiveBudgetMinor = 15000000;
const minimumPurchaseBudget = 1500000;
const atlasId = 'bybit:atlas-desk';
const noQuote = 'Нужны объём USDT после вывода и курс обменника на этот объём.';

function demoTerms(minRub, maxRub, stockUsdt, paymentMinutes) {
  return {
    minRubMinor: minRub * 100, maxRubMinor: maxRub * 100, stockMinor: stockUsdt * 100,
    payment: 'СБП · Альфа-Банк', paymentTime: paymentMinutes + ' минут',
    sellerTerms: 'Оплата со своего банковского счёта.',
  };
}

// Rows without explicit limits are scoped to the budget shown in Paper.
const examples = [
  ['bybit', 'Bybit', 'Atlas Desk', 8250, demoTerms(50000, 500000, 8000, 15)],
  ['mexc', 'MEXC', 'Cedar Trade', 8265, demoTerms(25000, 450000, 4800, 15)],
  ['htx', 'HTX', 'Polaris Desk', 8280, demoTerms(75000, 400000, 5000, 20)],
  ['koshelek', 'Кошелёк.ру', 'Mira Trade', 8300],
  ['kucoin', 'KuCoin', 'Iris P2P', 8315, demoTerms(120000, 420000, 5500, 15)],
  ['bingx', 'BingX', 'Alto Desk', 8330, demoTerms(200000, 500000, 6200, 30)],
  ['bitteam', 'BIT.TEAM', 'Neva Trade', 8350, demoTerms(30000, 420000, 4500, 20)],
  ['koshelek', 'Кошелёк.ру', 'Lime Desk', 8375, demoTerms(80000, 400000, 4900, 15)],
  ['bybit', 'Bybit', 'Vela P2P', 8400],
  ['bybit', 'Bybit', 'Orbit Trade', 8410, demoTerms(125000, 450000, 5300, 20)],
  ['mexc', 'MEXC', 'Terra Desk', 8425],
  ['mexc', 'MEXC', 'Birch P2P', 8435, demoTerms(250000, 500000, 6000, 30)],
  ['htx', 'HTX', 'Delta Trade', 8450],
  ['htx', 'HTX', 'Amber Desk', 8475, demoTerms(60000, 390000, 4600, 15)],
  ['kucoin', 'KuCoin', 'Vega Desk', 8500],
  ['kucoin', 'KuCoin', 'Sol Trade', 8515, demoTerms(175000, 475000, 5200, 20)],
  ['bingx', 'BingX', 'Nord Trade', 8525],
  ['bingx', 'BingX', 'Delta Point', 8540, demoTerms(40000, 400000, 4700, 15)],
  ['bitteam', 'BIT.TEAM', 'Tilia Desk', 8560, demoTerms(220000, 450000, 5200, 30)],
  ['bitteam', 'BIT.TEAM', 'Luna Desk', 8575],
].map(([platformId, platform, seller, priceMinor, terms = null]) => ({
  id: platformId + ':' + seller.toLowerCase().replaceAll(' ', '-'),
  platformId, platform, seller, priceMinor, terms,
}));

const atlas = examples.find(row => row.id === atlasId);
const archiveVolumeMinor = purchaseVolume(atlas.priceMinor, archiveBudgetMinor);
const fallbackOffer = {
  id: 'demo:usdt-purchase', platformId: 'demo', platform: 'Учебное объявление', seller: 'Пример покупки USDT',
  priceMinor: atlas.priceMinor, terms: null,
};

export const gausOffices = [
  ['vake', 'Ваке', 'проспект Ильи Чавчавадзе, 33E', '33E Ilia Chavchavadze Avenue', [41.7108721, 44.7623019]],
  ['marjanishvili', 'Марджанишвили', 'проспект Давида Агмашенебели, 86/1', '86/1 Davit Aghmashenebeli Avenue', [41.7087781, 44.7977256]],
].map(([id, name, address, street, coordinates]) => ({
  id, name: 'Gaus · ' + name, address, coordinates,
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Gaus Crypto, ' + street + ', Tbilisi, Georgia'),
}));

function purchaseVolume(priceMinor, budgetMinor) {
  return Math.floor(budgetMinor * 100 / priceMinor);
}

function priceOffer(row, budgetMinor, mode) {
  // All fees for the RUB payment are zero in this dataset. Use kopecks and
  // hundredths of USDT so floating-point rounding never exceeds the budget.
  const amountMinor = purchaseVolume(row.priceMinor, budgetMinor);
  const paymentMinor = Math.round(amountMinor * row.priceMinor / 100);
  const terms = row.terms;
  if (terms) {
    if (paymentMinor < terms.minRubMinor || paymentMinor > terms.maxRubMinor || amountMinor > terms.stockMinor) return null;
  } else if (row !== fallbackOffer && budgetMinor !== controlBudget) return null;
  return {
    ...row, mode, amountMinor, paymentMinor, budgetMinor,
    amount: fixed.format(amountMinor / 100), price: fixed.format(row.priceMinor / 100),
    budget: number.format(budgetMinor / 100),
  };
}

function priceOffers(budget, mode) {
  const offers = examples.map(row => priceOffer(row, budget, mode)).filter(Boolean);
  return offers.length || mode !== 'complete' ? offers : [priceOffer(fallbackOffer, budget, mode)];
}

function supportsDemoPurchase(parameters) {
  return parameters.sender === 'alfa' && !parameters.conditions?.length;
}

export function getUsdtOffers(parameters, mode = 'complete') {
  if (mode !== 'complete' && mode !== 'partial') return {
    status: 'unavailable', offers: [], message: 'Нет подключённого источника актуальных объявлений для выбранных условий.',
  };
  const budget = parseRubBudget(parameters);
  if (budget !== null && budget < minimumPurchaseBudget) return {
    status: 'empty', offers: [], message: 'Минимальный бюджет на покупку USDT — ' + rubles(minimumPurchaseBudget) + '.',
  };
  const offers = budget !== null && supportsDemoPurchase(parameters) ? priceOffers(budget, mode) : [];
  return offers.length ? { status: 'ready', offers, message: '' } : {
    status: 'empty', offers, message: 'Подходящих объявлений нет. Попробуйте изменить банк отправителя или бюджет.',
  };
}

function quoteCash(offer) {
  if (offer.mode !== 'complete' && (offer.id !== atlasId || offer.budgetMinor === controlBudget)) return null;
  if (offer.budgetMinor !== controlBudget) {
    // The archived demo supplies a total, so scale it by the selected purchase volume.
    return { amountMinor: Math.round(archiveAmountMinor * offer.amountMinor / archiveVolumeMinor) };
  }
  const deductedMinor = 766;
  const receivedMinor = offer.amountMinor - deductedMinor;
  const rateTetri = 256;
  return { amountMinor: Math.round(receivedMinor * rateTetri / 100), deductedMinor, receivedMinor, rateTetri };
}

export function getUsdtCashPreview(parameters, mode) {
  const { offers, message } = getUsdtOffers(parameters, mode);
  const offer = offers[0];
  if (!offer) return { amountMinor: null, reason: message };
  const quote = quoteCash(offer);
  return { amountMinor: quote?.amountMinor ?? null, reason: quote ? '' : noQuote };
}

export function getUsdtTargetQuote(parameters, target, mode = 'complete') {
  if (!supportsDemoPurchase(parameters) || (mode !== 'complete' && mode !== 'partial')) return null;
  // Invert the rounded proportional payout in hundredths of USDT.
  const targetVolume = Math.ceil((target - 0.5) * archiveVolumeMinor / archiveAmountMinor);
  const rows = mode === 'complete' ? [...examples.filter(row => row.terms), fallbackOffer] : [atlas];
  const proportionalBudgets = rows.map(row => {
    const minimumVolume = row.terms ? Math.ceil((row.terms.minRubMinor * 100 - 50) / row.priceMinor) : 0;
    const budget = rublesForReceipt(Math.max(targetVolume, minimumVolume), 100, row.priceMinor);
    return budget === null ? null : Math.max(minimumPurchaseBudget, budget);
  });
  // The fixed example has a different quote. Include the first budget after it.
  const budgets = [...new Set([...proportionalBudgets, controlBudget, controlBudget + 1])]
    .filter(value => value !== null).sort((a, b) => a - b);
  for (const budget of budgets) {
    const offer = priceOffers(budget, mode)[0];
    if (offer && quoteCash(offer)?.amountMinor >= target) return offer;
  }
  return null;
}

function termsGroups(offer) {
  const terms = offer.terms;
  const limits = terms
    ? number.format(terms.minRubMinor / 100) + '–' + rubles(terms.maxRubMinor)
    : offer.id === fallbackOffer.id ? 'Бюджет от ' + rubles(minimumPurchaseBudget) : 'Не указаны';
  return [
    { title: 'Покупка на ' + rubles(offer.budgetMinor), rows: [
      ['К покупке', usdt(offer.amountMinor)], ['Цена за 1 USDT', offer.price + ' RUB'],
      ['Лимит одной сделки', limits],
      ...(offer.id === fallbackOffer.id ? [] : [['Доступно у продавца', terms ? usdt(terms.stockMinor) : 'Не указано']]),
    ] },
    { title: 'Оплата', rows: [
      ['Способ', terms?.payment ?? 'Из Альфа-Банка'], ['Срок оплаты', terms?.paymentTime ?? 'Не указан'],
      ['Комиссия за оплату', '0 RUB'],
    ] },
  ];
}

function cashDetails(offer) {
  const quote = quoteCash(offer);
  const amount = quote ? fixed.format(quote.amountMinor / 100) : null;
  const exchangeRows = quote && quote.rateTetri == null ? [
    ['Основание суммы выдачи', 'Учебная оценка по объёму покупки USDT'],
  ] : [
    ['Вывод и передача', quote?.deductedMinor == null ? 'Требует уточнения' : '−' + usdt(quote.deductedMinor)],
    ['Поступит в Gaus', quote?.receivedMinor == null ? 'Требует уточнения' : usdt(quote.receivedMinor)],
    ['Курс за 1 USDT', quote?.rateTetri == null ? 'По запросу' : fixed.format(quote.rateTetri / 100) + ' GEL'],
  ];
  return {
    amount, amountMinor: quote?.amountMinor ?? null, resultLabel: 'К выдаче наличными',
    timing: quote ? archiveCash.duration : 'Срок выдачи уточняется',
    reason: quote ? '' : noQuote, provider: 'Gaus', subtitle: 'Наличные в Тбилиси',
    providerUrl: 'https://gauscrypto.com/buy-sell-usdt', exchangeRows,
    receipt: [
      ['Согласуйте обмен с Gaus', 'Уточните у менеджера курс на ваш объём, сеть, офис и время визита.'],
      ['Передайте USDT с личного кошелька', 'Выведите USDT на свой кошелёк. Сверьте с менеджером адрес и сеть перед отправкой в Gaus.'],
      ['Получите лари в офисе', 'Возьмите удостоверение личности. Адрес офиса Ваке — проспект Ильи Чавчавадзе, 33E.'],
    ],
    preparation: [
      ['Личный кошелёк для USDT', 'Проверьте, что кошелёк поддерживает сеть, которую вы согласуете с Gaus.'],
      ['Удостоверение личности', 'Возьмите документ в офис Gaus. Менеджер проверит его перед обменом.'],
    ],
  };
}

// Separate fixture for a GEL bank payout. Amounts use hundredths of USDT and tetri.
const demoAccountQuote = { transferFeeMinor: 100, rateTetri: 254, payoutFeeTetri: 200, bankFeeTetri: 0 };

function accountDetails(offer, parameters) {
  const bank = banks.find(entry => entry.id === parameters.bank);
  const supported = bank?.id === 'tbc';
  const bankName = bank?.label ?? 'выбранном банке';
  const filled = offer.mode === 'complete' && Boolean(bank);
  const { transferFeeMinor, rateTetri, payoutFeeTetri, bankFeeTetri } = demoAccountQuote;
  const exchangeMinor = offer.amountMinor - transferFeeMinor;
  const grossTetri = Math.round(exchangeMinor * rateTetri / 100);
  const amountMinor = filled ? grossTetri - payoutFeeTetri - bankFeeTetri : null;
  const gel = tetri => number.format(tetri / 100) + ' GEL';
  return {
    amount: filled ? fixed.format(amountMinor / 100) : null, amountMinor, resultLabel: 'К зачислению на счёт',
    timing: filled ? 'До 1 рабочего дня' : 'Срок зачисления уточняется',
    reason: filled ? '' : supported
      ? 'Нужны котировка GeCrypto для выплаты в GEL и условия входящего перевода в TBC.'
      : 'Для выбранного банка требуется подтверждение зачисления от обменника.',
    provider: supported ? 'GeCrypto' : filled ? 'Безналичный обмен' : 'Обменник уточняется',
    subtitle: 'На свой банковский счёт',
    providerUrl: supported ? 'https://gecrypto.com/' : null,
    exchangeRows: filled ? [
      ['Счёт получателя', bankName], ['Вывод и передача', '−' + usdt(transferFeeMinor)],
      ['К обмену', usdt(exchangeMinor)], ['Курс за 1 USDT', gel(rateTetri)],
      ['До комиссий', gel(grossTetri)], ['Комиссия за выплату', gel(payoutFeeTetri)],
      ['Комиссия банка за зачисление', gel(bankFeeTetri)],
    ] : [
      ['Счёт получателя', bank?.label ?? 'Требует уточнения'], ['Курс обмена', 'По запросу'],
      ['Комиссия за зачисление', 'Не подтверждена'],
    ],
    receipt: filled ? [
      ['Укажите реквизиты своего счёта', 'В заявке на обмен выберите выплату в лари и укажите IBAN своего счёта в ' + bankName + '.'],
      ['Проверьте условия обмена', 'Сверьте сеть и сумму к зачислению в заявке перед переводом USDT.'],
      ['Проверьте поступление', 'Откройте выписку по своему счёту в GEL в ' + bankName + ' и проверьте зачисленную сумму.'],
    ] : [
      ['Согласуйте зачисление', supported
        ? 'Запросите у GeCrypto котировку на свой объём USDT с перечислением лари на ваш счёт в TBC.'
        : 'Уточните у обменника, доступна ли выплата в ' + bankName + '.'],
      ['Проверьте условия перевода', 'Согласуйте сеть, реквизиты счёта, комиссии и срок зачисления.'],
      ['Проверьте поступление', 'После перевода проверьте доступный остаток в GEL на своём счёте.'],
    ],
    preparation: filled ? [
      ['Счёт в ' + bankName, 'Подготовьте IBAN своего счёта в лари и имя владельца, как оно указано в банке.'],
      ['Удостоверение личности', 'Подготовьте документ для проверки личности в обменном сервисе.'],
      ['Кошелёк с USDT', 'Проверьте, что кошелёк поддерживает сеть из заявки на обмен.'],
    ] : [
      ['Реквизиты собственного счёта', 'Подготовьте реквизиты своего счёта в GEL и уточните требования банка к входящему переводу.'],
      ['Документы для проверки', 'Уточните у обменника перечень документов для идентификации и подтверждения происхождения средств.'],
    ],
  };
}

export function getUsdtDetail(offer, form, parameters) {
  const branch = form === 'account' ? accountDetails(offer, parameters) : cashDetails(offer);
  return {
    ...branch, termsGroups: termsGroups(offer), sellerTerms: offer.id === fallbackOffer.id
      ? 'Учебный пример для выбранного бюджета.' : offer.terms?.sellerTerms ?? null,
    purchaseRows: [
      ['Бюджет', rubles(offer.budgetMinor)], ['Цена за 1 USDT', offer.price + ' RUB'],
      ['Комиссия за оплату', '0 RUB'], ['Платёж продавцу', rubles(offer.paymentMinor)],
      ['Остаток бюджета', rubles(offer.budgetMinor - offer.paymentMinor)], ['Купите', usdt(offer.amountMinor)],
    ],
    receipt: [
      ['Купите USDT за рубли', 'По выбранному объявлению ' + offer.seller + ' вы получите ' + usdt(offer.amountMinor) + ' на ' + offer.platform + '.'],
      ...branch.receipt,
    ],
    preparation: [
      offer.terms ? ['Рублёвый счёт на своё имя', offer.seller + ' принимает оплату через СБП со счёта в Альфа-Банке.']
        : ['Способ оплаты', 'Уточните реквизиты и дополнительные требования продавца в выбранном объявлении.'],
      ...branch.preparation,
    ],
  };
}
