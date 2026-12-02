import React, { useId, useRef, useState } from 'react';
import {
  Action, BankPicker, BudgetField, ChoiceSheet, ContextSection, CostBreakdown,
  DetailIntro, DetailView, EntryForm, ExtraConditions, ParameterEditor, Preparation, SelectField
} from 'transfer-monitor-ui/legacy';
import 'transfer-monitor-ui/legacy/styles';

export const banks = [
  { id: 'all', label: 'Все банки' }, { id: 'bog', label: 'Bank of Georgia / SOLO' },
  { id: 'tbc', label: 'TBC Bank' }, { id: 'credo', label: 'Credo Bank' },
  { id: 'liberty', label: 'Liberty Bank' }, { id: 'basis', label: 'BasisBank' }
];
export const options = [
  { id: 'time', label: 'Выходной / ночной спред' },
  { id: 'plan', label: 'Подписка РФ-банка', note: 'Лимит 50к ₽ в архивном примере' }
];
export const applied = { budget: '150 000', bank: 'all', conditions: [] };
// EX-05 supplies only the arithmetic. No provider, term or bank eligibility is implied.
export const results = [
  { id: 'a', method: 'Учебный вариант A', received: '4 410,00', condition: 'Срок не определён для учебного примера.' },
  { id: 'b', method: 'Учебный вариант B', received: '4 380,75', condition: 'Срок не определён для учебного примера.' }
];
export const costs = [
  { label: 'Общий бюджет', value: '150 000,00 RUB' },
  { label: 'Комиссия до обмена', value: '3 000,00 RUB' },
  { label: 'Сумма для обмена', value: '147 000,00 RUB' },
  { label: 'Условный курс', value: '0,030000 GEL/RUB' },
  { label: 'К получению', value: '4 410,00 GEL' }
];
export const Scope = Story => <main lang="ru" className="tm"><div className="page"><Story /></div></main>;

export function EditorExample() {
  const [params, setParams] = useState(applied);
  const [editing, setEditing] = useState(true);
  const [notice, setNotice] = useState('');
  function finish(message) { setEditing(false); setNotice(message); }
  return editing ? <ParameterEditor applied={params} banks={banks} options={options}
    getError={draft => draft.budget.trim() ? '' : 'Введите общий бюджет, чтобы применить новые параметры сравнения.'}
    onCancel={() => finish('Изменения отменены')} onApply={draft => { setParams(draft); finish('Изменения применены'); }} />
    : <div className="stack"><output>{notice} · {params.budget} RUB · {banks.find(bank => bank.id === params.bank)?.label}</output>
        <Action onClick={() => setEditing(true)}>Открыть редактор</Action></div>;
}

export function SheetExample() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('all');
  return <div className="stack"><Action onClick={() => setOpen(true)}>Выбрать банк</Action>
    <ChoiceSheet title="Банк получения" open={open} selected={value} options={banks.slice(0,3)}
      onSelect={setValue} onClose={() => setOpen(false)} />
    <output className="caption">{banks.find(x => x.id === value)?.label}</output></div>;
}

export function FormExample() {
  const [budget, setBudget] = useState(applied.budget);
  const [bank, setBank] = useState('all');
  const [picking, setPicking] = useState(false);
  const [flags, setFlags] = useState([]);
  const [message, setMessage] = useState('');
  const field = useRef(null);
  const bankButton = useRef(null);
  const bankOptions = useId();
  return <EntryForm onCompare={() => {
    if (!budget.trim()) {
      setMessage('Введите общий бюджет в рублях.');
      field.current?.focus();
    } else setMessage('Параметры переданы');
  }}>
    <h1 className="heading">Сравнение переводов</h1>
    <BudgetField inputRef={field} value={budget} onChange={value => {setBudget(value); setMessage('');}} error={!budget.trim() && message} />
    <SelectField label="Банк получения" value={banks.find(x => x.id === bank)?.label} controlRef={bankButton}
      expanded={picking} controls={bankOptions} onOpen={() => setPicking(open => !open)} />
    <div id={bankOptions} hidden={!picking}><BankPicker options={banks} selected={bank} onSelect={key => {
      setBank(key); setPicking(false); bankButton.current?.focus();
    }} /></div>
    <ExtraConditions options={options} selected={flags} onChange={setFlags} />
    {message && budget.trim() && <output>{message}</output>}
  </EntryForm>;
}

export function DetailExample() {
  const [notice, setNotice] = useState('');
  return <DetailView onBack={() => setNotice('Запрошен возврат к сравнению')}>
    {notice && <output>{notice}</output>}
    <DetailIntro result={results[0]} context="Общий бюджет 150 000 RUB · Все банки" />
    <CostBreakdown rows={costs} />
    <ContextSection title="Условия" scope="Учебный вариант A" summary="Применимость к конкретному банку не определена." source="Учебный пример EX-05" />
    <Preparation />
  </DetailView>;
}
