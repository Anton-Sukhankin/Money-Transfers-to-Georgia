import { archiveRoutes } from '../../app/playgrounds/results/tbc-example.mjs';

export function koronaAccountInstructions(bank) {
  const tbc = bank.id === 'tbc';
  return {
    receipt: [
      ['Перед отправкой', 'Проверьте возможность зачисления на свой счёт и сумму перевода.'],
      ['Зачисление на счёт',
        tbc ? 'Когда перевод появится в TBC Mobilebank, откройте его и выберите свой счёт в подходящей валюте.'
          : 'Уточните в ' + bank.label + ' порядок зачисления перевода «Золотая Корона» на свой счёт.'],
    ],
    receiptLink: tbc ? { label: 'Получение перевода в TBC', href: 'https://tbcbank.ge/en/other-products/money-transfers' }
      : { label: 'Условия получения в Грузии', href: 'https://koronapay.com/transfers/countries/georgia/' },
    steps: tbc ? [
      'Подготовьте номер перевода, имя и фамилию отправителя.',
      'Проверьте сумму, валюту и страну отправления.',
      'Убедитесь, что у вас есть доступ в TBC Mobilebank и свой счёт в валюте зачисления.',
    ] : ['Подготовьте номер перевода и проверьте валюту своего счёта.',
      'Уточните в банке, какие сведения понадобятся для зачисления.'],
    notice: 'Уточните, доступно ли зачисление этого перевода на ваш счёт в ' + bank.label + '.',
  };
}

