import React, { useLayoutEffect, useRef } from 'react';
import { recipients, senders } from '../../app/playgrounds/results-variants/banks.mjs';
import { methodIcons } from './methodIcons.jsx';
import { ScrollLayout } from './ScrollLayout.jsx';
import agentArt from './payout-art/agent.png?no-inline';
import ibanArt from './payout-art/iban.png?no-inline';
import interbankArt from './payout-art/interbank.png?no-inline';
import koronaArt from './payout-art/korona.png?no-inline';
import usdtArt from './payout-art/usdt.png?no-inline';
import agentArt3x from './payout-art/agent@3x.png';
import ibanArt3x from './payout-art/iban@3x.png';
import interbankArt3x from './payout-art/interbank@3x.png';
import koronaArt3x from './payout-art/korona@3x.png';
import usdtArt3x from './payout-art/usdt@3x.png';
import './base.css';

const bankMarks = new Map([...senders, ...recipients].map(bank => [bank.id, bank.mark]));
const modelMethods = { a: 'interbank', b: 'usdt' };
const payoutArt = {
  agent: [agentArt, agentArt3x],
  iban: [ibanArt, ibanArt3x],
  interbank: [interbankArt, interbankArt3x],
  korona: [koronaArt, koronaArt3x],
  usdt: [usdtArt, usdtArt3x],
};

export function PaperScreen({ className = '', children, footer, pinnedHeader, ...props }) {
  const screen = useRef(null);
  const docked = Boolean(footer);
  const scrollLayout = Boolean(pinnedHeader || footer);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!scrollLayout || !viewport) return;
    const style = screen.current.style;
    function resize() {
      if (viewport.scale === 1) style.setProperty('--paper-visible-height', viewport.height + 'px');
      else style.removeProperty('--paper-visible-height');
    }
    resize();
    viewport.addEventListener('resize', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      style.removeProperty('--paper-visible-height');
    };
  }, [scrollLayout]);
  return <section ref={screen} className={'paper-ui paper-screen ' + className}
    data-scroll-layout={scrollLayout || undefined} data-docked={docked || undefined} {...props}>
    {scrollLayout ? <ScrollLayout header={pinnedHeader}>{children}</ScrollLayout> : children}
    {footer}
  </section>;
}

export function PaperBack({ close = false, onClick, ...props }) {
  return <button type="button" className="paper-back" onClick={onClick} aria-label={close ? 'Закрыть' : 'Назад'} {...props}>
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d={close ? 'M6 6l12 12M18 6 6 18' : 'M20 12H4m7-7-7 7 7 7'} fill="none" stroke="currentColor" strokeWidth={close ? 1.65 : 2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>;
}

export function PaperHeader({ title, description, onBack, close, headingRef, children }) {
  return <header className="paper-header">
    {onBack && <PaperBack onClick={onBack} close={close} />}
    <div className="paper-header-copy">
      <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
      {description && <p>{description}</p>}
      {children}
    </div>
  </header>;
}

export function PaperButton({ className = '', type = 'button', ...props }) {
  return <button type={type} className={'paper-button ' + className} {...props} />;
}

export function BankMark({ bank, className = '' }) {
  const id = typeof bank === 'object' ? bank?.id : bank;
  const mark = bank?.mark || bankMarks.get(id);
  return <span className={'paper-bank-mark ' + className} aria-hidden="true">
    {mark && <img alt="" src={mark} />}
  </span>;
}

export function MethodMark({ method, className = '', payout = false }) {
  const id = modelMethods[method] || method;
  if (payout) {
    if (!Object.hasOwn(payoutArt, id)) return null;
    const [src, retina] = payoutArt[id];
    return <img className={className} src={src} srcSet={retina + ' 3x'} alt="" width="40" height="40" />;
  }
  return <span className={'paper-method-mark ' + className} aria-hidden="true">
    {methodIcons[id]}
  </span>;
}

export function BankPair({ sender, bank, bankLabel, onEdit, block = 'detail.bankSummary', senderContent,
  betweenStages, pickup, children }) {
  const rows = [
    { field: 'sender', label: 'Банк отправителя', bank: sender, directory: senders },
    { field: 'bank', label: 'Банк получения', bank, directory: recipients, customName: bankLabel },
  ];
  return <div className="paper-bank-pair" data-block={block + '.banks'}>
    {rows.map(row => {
      const id = row.bank?.id || row.bank;
      const name = row.customName || row.bank?.label || row.directory.find(item => item.id === id)?.label || 'Не указан';
      const content = row.field === 'sender' ? senderContent : children;
      return <React.Fragment key={row.field}>
        {row.field === 'bank' && betweenStages}
        <div className="paper-transfer-stage" data-stage={row.field}
        data-joined={content ? true : undefined}>
        {row.field === 'bank' && pickup ? pickup : <button type="button" className="paper-bank-row" data-field={row.field}
          aria-haspopup="dialog" onClick={event => onEdit?.(row.field, event.currentTarget)}>
          <BankMark bank={row.bank} />
          <span className="paper-bank-copy"><span>{row.label}</span>
            <strong data-block={block + (row.field === 'sender' ? '.senderName' : '.bankName')}>{name}</strong>
          </span>
          <span className="paper-edit">Изменить</span>
          {row.field === 'bank' && !betweenStages && <span className="paper-bank-direction" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 18.666 18.666"><path d="M9.333 3.11v12.445m-4.666-4.667 4.666 4.667 4.667-4.667" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>}
        </button>}
        {content}
      </div></React.Fragment>;
    })}
  </div>;
}

export function EditableAmount({ budget, onEdit, block = 'detail.bankSummary', joined = false, showEditHint = true }) {
  return <button type="button" className="paper-summary-amount" data-joined={joined || undefined}
    data-field="budget" aria-haspopup="dialog" aria-description={showEditHint ? undefined : 'Открыть редактор суммы перевода'}
    onClick={event => onEdit?.('budget', event.currentTarget)}>
    <span className="paper-amount-heading"><span>Сумма перевода</span>{showEditHint && <span className="paper-edit">Изменить</span>}</span>
    <span className="paper-budget-value" data-block={block + '.budget'}><strong>{budget}</strong> <small>RUB</small></span>
  </button>;
}

export function BankSummary({ budget, onEdit, block = 'results.bankSummary', children, ...banks }) {
  return <div className="paper-summary" data-block={block}>
    <BankPair {...banks} block={block} onEdit={onEdit}
      senderContent={<EditableAmount budget={budget} block={block} onEdit={onEdit} showEditHint={!children} />}>
      {children}
    </BankPair>
  </div>;
}
