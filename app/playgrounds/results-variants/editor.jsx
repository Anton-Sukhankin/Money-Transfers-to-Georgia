import React, { useRef, useState } from 'react';
import { BudgetField, ConditionSwitch, CurrencyList, LariUnavailable, PaperButton, PaperDialog, QuickAmounts } from 'transfer-monitor-ui';
import { comparisonParametersDescription } from '../../../shared/comparison-copy.mjs';
import { validate } from '../../model.mjs';
import { recipients, senders } from './banks.mjs';
import { Logo } from './summary.jsx';

const bankFields = {
  sender: { label: 'Банк отправителя', title: 'Выбор российского банка', description: 'Выберите банк, с которого отправите рубли', banks: senders },
  bank: { label: 'Банк получения в Грузии', title: 'Выбор банка в Грузии', description: 'Выберите банк, в котором планируете получить лари', banks: recipients },
};

function BankPicker({ field, value, onChoose, onClose }) {
  const [selected, setSelected] = useState(value);
  const [search, setSearch] = useState('');
  const matches = field.banks.filter(bank => bank.label.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')));
  return <PaperDialog title={field.title} description={field.description} onDismiss={onClose}>
    <div className="rv-search"><input type="search" aria-label="Поиск по названию банка"
      placeholder="Поиск по названию" value={search} onChange={event => setSearch(event.target.value)}
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }} /></div>
    <div className="rv-dialog-scroll"><fieldset className="rv-options">
      <legend className="pr-visually-hidden">{field.title}</legend>
      {matches.map(bank => <label key={bank.id} className="pe-bank" data-selected={bank.id === selected || undefined}>
        <Logo bank={bank} /><span>{bank.label}</span>
        <input type="radio" name="bank-choice" checked={bank.id === selected} onChange={() => setSelected(bank.id)} />
      </label>)}
      {!matches.length && <p role="status">Банки не найдены</p>}
    </fieldset></div>
    <footer className="rv-footer"><PaperButton disabled={!matches.some(bank => bank.id === selected)}
      onClick={() => onChoose(selected)}>Выбрать</PaperButton></footer>
  </PaperDialog>;
}

export function Editor({ parameters, initialPage, onClose, onApply }) {
  const [draft, setDraft] = useState(parameters);
  const [picker, setPicker] = useState('');
  const [currency, setCurrency] = useState('RUB');
  const [error, setError] = useState('');
  const input = useRef(null);
  const update = (key, value) => setDraft(old => ({ ...old, [key]: value }));
  function bankField(key) {
    const field = bankFields[key];
    const bank = field.banks.find(item => item.id === draft[key]);
    return <div className="rv-field"><span id={'label-' + key}>{field.label}</span>
      <button type="button" aria-haspopup="dialog" aria-labelledby={'label-' + key + ' value-' + key} onClick={() => setPicker(key)}>
        <Logo bank={bank} /><strong id={'value-' + key}>{bank.label}</strong><i aria-hidden="true">›</i>
      </button></div>;
  }
  function apply(event) {
    event.preventDefault();
    if (currency !== 'RUB') return;
    const message = validate(draft);
    if (message) { setError(message); input.current?.focus(); return; }
    onApply(draft);
  }
  function amount(value) { update('budget', value); setError(''); }
  return <><PaperDialog title={initialPage ? 'Параметры перевода' : 'Параметры сравнения'}
    description={comparisonParametersDescription} onDismiss={onClose}>
    <form className="rv-dialog-scroll rv-fields" id="rv-form" onSubmit={apply}>
      {bankField('sender')}
      <div><BudgetField amount={draft.budget} currency={currency} onAmount={amount} onCurrency={() => setPicker('currency')}
        amountRef={input} error={error} /><QuickAmounts amount={draft.budget} currency={currency} onSelect={amount} /></div>
      {currency === 'GEL' ? <LariUnavailable onCurrency={() => setPicker('currency')} /> : <>
        {bankField('bank')}
        <div className="pe-conditions">{[['night', 'Перевод ночью или в выходной'], ['subscription', 'Есть подписка в банке отправителя']].map(([id, label]) =>
          <ConditionSwitch key={id} label={label} checked={draft.conditions.includes(id)}
            onChange={checked => update('conditions', checked ? [...draft.conditions, id] : draft.conditions.filter(item => item !== id))} />)}</div>
      </>}
    </form>
    {currency === 'RUB' && <footer className="rv-footer"><PaperButton type="submit" form="rv-form">
      {initialPage ? 'Сравнить варианты' : 'Применить'}</PaperButton></footer>}
  </PaperDialog>
    {bankFields[picker] && <BankPicker field={bankFields[picker]} value={draft[picker]} onClose={() => setPicker('')}
      onChoose={id => { update(picker, id); setPicker(''); }} />}
    {picker === 'currency' && <PaperDialog title="Выберите валюту" onDismiss={() => setPicker('')}>
      <div className="rv-dialog-scroll"><CurrencyList currency={currency}
        onSelect={code => { setCurrency(code); setPicker(''); setError(''); }} /></div>
    </PaperDialog>}
  </>;
}
