import React, { useState } from 'react';
import { AmountEditor, EditableAmount } from 'transfer-monitor-ui';

export default {
  title: 'Светлая библиотека/Редактор суммы',
  id: 'paper-amount-editor',
  component: AmountEditor,
  parameters: { layout: 'fullscreen' },
};

function EditorExample({ initialCurrency, receiveTarget = true }) {
  const [open, setOpen] = useState(true);
  const [amount, setAmount] = useState(() => ({
    budget: initialCurrency === 'GEL' ? '3 000' : '150 000', currency: initialCurrency,
  }));
  return <div className="paper-ui" style={{ padding: 16, maxWidth: 400, margin: '0 auto' }}>
    <EditableAmount {...amount} onEdit={() => setOpen(true)} />
    {open && <AmountEditor budget={amount.budget} initialCurrency={amount.currency} receiveTarget={receiveTarget}
      onApply={(budget, currency) => { setAmount({ budget, currency }); setOpen(false); }} onClose={() => setOpen(false)} />}
  </div>;
}

export const Rubles = { name: 'Ввод суммы в рублях', render: () => <EditorExample initialCurrency="RUB" /> };
export const LariTarget = { name: 'Ввод суммы в лари', render: () => <EditorExample initialCurrency="GEL" /> };
export const Lari = { name: 'Недоступный расчёт по сумме в лари', render: () => <EditorExample initialCurrency="GEL" receiveTarget={false} /> };
export const Currency = {
  name: 'Выбор валюты из редактора',
  render: Rubles.render,
  play: async ({ canvasElement }) => {
    canvasElement.querySelector('.pe-currency-toggle').click();
  },
};