// Approved TBC detail frames and their three dialogs, at a sending amount of 150,000 RUB.
// Amounts, method identifiers and loss percentages come from the same snapshot as the results.
const methodDetails = {
  korona: {
    subtitle: 'Зачисление на счёт TBC',
    quoteLabel: 'Расчёт «Золотой Короны»',
    time: '15–60 мин.',
    lossAmount: '160,86', reliability: '84',
    receiptPreview: 'Отправка с карты и зачисление на счёт TBC',
    preparationPreview: 'Номер перевода и данные для зачисления',
    costNote: 'Для перевода 150 000 RUB разница со справочной суммой составляет 160,86 GEL. Она уже учтена в сумме к получению.',
    ...koronaAccountInstructions({ id: 'tbc', label: 'TBC Bank' }),
  },
  usdt: {
    subtitle: 'Получение наличных через обменник',
    time: '30–90 минут',
    lossAmount: '85,16', reliability: '95',
    otherBanks: 'Bank of Georgia, Credo Bank, Liberty Bank, BasisBank',
    receiptPreview: 'Выдача наличных и пополнение счёта',
    preparationPreview: 'Валюта, сумма и место выдачи',
    costNote: 'Расчёт для 150 000 RUB. Разница с ориентиром уже учтена в сумме к получению. Размер комиссий за покупку USDT, обмен и внесение наличных неизвестен.',
    receipt: [
      ['Покупка USDT в России', 'Отправитель покупает USDT за рубли через P2P.'],
      ['Выдача наличных в Грузии', 'В офисе обменника в Тбилиси или Батуми выдают наличные GEL или USD. Уточните валюту до обмена.'],
      ['Если деньги нужны на счёте', 'Чтобы внести наличные на счёт, уточните в TBC, какие банкоматы принимают нужную валюту и есть ли комиссия за пополнение.'],
    ],
    providerCaption: 'Вы перейдёте к обменнику.',
    steps: [
      'Уточните у обменника валюту, сумму и место выдачи.',
      'Если планируете внести наличные в банк, заранее уточните правила пополнения своего счёта.',
      'Перед отправкой уточните реквизиты и лимиты перевода.',
      'Сохраните квитанцию до зачисления средств.',
    ],
    notice: 'Если вместо наличных предлагают перевод на карту, избегайте получения лари от незнакомых людей через P2P.',
  },
  interbank: {
    subtitle: 'Зачисление на собственный счёт',
    time: '1–3 рабочих дня',
    lossAmount: '99,36', reliability: '92',
    otherBanks: 'Bank of Georgia, Credo Bank',
    receiptPreview: 'Зачисление рублей и обмен в банке',
    preparationPreview: 'Реквизиты счёта и назначение платежа',
    costNote: 'Расчёт для 150 000 RUB. Разница с ориентиром уже учтена в сумме к получению. Размер отдельной комиссии за перевод неизвестен.',
    receipt: [
      ['На свой счёт в TBC Bank', 'Уточните в Альфа-Банке, доступен ли перевод через корсчёт на ваш рублёвый счёт в TBC. Для зачисления понадобятся реквизиты этого счёта.'],
      ['Обмен после зачисления', 'После зачисления обменяйте рубли на лари в банке. Перед обменом проверьте курс и сумму к получению.'],
    ],
    steps: [
      'Уточните в Альфа-Банке, принимает ли он поручения на прямой рублёвый перевод в TBC.',
      'Подготовьте реквизиты собственного рублёвого счёта и актуальные инструкции банка для входящего перевода.',
      'Сверьте назначение платежа с инструкцией TBC для прямого перевода на свой рублёвый счёт.',
    ],
    notice: 'Условия прямого перевода на свой счёт в TBC уточняют у отправляющего и принимающего банков.',
  },
  agent: {
    subtitle: 'Через агента и местного партнёра',
    time: '15–45 минут',
    lossAmount: '151,40', reliability: '89',
    otherBanks: 'Bank of Georgia, Credo Bank, Liberty Bank, BasisBank',
    receiptPreview: 'Перевод по СБП и зачисление партнёром',
    preparationPreview: 'Сумма, валюта и реквизиты',
    costNote: 'Для 150 000 RUB разница курсов уже учтена в сумме к получению. Курс округлён. Размер отдельной комиссии агента неизвестен.',
    additionalRows: [['Эффективный курс', '0,03053 GEL за 1 RUB'], ['Спред конвертации', '3,2%']],
    receipt: [
      ['Отправка рублей в России', 'Согласуйте с агентом сумму, валюту и способ зачисления в Грузии. Уточните у него реквизиты для перевода рублей по СБП.'],
      ['Зачисление в Грузии', 'Местный партнёр агента зачисляет лари или доллары. Проверьте поступление в согласованной валюте на своём счёте.'],
    ],
    providerCaption: 'Вы перейдёте к платёжному агенту.',
    steps: [
      'Согласуйте с агентом сумму, валюту и способ получения.',
      'Уточните у агента, по каким реквизитам местный партнёр зачислит деньги.',
      'Перед отправкой проверьте актуальные реквизиты и лимиты перевода.',
      'Сохраните квитанцию до зачисления денег на счёт в Грузии.',
    ],
    notice: 'Выбирайте агента со страховым депозитом и офисом. Если вместо согласованного зачисления вам предлагают получить лари на карту от незнакомого человека через P2P, откажитесь от этого варианта.',
  },
  iban: {
    subtitle: 'Два способа указать реквизиты получателя',
    time: 'от 15 минут до 4 часов',
    timingNote: 'Возможны задержки',
    lossAmount: '242,69', reliability: '78',
    otherBanks: 'Bank of Georgia, Credo Bank, Liberty Bank, BasisBank',
    receiptPreview: 'Получение по карте или IBAN, конвертация',
    preparationPreview: 'Реквизиты карты или счёта и валюта перевода',
    costNote: 'Для перевода 150 000 RUB разница со справочной суммой составляет 242,69 GEL. Она уже учтена в сумме к получению.',
    additionalRows: [['Отдельная комиссия', 'Не указана']],
    receipt: [
      ['По номеру карты', 'Проверьте у отправляющего сервиса, поддерживает ли он карту получателя.'],
      ['По IBAN', 'Уточните у сервиса, доступен ли перевод на счёт в TBC. Сверьте IBAN и валюту зачисления.'],
      ['Конвертация', 'Если сервис меняет рубли на лари, перед отправкой проверьте курс обмена и сумму, которая поступит получателю.', 'note'],
    ],
    steps: [
      'Для перевода на карту уточните у сервиса поддержку карты и требуемые реквизиты.',
      'Для перевода на счёт возьмите IBAN из реквизитов получателя. Сверьте у сервиса имя получателя и валюту перевода.',
      'Перед отправкой уточните реквизиты и лимиты перевода.',
      'Сохраните квитанцию до зачисления средств.',
    ],
    notice: 'При возврате перевода из-за разницы курсов вы можете получить меньше рублей. Уточните у сервиса условия возврата.',
  },
};

