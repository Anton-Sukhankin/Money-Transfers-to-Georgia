import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { BankMark, PaperButton, PaperHeader, PaperScreen } from './base.jsx';
import { PickerDialog, PickerTools } from './PickerDialog.jsx';
import { animatePresetAmount, stopPresetAmountMotion } from './motion.js';
import { banks as supportedBanks } from '../../shared/banks.mjs';
import { senders } from '../../app/playgrounds/results-variants/banks.mjs';
import { comparisonParametersDescription, entryDescription, entryTitle } from '../../shared/comparison-copy.mjs';
import { screenScroller } from '../../shared/screen-scroll.mjs';
import geFlag from '../flag-ge.svg';
import lariArt from '../../app/playgrounds/results/state-art/lari-budget.png';
import './entry.css';

const startRubPresets = [15000, 30000, 50000];
const rubPresets = [30000, 100000, 150000, 350000];
const gelPresets = [500, 1000, 3000, 5000];
const money = new Intl.NumberFormat('ru-RU');
const amountGroupSpaces = /[ \u00a0\u202f]/g;
const amountGroupSpace = '\u00a0';
const illustratedBanks = [
  ...supportedBanks.filter(bank => bank.id === 'tbc'),
  ...supportedBanks.filter(bank => bank.id !== 'tbc'),
];

const bankFields = {
  sender: {
    label: 'Банк отправителя', placeholder: 'Выберите российский банк', title: 'Выбор российского банка',
    description: 'Выберите банк, с которого отправите рубли', banks: senders,
  },
  recipient: {
    label: 'Банк в Грузии', placeholder: 'Выберите банк в Грузии', title: 'Выбор банка в Грузии',
    description: 'Выберите банк для получения лари', banks: illustratedBanks,
  },
};

function FieldChevron() {
  return <svg className="pe-field-chevron" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <path d="m8 5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function groupTypedAmount(value) {
  const parts = /^(\d[\d \u00a0\u202f]*)([,.]\d*)?$/.exec(value);
  if (!parts) return value;
  const digits = parts[1].replace(amountGroupSpaces, '');
  return digits.replace(/\B(?=(?:\d{3})+$)/g, amountGroupSpace) + (parts[2] ?? '');
}

function amountCaret(value, formatted, position) {
  const characters = value.slice(0, position).replace(amountGroupSpaces, '').length;
  let offset = 0;
  for (let count = 0; count < characters && offset < formatted.length; offset++) {
    if (formatted[offset] !== amountGroupSpace) count++;
  }
  return offset;
}

function skipAmountGroupSpace(event) {
  if (event.key !== 'Backspace' && event.key !== 'Delete') return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return;
  const input = event.currentTarget;
  const { value, selectionStart, selectionEnd } = input;
  if (selectionStart !== selectionEnd) return;
  const backward = event.key === 'Backspace';
  if (value[backward ? selectionStart - 1 : selectionStart] !== amountGroupSpace) return;
  const afterSpace = selectionStart + (backward ? -1 : 1);
  input.setSelectionRange(afterSpace, afterSpace);
}

