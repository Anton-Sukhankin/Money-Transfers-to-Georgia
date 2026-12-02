import React from 'react';
import { Action, ChoiceRow, InfoGroup, Money } from './primitives.jsx';
import { comparisonParametersDescription } from '../shared/comparison-copy.mjs';

export function BankPicker({ options, selected, onSelect }) {
  return <fieldset className="bank-list"><legend className="subhead">Банк получения</legend>
    <div className="stack">{options.map(bank =>
      <ChoiceRow key={bank.id} selected={bank.id === selected} disabled={bank.disabled} onChoose={() => onSelect(bank.id)}>{bank.label}</ChoiceRow>)}</div>
  </fieldset>;
}

export function ExtraConditions({ options, selected, onChange }) {
  return <details className="panel"><summary>Дополнительные условия</summary><div className="stack">
    {options.map(option => <label key={option.id} className="condition">
      <input type="checkbox" checked={selected.includes(option.id)} disabled={option.disabled}
        onChange={e => onChange(e.target.checked ? [...selected, option.id] : selected.filter(id => id !== option.id))} />
      <span>{option.label}{option.note && <small className="caption"> · {option.note}</small>}</span>
    </label>)}
  </div></details>;
}

export function AppliedSummary({ budget, bank, conditions = [], onEdit }) {
  return <section className="panel tint stack applied-summary"><header className="comparison-heading">
    <h2 className="subhead">Параметры сравнения</h2><p className="description">{comparisonParametersDescription}</p>
  </header>
    <p><Money value={budget} currency="RUB" /> · {bank}</p>
    {conditions.length > 0 && <ul className="steps">{conditions.map(text => <li key={text}>{text}</li>)}</ul>}
    <Action kind="secondary" onClick={onEdit}>Изменить параметры</Action>
  </section>;
}

export function OrderControl({ label, onChoose }) {
  return onChoose ? <Action kind="text" onClick={onChoose}>{label}</Action> : <p className="caption">{label}</p>;
}

export function ResultCard({ result, onOpen }) {
  return <article className="panel card">
    <h2 className="subhead">{result.method}</h2>
    <div className="pair"><span className="caption">К получению</span><Money value={result.received} currency="GEL" prominent /></div>
    {result.duration && <p className="description">Срок · {result.duration}</p>}
    {result.condition && <p>{result.condition}</p>}
    <Action kind="text" label={'Подробнее · ' + result.method} onClick={() => onOpen(result.id)}>Подробнее</Action>
  </article>;
}

export function ResultList({ results, onOpen }) {
  return <ul className="list" aria-label="Варианты перевода">{results.map(result =>
    <li key={result.id}><ResultCard result={result} onOpen={onOpen} /></li>)}</ul>;
}

export function DetailIntro({ result, context, continueLabel, onContinue, unavailable = 'Провайдер для продолжения ещё не определён.' }) {
  return <section className="panel tint stack detail-payout"><h2 className="subhead">{result.method}</h2>
    <div className="pair"><span className="caption">К получению</span><Money value={result.received} currency="GEL" prominent /></div>
    {context && <p className="description">{context}</p>}
    {result.duration && <p className="description">Срок · {result.duration}</p>}
    {result.condition && <p>{result.condition}</p>}
    {onContinue && continueLabel ? <Action onClick={onContinue}>{continueLabel}</Action> :
      <div className="stack"><Action disabled>{continueLabel || 'Продолжить'}</Action><p className="caption">{unavailable}</p></div>}
  </section>;
}

export function CostBreakdown({ rows }) {
  return <InfoGroup title="Расходы" rows={rows} />;
}

export function ContextSection({ title, scope, summary, detail, source }) {
  return <section className="panel stack"><h2 className="subhead">{title}</h2>
    {scope && <p className="caption">{scope}</p>}<p>{summary}</p>
    {detail && <details><summary>Пояснение условия</summary><p className="description">{detail}</p></details>}
    {source && <p className="caption">{source}</p>}
  </section>;
}

export function Preparation({ title = 'Подготовка', steps = [], template, source, unknown = 'Состав подготовки не подтверждён.' }) {
  return <section className="panel stack"><h2 className="subhead">{title}</h2>
    {steps.length > 0 && <details><summary>Шаги и документы</summary><ol className="steps">
      {steps.map(step => <li key={step.id}>{step.text}</li>)}</ol></details>}
    {template && <details><summary>Шаблон назначения</summary><p className="template">{template}</p></details>}
    {!steps.length && !template && <p>{unknown}</p>}{source && <p className="caption">{source}</p>}
  </section>;
}
