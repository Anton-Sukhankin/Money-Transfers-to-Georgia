import React from 'react';
import { BankMark, MethodMark, PaperDetailAction, PaperMetrics } from 'transfer-monitor-ui';
import { recipients, senders } from '../results-variants/banks.mjs';

function Value({ amount, currency }) {
  return <span className="money-value"><strong>{amount.replace(/[\u00a0\u202f]/g, ' ')}</strong><small>{currency}</small></span>;
}

function Time({ item }) {
  if (!item.time) return null;
  return <div className="timing">
    <span className="clock" aria-hidden="true" />
    <span><span className="sr-only">Срок перевода </span>{item.time}
      {item.detail.timingNote && <small>{item.detail.timingNote}</small>}</span>
  </div>;
}

function BankRoute({ parameters }) {
  const from = senders.find(bank => bank.id === parameters.sender);
  const to = recipients.find(bank => bank.id === parameters.bank);
  return <span className="bank-route">
    <span><span className="sr-only">Банк отправителя </span><BankMark bank={from} />{from.label}</span>
    <i aria-hidden="true">→</i>
    <span><span className="sr-only">Банк получения </span><BankMark bank={to} />{to.label}</span>
  </span>;
}

function TransferInput({ parameters, onOpen, banksOnly = false }) {
  return <button type="button" className="transfer-input" aria-haspopup="dialog"
    onClick={event => onOpen('edit', event.currentTarget)}>
    <span className="sr-only">Изменить параметры перевода. </span>
    <span className="input-copy">
      {!banksOnly && <><span className="field-label">Сумма перевода</span><Value amount={parameters.budget} currency="RUB" /></>}
      <BankRoute parameters={parameters} />
    </span>
    <span className="edit-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round">
        <path d="m5 15.5-.8 4.3 4.3-.8L19.2 8.3a1.5 1.5 0 0 0 0-2.1l-1.4-1.4a1.5 1.5 0 0 0-2.1 0ZM13.8 6.9l3.3 3.3" />
      </svg>
    </span>
  </button>;
}

function Actions({ types, item, onOpen }) {
  return <div className="detail-actions">
    {types.map(type => <PaperDetailAction key={type} type={type}
      description={item.detail.actionDescriptions[type]} onOpen={onOpen} />)}
  </div>;
}

export function Summary({ item, parameters, onOpen }) {
  return <>
    <section className="summary-hero" aria-label="Сумма и показатели перевода">
      <div className="hero-total">
        <span className="field-label">К получению</span>
        <Value amount={item.amount} currency="GEL" />
        <Time item={item} />
        <MethodMark method={item.id} payout className="hero-mark" />
      </div>
      <PaperMetrics {...item} />
    </section>
    <TransferInput parameters={parameters} onOpen={onOpen} />
    <Actions types={['calculation', 'receipt', 'preparation']} item={item} onOpen={onOpen} />
  </>;
}

export function Costs({ item, parameters, onOpen }) {
  return <>
    <section className="receipt-card" aria-label="Расчёт перевода">
      <TransferInput parameters={parameters} onOpen={onOpen} />
      <dl className="ledger">
        {item.detail.costRows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        <div><dt>Потери <span className="loss-rate">−{item.lossPercent} %</span></dt>
          <dd>{item.lossAmount} GEL</dd></div>
      </dl>
      <div className="ticket-fold" aria-hidden="true" />
      <div className="receipt-total"><span className="field-label">К получению</span><Value amount={item.amount} currency="GEL" /></div>
      <div className="receipt-facts"><Time item={item} /><span>Надёжность <strong>{item.reliability} %</strong></span></div>
    </section>
    <Actions types={['calculation', 'receipt', 'preparation']} item={item} onOpen={onOpen} />
  </>;
}

function RouteGuide({ item, onOpen }) {
  const { receipt, receiptLayout } = item.detail;
  const alternatives = receiptLayout === 'alternatives';
  const stops = receipt.filter(([, , type]) => type !== 'note');
  const List = alternatives ? 'ul' : 'ol';
  return <section className="route-guide">
    <h2><button className="guide-opener" type="button" aria-haspopup="dialog" onClick={event => onOpen('receipt', event.currentTarget)}>
      Как получить деньги <span className="guide-arrow" aria-hidden="true" />
    </button></h2>
    <List className="guide-stops" data-alternatives={alternatives || undefined} role="list"
      aria-label={alternatives ? 'Варианты получения' : 'Порядок получения'}>
      {stops.map(([title, instruction], index) => <li key={title}>
        <details open={!alternatives && index === 0}>
          <summary>{title}</summary><p>{instruction}</p>
        </details>
        {alternatives && index < stops.length - 1 && <small>или</small>}</li>)}
    </List>
  </section>;
}

export function Route({ item, parameters, onOpen }) {
  return <>
    <section className="route-summary" aria-label="Условия и результат перевода">
      <div className="exchange-pair" data-long={parameters.budget.length > 10 || item.amount.length > 10 || undefined}>
        <div><span className="field-label">Сумма перевода</span><Value amount={parameters.budget} currency="RUB" /></div>
        <div><span className="field-label">К получению</span><Value amount={item.amount} currency="GEL" /></div>
      </div>
      <TransferInput parameters={parameters} onOpen={onOpen} banksOnly />
    </section>
    <Time item={item} />
    <RouteGuide item={item} onOpen={onOpen} />
    <PaperMetrics {...item} />
    <Actions types={['preparation', 'calculation']} item={item} onOpen={onOpen} />
  </>;
}
