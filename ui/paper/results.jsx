import React, { useId } from 'react';
import { BankSummary, MethodMark, PaperButton, PaperHeader, PaperScreen } from './base.jsx';
import loader from '../../app/comparison-loader.svg';
import noMatches from '../../app/playgrounds/results/state-art/no-matches.png';
import unsupported from '../../app/playgrounds/results/state-art/unsupported-conditions.png';
import calculationError from '../../app/playgrounds/results/state-art/calculation-error.png';
import './results.css';

const sortLabels = {
  amount: 'Выгоднее',
  speed: 'Быстрее',
  reliability: 'Надёжнее',
};

const stateContent = {
  empty: {
    title: 'Нет подходящих способов',
    description: 'Попробуйте изменить сумму или выбрать другой банк.',
    image: noMatches,
  },
  unsupported: {
    title: 'Для этих условий пока нет расчёта',
    description: 'Отключите дополнительные условия, чтобы сравнить способы для выбранного банка и суммы.',
    image: unsupported,
  },
  error: {
    title: 'Не удалось завершить расчёт',
    description: 'Попробуйте ещё раз. Банк, сумма и выбранные условия уже указаны.',
    image: calculationError,
  },
};

const plural = new Intl.PluralRules('ru');
const methodForms = { one: 'способ', few: 'способа', many: 'способов', other: 'способа' };
const hasValue = value => value != null && value !== '';

export function PaperSort({ value, options, onChange }) {
  const group = useId();
  if (options.length < 2) return null;

  return <div className="pr-sort" data-block="results.sort">
    <fieldset className="pr-sort-segments">
      <legend className="pr-visually-hidden">Порядок способов перевода</legend>
      {options.map(option => <label key={option}>
        <input type="radio" name={group} value={option} checked={value === option}
          onChange={() => onChange(option)} />
        <span>{sortLabels[option]}</span>
      </label>)}
    </fieldset>
    <select className="pr-sort-compact" aria-label="Порядок способов перевода" value={value}
      onChange={event => onChange(event.target.value)}>
      {options.map(option => <option key={option} value={option}>{sortLabels[option]}</option>)}
    </select>
  </div>;
}

export function PaperResultRow({ result, onOpen }) {
  const duration = result.listTime ?? result.time;
  const target = result.requiredRub != null;
  return <button type="button" className="pr-row" data-block="results.method" data-method={result.id}
    onClick={event => onOpen(result.id, event.currentTarget)}>
    <span className="pr-row-icon" aria-hidden="true"><MethodMark method={result.methodId ?? result.id} /></span>
    <span className="pr-row-name">
      <span className="pr-method-name">{result.name}</span>
      {duration && <span className="pr-row-meta">{duration}</span>}
    </span>
    <span className="pr-row-figures">
      <span className="pr-amount" data-amount-status={result.amountUnknown ? 'unknown' : result.amountEstimated ? 'estimated' : undefined}>
        {(result.amountUnknown || result.amountEstimated) && <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <circle cx="7" cy="7" r="7" fill="#f1a458" />
          <path d="M7 3.5v4 M7 10h.01" stroke="#242924" strokeWidth="1.4" strokeLinecap="round" />
        </svg>}
        {result.amountUnknown ? <span className="pr-visually-hidden">Сумма пока неизвестна</span> : <>
          <span className="pr-visually-hidden">{target ? 'Ориентировочно нужно отправить ' : result.amountEstimated ? 'Ориентировочно к получению ' : 'К получению '}</span>
          {target ? result.requiredRub : result.amount}<span className="pr-visually-hidden">{target ? ' RUB' : ' GEL'}</span>
        </>}
      </span>
      {hasValue(result.lossPercent) && <span className="pr-loss">
        <span className="pr-visually-hidden">Потери </span>{Number(String(result.lossPercent).replace(',', '.')) > 0 ? '−' : ''}{result.lossPercent} %
      </span>}
    </span>
  </button>;
}

export function PaperLossNote() {
  return <p className="pr-loss-note">
    Потери — относительно курса Нацбанка Грузии.
  </p>;
}

export function PaperResultList({ results, onOpen, target = false }) {
  return <section className="pr-list" data-block="results.list" aria-label="Список способов перевода">
    <div className="pr-legend">
      <span><strong>{results.length}</strong> {methodForms[plural.select(results.length)]}</span>
      <span>{target ? 'Нужно отправить ' : 'К получению '}<strong>{target ? 'RUB' : 'GEL'}</strong></span>
    </div>
    <ol>{results.map(result => <li key={result.id}>
      <PaperResultRow result={result} onOpen={onOpen} />
    </li>)}</ol>
    {target && <p className="pr-loss-note">Учебная оценка. Минимум сделки может дать сумму выше цели.</p>}
    {results.some(result => hasValue(result.lossPercent)) && <PaperLossNote />}
  </section>;
}

export function PaperResultsState({ state, description, onEdit, onRetry }) {
  const titleId = useId();
  if (state === 'loading') return <div className="pr-loading" role="status">
    <img src={loader} alt="" width="56" height="56" />
    <span className="pr-visually-hidden">Сравниваем варианты…</span>
  </div>;

  const content = stateContent[state];
  return <section className="pr-state" aria-labelledby={titleId}>
    <img className="pr-state-art" src={content.image} alt="" width="144" height="144" />
    <div className="pr-state-copy">
      <h2 id={titleId}>{content.title}</h2>
      <p>{description || content.description}</p>
      <div className="pr-state-actions">
        {state === 'error' && <PaperButton className="pr-state-retry" onClick={onRetry}>Повторить</PaperButton>}
        <PaperButton className="pr-state-edit" onClick={onEdit}>Изменить параметры</PaperButton>
      </div>
    </div>
  </section>;
}

export function PaperResults({ parameters, results = [], sort = 'amount', sortOptions,
  onSort, onOpen, onEdit, onBack, state = 'ready', stateDescription, onRetry }) {
  const view = state === 'ready' && results.length === 0 ? 'empty' : state;
  if (view === 'loading') return <PaperScreen className="pr-screen pr-screen-loading">
    <PaperResultsState state="loading" />
  </PaperScreen>;
  if (view !== 'ready') return <PaperScreen className="pr-screen pr-screen-state"
    pinnedHeader={<PaperHeader title="Варианты перевода" onBack={onBack} />}>
    <PaperResultsState state={view} description={stateDescription} onEdit={onEdit} onRetry={onRetry} />
  </PaperScreen>;

  const options = sortOptions ?? (onSort ? Object.keys(sortLabels) : ['amount']);
  const activeSort = options.includes(sort) ? sort : options[0];
  const multiple = results.length > 1;
  const target = parameters.currency === 'GEL';
  return <PaperScreen className="pr-screen pr-screen-ready"
    pinnedHeader={<PaperHeader title="Варианты перевода"
      description={target ? 'Сравните бюджеты в рублях' : multiple ? 'Сравните суммы и сроки' : undefined}
      onBack={onBack} />}>
    <div className="pr-ready-content">
      <BankSummary sender={parameters.sender} bank={parameters.bank} budget={parameters.budget} currency={parameters.currency} onEdit={onEdit} />
      <div className="pr-comparison">
        {multiple && onSort && <PaperSort value={activeSort} options={options} onChange={onSort} />}
        <PaperResultList results={results} onOpen={onOpen} target={target} />
      </div>
    </div>
  </PaperScreen>;
}
