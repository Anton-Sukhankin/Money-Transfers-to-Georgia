import { compare, parseBudget } from '../../model.mjs';

export const bankMarks = {
  bog: new URL('./bank-marks/bog.svg', import.meta.url).href,
  tbc: new URL('./bank-marks/tbc.svg', import.meta.url).href,
  credo: new URL('./bank-marks/credo.png', import.meta.url).href,
  liberty: new URL('./bank-marks/liberty.png', import.meta.url).href,
  basis: new URL('./bank-marks/basis.svg', import.meta.url).href,
};

// Fixed amounts from the archived 150,000 ₽ comparison, as shown on the TBC artboard.
export const archiveRoutes = [
  { id: 'usdt', method: 'USDT через P2P и обменник', received: '4 646,14', lossPercent: '1,8', duration: '30–90 минут' },
  { id: 'interbank', method: 'Рублёвый межбанк на корсчёт', received: '4 631,94', lossPercent: '2,1', duration: '1–3 рабочих дня' },
  { id: 'agent', method: 'Платёжный агент', received: '4 579,90', lossPercent: '3,2' },
  { id: 'korona', method: 'Золотая Корона', received: '4 570,44', lossPercent: '3,4', condition: 'На счёт TBC', duration: '15–60 минут' },
  { id: 'iban', method: 'По номеру карты или IBAN', received: '4 488,61', lossPercent: '5,13', duration: '15 минут – 4 часа', timingNote: 'В примере — выборочные задержки' },
];

export function comparisonForExample(params, example) {
  const comparison = compare(params);
  if (example === 'tbc' && params.bank === 'tbc' && parseBudget(params.budget) === 15000000 && !params.conditions.length) {
    return { ...comparison, results: archiveRoutes };
  }
  return comparison;
}

// Content of the four route variants shown alongside Korona on the design canvas.
export const archiveDetails = {
  usdt: {
    description: 'Получение наличных через обменник', loss: '85,16', rating: '95', duration: '30–90 минут',
    otherBanks: 'Bank of Georgia, Credo Bank, Liberty Bank, BasisBank',
    receipt: [
      ['В обменнике', 'В исходном примере обменник выдаёт наличные после обмена USDT.'],
      ['Если деньги нужны на счёте', 'Внесение наличных в банк — отдельный шаг. Условия внесения нужно уточнить в банке.'],
    ],
    preparation: [
      'Уточните у обменника валюту, сумму и место выдачи.',
      'Если планируете внести наличные в банк, заранее уточните правила пополнения своего счёта.',
    ],
  },
  interbank: {
    description: 'Зачисление на собственный счёт', loss: '99,36', rating: '92', duration: '1–3 рабочих дня',
    otherBanks: 'Bank of Georgia, Credo Bank',
    receipt: [
      ['На свой счёт в TBC Bank', 'В исходном примере рубли поступают на собственный счёт получателя.'],
      ['Обмен после зачисления', 'Показанная сумма в лари — ориентир из примера. Условия обмена уточните в банке.'],
    ],
    preparation: [
      'Подготовьте реквизиты собственного рублёвого счёта и актуальные инструкции банка для входящего перевода.',
      'Сверьте назначение платежа для маршрута в TBC. Для Credo в источнике описан другой маршрут.',
    ],
  },
  agent: {
    description: 'Через агента и местного партнёра', loss: '151,40', rating: '89', duration: '15–45 минут',
    otherBanks: 'Bank of Georgia, Credo Bank, Liberty Bank, BasisBank',
    receipt: [
      ['Через местного партнёра', 'В исходном примере получатель получает перевод от местного партнёра агента.'],
      ['До отправки', 'Уточните у агента способ зачисления, валюту и итоговую сумму.'],
    ],
    preparation: [
      'Согласуйте с агентом сумму, валюту и способ получения.',
      'Уточните, какие реквизиты потребуются для согласованного зачисления.',
    ],
  },
  iban: {
    description: 'Два способа указать реквизиты получателя', loss: '242,69', rating: '78', duration: '15 минут – 4 часа',
    otherBanks: 'Bank of Georgia, Credo Bank, Liberty Bank, BasisBank',
    receipt: [
      ['По номеру карты', 'Проверьте у отправляющего сервиса, поддерживает ли он карту получателя.'],
      ['По IBAN', 'Проверьте поддержку счёта в TBC и валюту зачисления. Условия перевода по карте могут отличаться.'],
    ],
    preparation: [
      'Для перевода на карту уточните у сервиса поддержку карты и требуемые реквизиты.',
      'Для перевода на счёт возьмите IBAN из реквизитов получателя. Сверьте у сервиса имя получателя и валюту перевода.',
    ],
  },
};
