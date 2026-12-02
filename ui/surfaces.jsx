import React, { useEffect, useId, useRef, useState } from 'react';
import { Action, BudgetField, ChoiceRow, Header, SelectField } from './primitives.jsx';
import { BankPicker, ExtraConditions } from './comparison.jsx';
import { comparisonParametersDescription } from '../shared/comparison-copy.mjs';

export function ActionArea({ children }) {
  return <div className="action-area">{children}</div>;
}

export function EntryForm({ children, onCompare, disabled = false }) {
  return <form className="sections" onSubmit={e => { e.preventDefault(); if (!disabled) onCompare(); }}>
    {children}<ActionArea><Action type="submit" disabled={disabled}>Сравнить варианты</Action></ActionArea>
  </form>;
}

// Mount a new editor for each editing session. The applied object stays with the caller.
export function ParameterEditor({ applied, banks, options, onCancel, onApply, getError = () => '' }) {
  const [draft, setDraft] = useState(() => ({ ...applied, conditions: [...applied.conditions] }));
  const [picking, setPicking] = useState(false);
  const [currency, setCurrency] = useState('RUB');
  const [error, setError] = useState('');
  const bankButton = useRef(null);
  const title = useRef(null);
  const field = useRef(null);
  const returning = useRef(false);
  useEffect(() => {
    if (picking) title.current?.focus();
    else if (returning.current) { bankButton.current?.focus(); returning.current = false; }
  }, [picking]);
  function leavePicker() {
    returning.current = true;
    setPicking(false);
  }
  if (picking) return <section className="full sections"><Header title="Выбор банка" onBack={leavePicker} headingRef={title} />
    <BankPicker options={banks} selected={draft.bank} onSelect={bank => {
      setDraft(prev => ({ ...prev, bank })); leavePicker();
    }} /></section>;
  return <section className="full sections"><header className="editor-heading">
    <Action kind="icon" icon="close" label="Закрыть" onClick={onCancel} />
    <div className="comparison-heading">
      <h1 className="heading">Параметры сравнения</h1><p className="description">{comparisonParametersDescription}</p>
    </div>
  </header>
    <form className="sections" onSubmit={e => {
      e.preventDefault();
      if (currency === 'GEL') return;
      const message = getError(draft);
      if (message) { setError(message); field.current?.focus(); return; }
      onApply(draft);
    }}>
      <BudgetField inputRef={field} currency={currency} onCurrencyChange={next => { setCurrency(next); setError(''); }} value={draft.budget} error={error} onChange={budget => {
        setDraft(prev => ({ ...prev, budget })); setError('');
      }} />
      <SelectField controlRef={bankButton} label="Банк получения" value={banks.find(item => item.id === draft.bank)?.label}
        onOpen={() => setPicking(true)} />
      {options.length > 0 && <ExtraConditions options={options} selected={draft.conditions}
        onChange={conditions => setDraft(prev => ({ ...prev, conditions }))} />}
      <ActionArea><Action type="submit" disabled={currency === 'GEL'}>Применить</Action><Action kind="secondary" onClick={onCancel}>Отменить</Action></ActionArea>
    </form>
  </section>;
}

export function DetailView({ onBack, children }) {
  return <section className="full sections"><Header title="Подробности" onBack={onBack} />{children}</section>;
}

export function ChoiceSheet({ open, title, options, selected, onSelect, onClose }) {
  const dialog = useRef(null);
  const id = useId();
  useEffect(() => {
    const node = dialog.current;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
    return () => { if (node.open) node.close(); };
  }, [open]);
  return <dialog className="sheet" ref={dialog} aria-labelledby={id}
    onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="stack">
      <header className="sheet-heading">
        <h2 className="subhead" id={id}>{title}</h2>
        <Action kind="icon" icon="close" label="Закрыть" onClick={onClose} />
      </header>
      {options.map(item => <ChoiceRow key={item.id} selected={selected === item.id} disabled={item.disabled}
        onChoose={() => { onSelect(item.id); onClose(); }}>{item.label}</ChoiceRow>)}
    </div>
  </dialog>;
}