export function BudgetField({ amount, currency = 'RUB', onAmount, onCurrency, error, amountRef, currencyRef, variant, receiveTarget = false }) {
  const fieldId = useId();
  const receiving = currency === 'GEL';
  const entry = variant === 'entry';
  const unavailable = receiving && !receiveTarget;
  const floatingLabel = entry && !unavailable;
  const label = receiving ? 'Сумма к получению' : 'Сумма перевода';
  const placeholder = unavailable ? '—' : floatingLabel ? label : 'Введите сумму';
  return <div className="pe-budget" data-block="parameters.budget" data-layout={floatingLabel ? 'entry' : undefined}>
    {!floatingLabel && <label htmlFor={fieldId}>{label}</label>}
    <div className="pe-input-box" data-disabled={unavailable || undefined} data-error={!!error || undefined}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.querySelector('input').focus(); }}>
      {floatingLabel && <label htmlFor={fieldId} className="pe-float-label">{label}</label>}
      <input ref={amountRef} id={fieldId} type="text" inputMode="decimal" autoComplete="off"
        value={unavailable ? '' : amount ?? ''} onKeyDown={skipAmountGroupSpace} onChange={event => {
          const input = event.currentTarget;
          const { value, selectionStart, selectionEnd, selectionDirection } = input;
          stopPresetAmountMotion(input);
          const formatted = event.nativeEvent.isComposing ? value : groupTypedAmount(value);
          if (formatted !== value) {
            const start = amountCaret(value, formatted, selectionStart);
            const end = amountCaret(value, formatted, selectionEnd);
            const forward = event.nativeEvent.inputType === 'deleteContentForward';
            const skipSpace = forward && start === end && formatted[end] === amountGroupSpace;
            input.value = formatted;
            input.setSelectionRange(start + Number(skipSpace), end + Number(skipSpace), selectionDirection);
          }
          onAmount(formatted);
        }}
        disabled={unavailable} placeholder={placeholder} aria-invalid={!!error || undefined}
        aria-describedby={[fieldId + '-currency', error && fieldId + '-error'].filter(Boolean).join(' ')} />
      <button type="button" className="pe-currency-toggle" data-layout={entry ? 'entry' : undefined} ref={currencyRef} onClick={onCurrency}
        aria-label={'Выбрать валюту, сейчас ' + currency}>
        <span className={'pe-flag ' + (receiving ? 'pe-flag-ge' : 'pe-flag-ru')} aria-hidden="true">
          {receiving && <img src={geFlag} alt="" />}
        </span>
        <span className="pe-currency-code" id={fieldId + '-currency'}>{currency}</span><FieldChevron />
      </button>
    </div>
    {error && <p id={fieldId + '-error'} role="alert" className="pe-field-error">
      <span aria-hidden="true">×</span>{error}
    </p>}
  </div>;
}

export function QuickAmounts({ amount, currency = 'RUB', variant = 'compact', onSelect, amountRef, receiveTarget = false,
  extended = false }) {
  const receiving = currency === 'GEL';
  const unavailable = receiving && !receiveTarget;
  const entry = variant === 'entry' && !unavailable;
  const presets = receiving ? gelPresets : rubPresets;
  const visiblePresets = entry && !extended
    ? (receiving ? gelPresets.slice(0, 3) : startRubPresets)
    : presets;
  const current = Number(String(amount).replace(/\s/g, '').replace(',', '.'));
  return <div className="pe-presets" data-layout={entry ? 'entry' : undefined}
    data-wide-labels={visiblePresets.some(value => value >= 100_000) || undefined} role="group" aria-label="Быстрые суммы">
    {visiblePresets.map(preset => {
      const selected = !unavailable && current === preset;
      const formatted = money.format(preset);
      return <button key={preset} type="button" disabled={unavailable} aria-pressed={selected}
        onClick={event => {
          const input = amountRef?.current;
          if (selected) {
            stopPresetAmountMotion(input);
            if (input?.matches(':focus')) event.currentTarget.focus({ preventScroll: true });
          } else {
            animatePresetAmount(input);
          }
          onSelect(selected ? '' : formatted);
        }}>
        {formatted} {receiving ? '₾' : '₽'}
      </button>;
    })}
  </div>;
}

export function PaperBankField({ kind = 'recipient', bank, onClick, buttonRef, variant }) {
  const field = bankFields[kind];
  const current = typeof bank === 'string' ? field.banks.find(item => item.id === bank) : bank;
  const labelId = useId();
  const entry = variant === 'entry';
  const valueId = labelId + '-value';
  const labelledBy = entry && !current ? labelId : labelId + ' ' + valueId;
  return <div className="pe-bank-field" data-layout={entry ? 'entry' : undefined}
    data-block={kind === 'sender' ? 'parameters.senderBank' : 'parameters.bank'}>
    {!entry && <span id={labelId}>{field.label}</span>}
    <button type="button" ref={buttonRef} onClick={onClick} aria-labelledby={labelledBy}>
      {entry ? <span className="pe-bank-copy" data-filled={current ? '' : undefined}>
        <span id={labelId} className="pe-float-label">{field.label}</span>
        <span className="pe-bank-choice" id={valueId}>
          {current && <><BankMark bank={current} />{current.label}</>}
        </span>
      </span> : <>
        {current && <BankMark bank={current} />}
        <span id={valueId} data-placeholder={!current || undefined}>{current?.label || field.placeholder}</span>
      </>}
      <FieldChevron />
    </button>
  </div>;
}

