// Fixed amounts from the archived 150,000 ₽ comparison, as shown on the TBC artboard.
export const archiveRoutes = [
  { id: 'usdt', method: 'USDT через P2P и обменник', received: '4 646,14', lossPercent: '1,8', duration: '30–90 минут' },
  { id: 'interbank', method: 'Рублёвый межбанк на корсчёт', received: '4 631,94', lossPercent: '2,1', duration: '1–3 рабочих дня' },
  { id: 'agent', method: 'Платёжный агент', received: '4 579,90', lossPercent: '3,2' },
  { id: 'korona', method: 'Золотая Корона', received: '4 570,44', lossPercent: '3,4', condition: 'На счёт TBC', duration: '15–60 минут' },
  { id: 'iban', method: 'По номеру карты или IBAN', received: '4 488,61', lossPercent: '5,13', duration: '15 минут – 4 часа', timingNote: 'В примере — выборочные задержки' },
];
