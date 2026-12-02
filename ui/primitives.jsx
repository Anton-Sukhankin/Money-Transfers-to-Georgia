import React, { useId } from 'react';
import { openCurrencyPicker } from './currency-picker.js';

const paths = {
  back: 'M20 12H4m7-7-7 7 7 7', close: 'M6 6l12 12M18 6L6 18',
  next: 'M9 5l7 7-7 7', check: 'M4 12l5 5L20 6',
};

function Icon({ name }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={paths[name]} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export function Money({ value, currency, prominent = false }) {
  const label = value == null || value === '' ? 'Сумма неизвестна' : value + ' ' + currency;
  return <strong className={prominent ? 'amount' : 'number'}>{label}</strong>;
}

export function Action({ children, kind = 'primary', icon, label, type = 'button', ...props }) {
  return <button type={type} className={'action ' + kind} aria-label={label} {...props}>
    {icon && <Icon name={icon} />}{children}
  </button>;
}

export function FieldMessage({ id, error = false, emptyBudget = false, children }) {
  return children ? <p id={id} role={error ? 'alert' : undefined} className={'caption' + (error ? ' error' : '') + (emptyBudget ? ' empty-budget-error' : '')}>{error && 'Ошибка. '}{children}</p> : null;
}

export function BudgetField({ value, onChange, error, label = 'Общий бюджет', help = 'Включает расходы на перевод.', inputRef, currency = 'RUB', onCurrencyChange }) {
  const id = useId();
  const receiving = currency === 'GEL';
  return <div className="field">
    <label className="subhead" htmlFor={id}>{receiving ? 'Сумма к получению' : label}</label>
    <div className="input-shell"><input ref={inputRef} id={id} type="text" inputMode="decimal" autoComplete="off"
      disabled={receiving} value={receiving ? '' : value} onChange={e => onChange(e.target.value)} aria-invalid={Boolean(error)}
      aria-describedby={[id + '-currency', help && id + '-help', error && id + '-error'].filter(Boolean).join(' ')} />
      {onCurrencyChange ? <button className="currency-trigger" type="button" id={id + '-currency'} data-currency={currency}
        aria-label={'Выбрать валюту суммы, сейчас ' + currency} aria-haspopup="dialog"
        onClick={event => openCurrencyPicker(event.currentTarget, currency, onCurrencyChange)}>{currency}</button>
      : <span className="budget-currency" id={id + '-currency'}>
        <span className="budget-currency-flag" aria-hidden="true" />RUB
      </span>}</div>
    <FieldMessage id={id + '-help'}>{receiving ? 'Расчёт по сумме в лари пока недоступен. Выберите «Отправить рубли» в поле суммы.' : help}</FieldMessage>
    <FieldMessage id={id + '-error'} error emptyBudget={!String(value ?? '').trim()}>{error}</FieldMessage>
  </div>;
}

export function BudgetPresets({ options, selected, onSelect, label = 'Быстрые суммы' }) {
  return <div className="budget-presets" role="group" aria-label={label}>
    {options.map(option => <button key={option.value} type="button" className="budget-preset"
      aria-pressed={option.value === selected} onClick={() => onSelect(option.value)}>
      <span>{option.label}</span>
    </button>)}
  </div>;
}

export function SelectField({ label, value, placeholder = 'Выбрать', onOpen, controlRef, expanded, controls }) {
  const id = useId();
  return <div className="field"><span id={id} className="subhead">{label}</span>
    <button className="select" type="button" ref={controlRef} onClick={onOpen}
      aria-labelledby={id + ' ' + id + '-value'} aria-expanded={expanded} aria-controls={controls}>
      <span id={id + '-value'}>{value || placeholder}</span><Icon name="next" />
    </button></div>;
}

export function ChoiceRow({ children, selected, disabled, onChoose }) {
  return <button type="button" className="choice" aria-pressed={selected} disabled={disabled} onClick={onChoose}>
    <span>{children}</span>{disabled && <small className="caption">Недоступно</small>}{selected && <Icon name="check" />}
  </button>;
}

export function InfoRow({ label, value }) {
  return <div className="pair cost-row"><dt className="description">{label}</dt><dd className="number">{value ?? 'Нет данных'}</dd></div>;
}

export function InfoGroup({ title, rows }) {
  return <section className="panel stack"><h2 className="subhead">{title}</h2>
    <dl>{rows.map(row => <InfoRow key={row.id ?? row.label} {...row} />)}</dl>
  </section>;
}

export function Header({ title, onBack, close = false, headingRef }) {
  return <header className={onBack && !close ? 'header header-back' : 'header'}>
    {onBack && <Action kind="icon" icon={close ? 'close' : 'back'} label={close ? 'Закрыть' : 'Назад'} onClick={onBack} />}
    <h1 className="heading" ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
  </header>;
}