export function BankList({ selected, onSelect, kind = 'recipient', banks = bankFields[kind].banks, hideLegend = false }) {
  return <fieldset className="pe-banks" data-country={kind}>
    <legend className={hideLegend ? 'pe-visually-hidden' : undefined}>{kind === 'sender' ? 'Банк отправителя' : 'Банк получения'}</legend>
    {banks.map(bank => <button type="button" className="pe-bank" key={bank.id} onClick={() => onSelect(bank.id)}
      aria-pressed={bank.id === selected}>
      <BankMark bank={bank} />
      <span>{bank.label}</span>
      <span className="pe-choice-indicator" aria-hidden="true" />
    </button>)}
  </fieldset>;
}

export function PaperBankPicker({ kind = 'recipient', selected, banks = bankFields[kind].banks, onConfirm, onClose, modal = false }) {
  const [query, setQuery] = useState('');
  const headingRef = useRef(null);
  const visible = banks.filter(bank => bank.label.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));
  const field = bankFields[kind];
  useLayoutEffect(() => { if (!modal) headingRef.current?.focus({ preventScroll: true }); }, [modal]);
  function content(finish) {
    const heading = <PickerTools headingRef={headingRef} title={field.title} description={field.description}
      onClose={() => finish(onClose)} searchLabel="Поиск по названию" query={query} onQuery={setQuery} />;
    return <PaperScreen className="pe-bank-picker" pinnedHeader={heading} onKeyDown={event => {
      if (!modal && event.key === 'Escape') { event.stopPropagation(); onClose(); }
    }}>
      <BankList kind={kind} banks={visible} selected={selected} onSelect={id => finish(() => onConfirm(id))} hideLegend />
      {visible.length === 0 && <p role="status" className="pe-no-banks">Банк не найден</p>}
    </PaperScreen>;
  }
  return modal ? <PickerDialog title={field.title} onClose={onClose}>{content}</PickerDialog> : content(action => action());
}

export function ConditionSwitch({ label, description, checked, onChange }) {
  const id = useId();
  return <label className="pe-condition">
    <span className="pe-condition-copy"><span id={id}>{label}</span>
      {description && <span className="pe-description" id={id + '-note'}>{description}</span>}
    </span>
    <input type="checkbox" role="switch" checked={checked} aria-labelledby={id}
      aria-describedby={description ? id + '-note' : undefined} onChange={event => onChange(event.target.checked)} />
  </label>;
}

export function CurrencyList({ currency = 'RUB', onSelect, inAmountEditor = false, sendingOnly = false, receiveTarget = false }) {
  return <div className="pe-currency-list" role="group" aria-label="Валюта суммы">
    {(sendingOnly ? ['RUB'] : ['RUB', 'GEL']).map(code => {
      const rub = code === 'RUB';
      const unavailable = !rub && !receiveTarget;
      const notes = [];
      if (currency === code && (rub || inAmountEditor || receiveTarget)) notes.push('Выбрано');
      if (unavailable) notes.push('Расчёт пока недоступен');
      const note = notes.join(' · ');
      return <button type="button" className="pe-currency-row" key={code} onClick={() => onSelect(code)}
        aria-pressed={currency === code}>
        <span className="pe-currency-symbol" aria-hidden="true">{rub ? '₽' : '₾'}</span>
        <span className="pe-currency-copy">{rub ? 'Отправить рубли' : 'Получить лари'}
          {note && <small>{note}</small>}
        </span>
        {unavailable && <svg className="pe-alert-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" /><path d="M12 7.75v5.25" /><circle cx="12" cy="16" r=".5" />
        </svg>}
        <span className="pe-choice-indicator" aria-hidden="true" />
      </button>;
    })}
  </div>;
}

