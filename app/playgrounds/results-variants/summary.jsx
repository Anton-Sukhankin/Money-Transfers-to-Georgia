import React from 'react';

export function Logo({ bank }) {
  return <span className="rv-logo" aria-hidden="true"><img src={bank.mark} alt="" /></span>;
}

function Endpoint({ bank, role }) {
  return <span className={'rv-endpoint rv-' + role}>
    <Logo bank={bank} />
    <span className="rv-endpoint-copy">
      <span className="rv-label">{role === 'sender' ? 'Банк отправителя' : 'Банк получения'}</span>
      <strong>{bank.label}</strong>
    </span>
  </span>;
}

function Pencil() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
  </svg>;
}

export function Summary({ variant, sender, recipient, budget, onEdit }) {
  const amount = <span className="rv-budget">
    <span className="rv-label">Сумма перевода</span><strong>{budget} ₽</strong>
  </span>;
  const edit = <span className="paper-edit">Изменить</span>;
  const from = <Endpoint bank={sender} role="sender" />;
  const to = <Endpoint bank={recipient} role="recipient" />;
  const arrow = <span className="rv-arrow" aria-hidden="true">→</span>;
  const rubles = <span className="rv-rubles"><strong>{budget}</strong> <span>RUB</span></span>;
  return <button type="button" className={'rv-summary rv-' + variant} data-block="results.bankSummary"
    aria-haspopup="dialog" onClick={onEdit}>
    {variant === 'route' && <>
      <span className="pr-visually-hidden">Изменить параметры перевода.</span>
      <span className="rv-route-banks">{from}{to}</span>
      <span className="rv-route-total"><span className="rv-label">Сумма перевода</span>{rubles}</span>
      <span className="rv-route-action" aria-hidden="true"><Pencil /></span>
    </>}
    {variant === 'receipt' && <>
      <span className="rv-receipt-total"><span className="rv-label">Сумма перевода</span>{rubles}</span>
      <span className="rv-receipt-banks">
        <span><span className="rv-label">Банк отправителя</span><strong>{sender.label}</strong></span>
        <span><span className="rv-label">Банк получения</span><strong>{recipient.label}</strong></span>
      </span>
      <span className="rv-receipt-action"><Pencil />Изменить параметры</span>
    </>}
    {variant === 'compact' && <><span className="rv-budget-row">{amount}{edit}</span>{from}{to}</>}
    {variant === 'columns' && <><span className="rv-pair">{from}{arrow}{to}</span>
      <span className="rv-budget-row">{amount}{edit}</span></>}
    {variant === 'stages' && <>
      <span className="pr-visually-hidden">Изменить параметры сравнения.</span>
      <span className="rv-stage">{from}</span>
      <span className="rv-stage-seam">
        <span className="rv-stage-budget">
          <span className="rv-exchange-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 4v16m-6-6 6 6 6-6" />
            </svg>
          </span>
          <span className="pr-visually-hidden">Сумма перевода</span><strong>{budget.replace(/[\u00a0\u202f]/g, ' ')} ₽</strong>
        </span>
      </span>
      <span className="rv-stage">{to}</span>
    </>}
  </button>;
}
