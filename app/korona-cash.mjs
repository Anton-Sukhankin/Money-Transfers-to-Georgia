import { createRoute, evaluateRoute, moneyValue, unknownValue } from './route-model.mjs';

const amountFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const formatted = amount => amountFormat.format(amount.value.minor / 100);
const locations = { label: 'Пункты выдачи в Грузии', href: 'https://koronapay.com/transfers/locations/?country=GE', stepIndex: 1 };
const pickupResearchSource = { kind: 'research', reference: 'sources/korona-alfa-tbc-2026-11-30.md', observedOn: '2026-12-01' };
const pickupDirectory = {
  city: 'Тбилиси',
  source: { ...pickupResearchSource, reference: pickupResearchSource.reference + '#tbilisi-pickup' },
  points: [
    ['AG90229', 'Центральное отделение', 'проспект Ильи Чавчавадзе, 11', [41.709057, 44.773011]],
    ['AG90228', 'Марджанишвили', 'проспект Давида Агмашенебели, 61', [41.706944, 44.799864]],
    ['AG90245', 'Дидубе', 'проспект Акакия Церетели, 117', [41.746028, 44.778311]],
    ['AG89608', 'Мтацминда', 'проспект Шота Руставели, 13', [41.699050, 44.798285]],
    ['AG91225', 'Ортачала', 'улица Вахтанга Горгасали, 41', [41.681291, 44.823787]],
  ].map(([id, branch, address, coordinates]) => {
    const parameters = new URLSearchParams({ api: '1', query: 'TBC Bank, ' + address + ', Tbilisi, Georgia' });
    return { id, bank: 'tbc', name: 'TBC Bank · ' + branch, address, coordinates,
      mapUrl: 'https://www.google.com/maps/search/?' + parameters };
  }),
};
const receiptFee = moneyValue(0, 'GEL', {
  source: pickupResearchSource,
  scope: { service: 'korona-cash-pickup', provider: 'korona', destinationCountry: 'GE' },
});

export function koronaCashOption(account, cashData) {
  const { comparison, route: accountRoute, totalDebit } = account.evaluation;
  const route = createRoute({ ...accountRoute, recipientId: null, delivery: 'cash', channel: 'cash-pickup' });
  const { quote, source = pickupResearchSource } = cashData;
  const evidence = { source, scope: { routeId: route.id, budget: comparison.budget } };
  const received = cashData.amountMinor == null
    ? unknownValue('Сумма выдачи в GEL для выбранного пункта не подтверждена.', evidence)
    : moneyValue(cashData.amountMinor, 'GEL', evidence, 'estimated');
  const verified = source.kind === 'research';
  const timingNote = verified ? 'Срок выдачи не подтверждён' : 'Срок зависит от пункта выдачи';
  const evaluation = evaluateRoute(route, comparison, {
    totalDebit, duration: unknownValue(timingNote, evidence),
    steps: [
      ...(quote ? [quote] : []),
      { id: 'pickup', operation: 'cash-pickup', operatorId: 'korona', fee: receiptFee, amountOut: received },
    ],
  });
  const costRows = [['Бюджет перевода', amountFormat.format(comparison.budget.minor / 100) + ' RUB']];
  if (quote) {
    costRows.push(['К оплате у оператора', formatted(quote.amountIn) + ' RUB'],
      ['Расчёт оператора на 30.11.2026', formatted(quote.amountOut) + ' GEL'],
      ['Комиссия оператора за отправку', formatted(quote.fee) + ' RUB']);
  }
  costRows.push(['Получение у оператора',
    receiptFee.value.minor === 0 ? 'Бесплатно' : formatted(receiptFee) + ' ' + receiptFee.value.currency]);
  if (verified) costRows.push(['Полное списание Альфа-Банком', 'Не подтверждено']);
  return {
    id: account.id, methodId: 'korona', name: account.name, evaluation,
    amount: received.value ? formatted(received) : null, amountUnknown: !received.value,
    time: timingNote,
    listTime: timingNote,
    detail: {
      subtitle: 'Выдача наличных в Грузии', pickupDirectory,
      quoteLabel: 'К выдаче наличными', resultLabel: 'К выдаче наличными', showCashTotal: true,
      costRows, resultNotice: verified
        ? 'Приём карты Альфа-Банка и сумма наличными в выбранном пункте не подтверждены.' : undefined,
      costNote: verified ? (quote
        ? 'Источник — калькулятор «Золотой Короны» от 30.11.2026. Покрытие выдачи наличными в GEL требует подтверждения.'
        : 'Для введённого бюджета котировка выдачи в GEL отсутствует.') : undefined,
      actionDescriptions: { calculation: 'Какие расходы учтены до выдачи', receipt: 'Где и как забрать наличные',
        preparation: 'Удостоверение личности и номер перевода' },
      receiptLayout: 'sequence', receiptLink: locations,
      receipt: [
        ['Проверьте готовность перевода', 'Введите номер перевода на сайте «Короны» или в приложении Korona.'],
        ['Выберите пункт в Тбилиси', 'На карте «Короны» выберите отделение. Перед визитом уточните часы работы.'],
        ['Получите лари в кассе', 'Предъявите удостоверение личности и назовите сотруднику номер перевода.'],
      ],
      steps: [
        ['Номер перевода', 'Сохраните номер, чтобы проверить статус перевода и назвать его в кассе.'],
        ['Удостоверение личности', 'Возьмите паспорт или другой документ, удостоверяющий личность. Перед визитом уточните полный перечень в отделении.'],
      ],
    },
  };
}