export function LariUnavailable({ onCurrency, buttonRef }) {
  return <section className="pe-lari">
    <img width="144" height="144" src={lariArt} alt="" />
    <div className="pe-lari-copy">
      <h2>Расчёт в лари пока недоступен</h2>
      <p>Укажите бюджет в рублях, чтобы сравнить переводы</p>
    </div>
    <button type="button" ref={buttonRef} onClick={onCurrency}>Выбрать валюту</button>
  </section>;
}

export function PaperEntry({ value, onChange, onCompare, onBack, error = '', editor = false,
  subscriptionLimit, banks, sendingOnly = false, canCompare = true, receiveTarget = false }) {
  const formId = useId();
  const [picker, setPicker] = useState(null);
  const currencyRef = useRef(null);
  const lariButtonRef = useRef(null);
  const senderRef = useRef(null);
  const recipientRef = useRef(null);
  const amountRef = useRef(null);
  const headingRef = useRef(null);
  const restore = useRef(null);
  const currencyDrafts = useRef({});
  const currency = value.currency ?? 'RUB';
  const unavailable = currency === 'GEL' && !receiveTarget;
  const entry = !editor && !unavailable;
  const formRef = useRef(null);
  useLayoutEffect(() => {
    if (!entry) return;
    const form = formRef.current;
    const body = form.parentElement;
    const screen = body.closest('.paper-screen');
    const fields = form.querySelector('.pe-entry-fields');
    const conditions = form.querySelector('.pe-conditions');
    function alignFields() {
      const screenBox = screen.getBoundingClientRect();
      if (!screenBox.height || !screen.offsetHeight) return;
      const scale = screenBox.height / screen.offsetHeight;
      const start = (body.getBoundingClientRect().top - screenBox.top) / scale;
      const clearance = parseFloat(getComputedStyle(body).paddingTop);
      const gap = parseFloat(getComputedStyle(form).rowGap);
      const ideal = (screen.offsetHeight - fields.offsetHeight) / 2 - start - clearance;
      const available = body.clientHeight - clearance - fields.offsetHeight - conditions.offsetHeight - 2 * gap;
      // Lift the whole field group from its fitted position, up to the header clearance.
      form.style.paddingTop = Math.max(0, Math.min(ideal, available) - 32) + 'px';
    }
    alignFields();
    const observer = new ResizeObserver(alignFields);
    for (const element of [screen, body, fields, conditions]) observer.observe(element);
    return () => { observer.disconnect(); form.style.removeProperty('padding-top'); };
  }, [entry]);
  const fieldVariant = entry ? 'entry' : 'compact';
  const conditions = value.conditions ?? [];
  const canReset = Boolean(value.sender || value.bank || (value.budget ?? '') !== '' || conditions.length || error);
  function openPicker(source, destination = 'currency') {
    restore.current = { source, y: screenScroller(currencyRef.current?.closest('.paper-screen')).scrollTop };
    setPicker(destination);
  }
  function selectCurrency(code) {
    if (receiveTarget && code !== currency) {
      currencyDrafts.current[currency] = value.budget;
      onChange({ ...value, currency: code, budget: currencyDrafts.current[code] ?? '' });
    } else onChange({ ...value, currency: code });
    restore.current.source = 'field';
    setPicker(null);
  }
  useLayoutEffect(() => {
    if (!picker && restore.current) {
      const { source, y } = restore.current;
      const controls = { lari: lariButtonRef, field: currencyRef, sender: senderRef, recipient: recipientRef };
      controls[source].current?.focus({ preventScroll: true });
      screenScroller(currencyRef.current?.closest('.paper-screen')).scrollTop = y;
      restore.current = null;
    }
  }, [picker]);
  useEffect(() => {
    if (error && !unavailable) amountRef.current?.focus();
  }, [error, unavailable]);
  function changeCondition(id, checked) {
    const other = conditions.filter(item => item !== id);
    onChange({ ...value, conditions: checked ? [...other, id] : other });
  }
  function resetParameters() {
    stopPresetAmountMotion(amountRef.current);
    currencyDrafts.current = {};
    onChange({ ...value, sender: null, bank: null, budget: '', conditions: [] });
    const sender = senderRef.current;
    sender.focus({ preventScroll: true });
    screenScroller(sender.closest('.paper-screen')).scrollTop = 0;
  }
  let pickerView;
  if (picker === 'sender' || picker === 'recipient') {
    const fieldName = picker === 'sender' ? 'sender' : 'bank';
    pickerView = <PaperBankPicker modal key={picker} kind={picker} selected={value[fieldName]}
      banks={picker === 'recipient' ? banks : undefined} onClose={() => setPicker(null)}
      onConfirm={id => { onChange({ ...value, [fieldName]: id }); setPicker(null); }} />;
  }
  if (picker === 'currency') pickerView = <PickerDialog title="Выберите валюту" onClose={() => setPicker(null)}>
    {finish => <PaperScreen className="pe-picker"
      pinnedHeader={<PaperHeader title="Выберите валюту" headingRef={headingRef} close onBack={() => finish()} />}>
      <CurrencyList currency={currency} onSelect={code => finish(() => selectCurrency(code))} sendingOnly={sendingOnly} receiveTarget={receiveTarget} />
    </PaperScreen>}
  </PickerDialog>;
  const heading = <PaperHeader title={editor ? 'Параметры сравнения' : entryTitle}
      description={editor ? comparisonParametersDescription : entryDescription}
      close={editor} onBack={editor ? onBack : undefined} />;
  const footer = !unavailable && <footer className="pe-footer">
    <PaperButton type="submit" form={formId} disabled={!value.bank || !canCompare}>{editor ? 'Применить' : 'Сравнить варианты'}</PaperButton>
    {entry && <PaperButton className="pe-reset" data-block="parameters.reset" disabled={!canReset}
      onClick={resetParameters}>Сбросить</PaperButton>}
  </footer>;
  const fields = <>
      {!unavailable && <PaperBankField variant={fieldVariant} kind="sender" bank={value.sender} buttonRef={senderRef}
        onClick={() => openPicker('sender', 'sender')} />}
      <div className="pe-field-group">
        <BudgetField variant={editor ? 'compact' : 'entry'} amount={value.budget} currency={currency} onAmount={budget => onChange({ ...value, budget })}
          onCurrency={() => openPicker('field')} error={unavailable ? '' : error} receiveTarget={receiveTarget}
          amountRef={amountRef} currencyRef={currencyRef} />
        <QuickAmounts amount={value.budget} currency={currency} variant={fieldVariant} amountRef={amountRef} receiveTarget={receiveTarget}
          onSelect={budget => onChange({ ...value, budget })} />
      </div>
      {!unavailable && <PaperBankField variant={fieldVariant} kind="recipient" bank={banks?.find(item => item.id === value.bank) ?? value.bank}
        buttonRef={recipientRef} onClick={() => openPicker('recipient', 'recipient')} />}
  </>;
  return <><PaperScreen className={'pe-entry' + (editor ? ' pe-editor' : entry ? ' pe-entry-underline' : '')}
    footer={footer} pinnedHeader={heading}>
    <form id={formId} ref={formRef} className={editor ? 'pe-form' : 'pe-form pe-primary-fields'}
      onSubmit={event => { event.preventDefault(); if (!unavailable && value.bank && canCompare) onCompare(value); }}>
      {entry ? <div className="pe-entry-fields">{fields}</div> : fields}
      {unavailable ? <LariUnavailable onCurrency={() => openPicker('lari')} buttonRef={lariButtonRef} /> : <>
        <div className="pe-conditions" data-block="parameters.conditions">
          <ConditionSwitch label="Перевод ночью или в выходной" checked={conditions.includes('night')}
            onChange={checked => changeCondition('night', checked)} />
          <ConditionSwitch label="Есть подписка в банке отправителя" checked={conditions.includes('subscription')}
            description={subscriptionLimit == null ? undefined : 'Лимит по подписке — ' + money.format(subscriptionLimit) + ' ₽'}
            onChange={checked => changeCondition('subscription', checked)} />
        </div>
      </>}
    </form>
  </PaperScreen>{pickerView}</>;
}
