import React, { useState } from 'react';
import { banks } from '../shared/banks.mjs';
import {
  BankList, PaperEntry, PaperScreen,
} from 'transfer-monitor-ui';
import { parseBudget, validate } from '../app/model.mjs';

export default { id: 'paper-entry', title: 'Светлая библиотека/01 Параметры' };

const sample = { budget: '', currency: 'RUB', sender: null, bank: null, conditions: [] };
const selected = { ...sample, budget: '150 000', sender: 'alfa', bank: 'tbc' };

function FormDemo({ initial = sample, initialError = '', editor = false, showSubscriptionLimit = true, receiveTarget = true }) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState('');
  return <>
    <PaperEntry value={draft} editor={editor} error={error} receiveTarget={receiveTarget}
      subscriptionLimit={showSubscriptionLimit ? 50000 : undefined}
      canCompare={Boolean(draft.sender && parseBudget(draft.budget))}
      onChange={next => { setDraft(next); setError(''); setNotice(''); }}
      onCompare={next => {
        const message = validate(next);
        setError(message);
        if (!message) setNotice('Параметры приняты. Бюджет ' + next.budget + ' ₽.');
      }}
      onBack={() => { setDraft(initial); setError(''); setNotice('Правки отменены.'); }} />
    {notice && <output role="status">{notice}</output>}
  </>;
}

export const Parameters = { name: 'Банк и сумма', render: () => <FormDemo /> };
export const BothBanks = { name: 'Подтверждены оба банка', render: () => <FormDemo initial={selected} /> };
export const Edit = { name: 'Редактор параметров', render: () => <FormDemo initial={{ ...selected, budget: '30 000' }} editor /> };
export const Empty = { name: 'Пустая сумма', render: () =>
  <FormDemo initial={{ ...selected, budget: '' }} initialError={validate({ budget: '' })} /> };
export const ReceiveLari = { name: 'Получить лари', render: () =>
  <FormDemo initial={{ ...sample, currency: 'GEL' }} /> };

export const Budget = { name: 'Поле бюджета и кнопка валюты', render: () => <FormDemo /> };
export const Presets = { name: 'Выбор и сброс быстрой суммы', render: () => <FormDemo /> };

function BanksDemo() {
  const [selected, select] = useState(null);
  return <PaperScreen><BankList selected={selected} onSelect={select} />
    {selected && <output>{banks.find(bank => bank.id === selected)?.label}</output>}
  </PaperScreen>;
}
export const BankChoices = { name: 'Выбор банка', render: () => <BanksDemo /> };

function bankPickerStory(name, label, initial) {
  return {
    name, render: () => <FormDemo initial={initial} />,
    play: async ({ canvas, userEvent }) => {
      await userEvent.click(canvas.getByRole('button', { name: label }));
    },
  };
}
export const SenderBank = bankPickerStory('Российские банки', /^Банк отправителя/, sample);
export const RecipientBank = bankPickerStory('Банки Грузии', /^Банк в Грузии/, sample);

export const Subscription = {
  name: 'Переключатель подписки',
  args: { showSubscriptionLimit: true },
  argTypes: { showSubscriptionLimit: { name: 'Показать лимит' } },
  render: args => <FormDemo {...args} />,
};

export const Currencies = {
  name: 'Список валют', render: () => <FormDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Выбрать валюту, сейчас/ }));
  },
};
export const CurrenciesLari = {
  name: 'Список валют · выбраны лари', render: () => <FormDemo initial={{ ...sample, currency: 'GEL' }} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Выбрать валюту, сейчас GEL/ }));
  },
};

export const LariState = {
  name: 'Обратный расчёт недоступен',
  render: () => <FormDemo initial={{ ...sample, currency: 'GEL' }} receiveTarget={false} />,
};