export const paperExampleItems = archiveRoutes.map(route => {
  const { time, lossAmount, reliability, receiptPreview, preparationPreview, additionalRows = [], ...detail } = methodDetails[route.id];
  return {
    id: route.id, name: route.method, amount: route.received, description: route.condition,
    lossPercent: route.lossPercent, time, listTime: route.duration ?? time, lossAmount, reliability,
    detail: {
      ...detail,
      receiptLayout: route.id === 'iban' ? 'alternatives' : 'sequence',
      actionDescriptions: {
        calculation: 'Курс, потери и сумма к получению', receipt: receiptPreview, preparation: preparationPreview,
      },
      costRows: [
        ['Справочный курс НБГ', '0,031542 GEL за 1 RUB'],
        ['По справочному курсу', '4 731,30 GEL'],
        ...additionalRows,
      ],
    },
  };
});

// Fixture orders exercise the three Paper controls for this snapshot only.
// Live quotes must supply their own supported orderings.
export const exampleOrders = {
  amount: ['usdt', 'interbank', 'agent', 'korona', 'iban'],
  speed: ['korona', 'agent', 'usdt', 'iban', 'interbank'],
  reliability: ['usdt', 'interbank', 'agent', 'korona', 'iban'],
};

export function orderedExampleItems(order) {
  return exampleOrders[order].map(id => paperExampleItems.find(item => item.id === id));
}

// Supplemental November 26 examples have their own totals. Their source
// doesn't show the NBG reference values of the earlier snapshot.
const supplemental = {
  usdt: { amount: '4 628,17', lossAmount: '84,83', rate: '0,03085', spread: '1,8%' },
  korona: { amount: '4 552,76', lossAmount: '160,24', rate: '0,03035', spread: '3,4%' },
  iban: { amount: '4 471,25', lossAmount: '241,75', rate: '0,03007', spread: '4,3%', fee: '1 300 RUB' },
};

export const paperSupplementItems = paperExampleItems.filter(item => supplemental[item.id]).map(item => {
  const sample = supplemental[item.id];
  const costRows = [
    ['Эффективный курс', sample.rate + ' GEL за 1 RUB'],
    ['Спред конвертации', sample.spread],
  ];
  if (sample.fee) costRows.push(['Комиссия банка РФ', sample.fee]);
  return {
    ...item, amount: sample.amount, lossAmount: sample.lossAmount,
    detail: { ...item.detail, costRows,
      actionDescriptions: sample.fee
        ? { ...item.detail.actionDescriptions, calculation: 'Курс, комиссия, потери и итог в лари' }
        : item.detail.actionDescriptions,
      lossLabel: sample.fee ? 'Общие потери' : 'Разница с ориентиром',
      costNote: sample.fee ? 'Расчёт для бюджета 150 000 RUB.' : 'Расчёт для бюджета 150 000 RUB. Сумма к получению уже учитывает спред.',
    },
  };
});

export function modelDetailItem(raw) {
  return {
    id: raw.id, name: raw.method, amount: raw.received, time: raw.duration, description: raw.condition,
    evaluation: raw.evaluation,
    detail: {
      subtitle: raw.condition,
      actionDescriptions: {
        calculation: 'Бюджет, комиссия, курс и сумма к получению',
        receipt: 'Условия зачисления в выбранном банке',
        preparation: raw.template ? 'Проверка реквизитов и шаблон назначения' : 'Проверка банка получения',
      },
      costRows: raw.rows.filter(row => row.label !== 'К получению').map(row => [row.label, row.value]),
      receipt: [['Условия получения', raw.context]], receiptLayout: 'sequence',
      steps: raw.steps.map(step => step.text),
      template: raw.template,
    },
  };
}
