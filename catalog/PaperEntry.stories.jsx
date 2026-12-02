import React, { useRef, useState } from 'react';
import { banks } from '../shared/banks.mjs';
import {
  BankList, BudgetField, ConditionSwitch, CurrencyList, LariUnavailable,
  PaperEntry, PaperScreen, QuickAmounts,
} from 'transfer-monitor-ui';
import { parseBudget, validate } from '../app/model.mjs';

export default { id: 'paper-entry', title: 'Светлая библиотека/01 Параметры' };

const sample = { budget: '', currency: 'RUB', sender: null, bank: null, conditions: [] };
const selected = { ...sample, budget: '150 000', sender: 'alfa', bank: 'tbc' };

function FormDemo({ initial = sample, initialError = '', editor = false }) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState('');
  return <>
    <PaperEntry value={draft} editor={editor} error={error} subscriptionLimit={50000}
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
export const Edit = { name: 'Редактор параметров', render: () => <FormDemo initial={selected} editor /> };
export const Empty = { name: 'Пустая сумма', render: () =>
  <FormDemo initial={{ ...selected, budget: '' }} initialError={validate({ budget: '' })} /> };
export const ReceiveLari = { name: 'Получить лари', render: () =>
  <FormDemo initial={{ ...sample, currency: 'GEL' }} /> };

function BudgetDemo() {
  const [amount, setAmount] = useState(sample.budget);
  const [currency, setCurrency] = useState('RUB');
  const [choose, setChoose] = useState(false);
  const amountRef = useRef(null);
  return <PaperScreen><div className="pe-field-group pe-primary-fields">
    <BudgetField variant="entry" amount={amount} currency={currency} onAmount={setAmount}
      onCurrency={() => setChoose(true)} amountRef={amountRef} />
    {choose ? <CurrencyList currency={currency} onSelect={next => { setCurrency(next); setChoose(false); }} /> :
      <QuickAmounts amount={amount} currency={currency} variant="entry" onSelect={setAmount} amountRef={amountRef} />}
  </div></PaperScreen>;
}
export const Budget = { name: 'Поле бюджета и кнопка валюты', render: () => <BudgetDemo /> };
export const Presets = { name: 'Быстрые суммы меняют поле', render: () => <BudgetDemo /> };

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
export const RecipientBank = bankPickerStory('Банки Грузии', /^Банк получения в Грузии/, sample);

function SwitchDemo({ description }) {
  const [checked, setChecked] = useState(false);
  return <PaperScreen><div className="pe-conditions"><ConditionSwitch checked={checked} onChange={setChecked}
    label="Есть подписка в банке отправителя" description={description} /></div></PaperScreen>;
}
export const Subscription = { name: 'Переключатель с пояснением и без', args: { description: 'Лимит по подписке — 50 000 ₽' },
  render: args => <SwitchDemo {...args} /> };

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

function LariDemo() {
  const [currency, setCurrency] = useState('GEL');
  const [choose, setChoose] = useState(false);
  if (!choose && currency === 'RUB') return <FormDemo initial={{ ...sample, currency }} />;
  return <PaperScreen>{choose ?
    <CurrencyList currency={currency} onSelect={next => { setCurrency(next); setChoose(false); }} /> :
    <LariUnavailable onCurrency={() => setChoose(true)} />}</PaperScreen>;
}
export const LariState = { name: 'Заглушка и возврат к рублям', render: () => <LariDemo /> };
