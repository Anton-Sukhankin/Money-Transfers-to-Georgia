import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { dismissSheet, moveSheet } from './motion.js';
import { useSheetSwipe } from './useSheetSwipe.js';
import { useDialogBack } from './dialogBack.js';
import { BankMark, BankSummary, MethodMark, PaperBack, PaperHeader, PaperScreen } from './base.jsx';
import { ScrollLayout } from './ScrollLayout.jsx';
import { LocationPicker } from './LocationPicker.jsx';
import { PickupMark } from './PickupMark.jsx';
import './entry.css';
import './detail.css';

const sections = {
  calculation: { title: 'Расчёт суммы', path: 'M7 3.75h10a1 1 0 0 1 1 1v14.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.75a1 1 0 0 1 1-1ZM9 8h6m-6 5h2m3 0h1m-6 3.5h2m3 0h1' },
  receipt: { title: 'Как получить деньги', path: 'M14.75 3.25a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5ZM3.5 15l3.25-2.5a3 3 0 0 1 1.8-.6h4.3a1.55 1.55 0 0 1 0 3.1H10m4.1-.65 4.4-2.15a1.5 1.5 0 0 1 1.6 2.5l-5.8 4.4a3 3 0 0 1-2.6.5L6.7 18.2l-2.1 1.4' },
  preparation: { title: 'Что подготовить', path: 'm4 7.5 1.75 1.75 3.25-3.5M12 7.5h8M4 16.5l1.75 1.75 3.25-3.5M12 16.5h8' },
};

const hasValue = value => value !== null && value !== undefined && value !== '';

export function PaperAmountCard({ method, amount, amountUnknown, quoteLabel = 'К получению', time, timingNote, lossAmount, lossPercent, reliability,
  requiredRub, onEdit }) {
  return <section className="pd-amount" aria-label="Сводка перевода">
    <div className="pd-quote" data-block="detail.quote">
      <div>
        <div className="pd-amount-heading">
          <div className="pd-amount-label">{quoteLabel}</div>
          {onEdit && <button type="button" data-field="receipt" className="paper-edit pd-edit-amount" aria-haspopup="dialog"
            aria-label="Изменить сумму к получению" onClick={event => onEdit(event.currentTarget)}>Изменить</button>}
          {method && <MethodMark method={method} payout className="pd-method-mark" />}
        </div>
        {amountUnknown ? <p className="pd-time">Сумма пока неизвестна</p>
          : <p className="pd-money">{amount} <small>GEL</small></p>}
        {requiredRub && <p className="pd-time">Нужно отправить ≈ {requiredRub} RUB</p>}
        {time && <div className="pd-time pd-receipt-time">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <circle cx="9" cy="9" r="6.45" />
            <path d="M9 5.1v4l2.65 1.55" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{time}</span>
        </div>}
        {timingNote && <div className="pd-time pd-timing-note">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="6.6" fill="#ffae4f" />
            <path d="M9 8.5v4" stroke="white" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="9" cy="6.1" r=".8" fill="white" />
          </svg>
          <span>{timingNote}</span>
        </div>}
      </div>
    </div>
    <PaperMetrics lossAmount={lossAmount} lossPercent={lossPercent} reliability={reliability} />
  </section>;
}

export function PaperMetrics({ lossAmount, lossPercent, reliability }) {
  if (![lossAmount, lossPercent, reliability].some(hasValue)) return null;
  return <div className="pd-metrics" data-block="detail.metrics">
    {(hasValue(lossAmount) || hasValue(lossPercent)) && <section className="pd-metric">
      <div className="pd-metric-heading"><span>Потери</span>
        {hasValue(lossPercent) && <strong className="pd-loss">−{lossPercent} %</strong>}
      </div>
      {hasValue(lossAmount) && <p>{lossAmount} <small>GEL</small></p>}
    </section>}
    {hasValue(reliability) && <section className="pd-metric">
      <div className="pd-metric-heading">Надёжность</div>
      <p className="pd-rating">{reliability} <small>%</small></p>
    </section>}
  </div>;
}

export function PaperDetailAction({ type, description, onOpen }) {
  const section = sections[type];
  return <button className="pd-action" type="button" aria-haspopup="dialog" onClick={event => onOpen(type, event.currentTarget)}>
    <span className="pd-action-mark"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d={section.path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg></span>
    <span className="pd-action-copy">
      <span>{section.title}</span>
      {description && <span className="pd-action-description">{description}</span>}
    </span>
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="m6 3.5 4.5 4.5L6 12.5" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>;
}

export function PaperDialog({ title, description, context, contextSize = 'compact', onDismiss, children, trigger }) {
  const node = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  useDialogBack(node);
  useSheetSwipe(node, dismiss);
  useLayoutEffect(() => {
    const dialog = node.current;
    const opener = trigger || document.activeElement;
    dialog.showModal();
    const entrance = moveSheet(dialog);
    return () => {
      entrance?.cancel();
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [trigger]);

  function dismiss() { dismissSheet(node.current, onDismiss); return true; }

  function closeOnBackdrop(event) {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dismiss();
  }
  return <dialog ref={node} className="pd-dialog" aria-labelledby={titleId}
    aria-describedby={context || description ? descriptionId : undefined} onClick={closeOnBackdrop}
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    <ScrollLayout tabIndex={0} header={<header className="pd-dialog-head" data-context={context ? contextSize : undefined}>
      <div className="paper-header-copy">
        <h2 id={titleId}>{title}</h2>
        {(context || description) && <p id={descriptionId}>{context || description}</p>}
      </div>
      <PaperBack close onClick={dismiss} />
    </header>}>
      {children}
    </ScrollLayout>
  </dialog>;
}

export function PaperDialogResult({ label, value, note }) {
  return <div className="pd-dialog-result">
    <div className="pd-dialog-result-label">{label}</div>
    <strong className="pd-dialog-result-value">{value}</strong>
    {note && <div className="pd-dialog-result-note">{note}</div>}
  </div>;
}

function receivedAmount(item) {
  if (item.amountUnknown) return 'Сумма пока неизвестна';
  return hasValue(item.amount) ? item.amount + ' GEL' : null;
}

export function PaperCalculation({ item }) {
  const { detail, lossAmount, lossPercent } = item;
  const label = detail?.resultLabel || 'К получению';
  const value = receivedAmount(item);
  const rows = [...(detail?.costRows || [])];
  if (!detail?.showCashTotal && value) rows.push([label, value]);
  const loss = [hasValue(lossAmount) && lossAmount + ' GEL', hasValue(lossPercent) && lossPercent + '%'].filter(Boolean).join(' · ');
  if (loss) rows.push([detail?.lossLabel || 'Разница с ориентиром', loss]);
  return <div data-block="detail.calculation" className={detail?.showCashTotal ? 'pd-cash-calculation' : undefined}>
    <dl className="pd-rows">{rows.filter(([, value]) => hasValue(value)).map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {detail?.costNote && <p className="pd-cost-note">{detail.costNote}</p>}
    {detail?.showCashTotal && <PaperDialogResult label={label} value={value} />}
  </div>;
}

export function PaperReceipt({ items = [], link, layout }) {
  const alternatives = layout === 'alternatives';
  const showRoute = alternatives || layout === 'sequence';
  const routeItems = showRoute ? items.filter(([, , type]) => type !== 'note') : [];
  const notes = showRoute ? items.filter(([, , type]) => type === 'note') : items;
  const List = alternatives ? 'ul' : 'ol';
  const sourceLink = link && <a href={link.href} target="_blank" rel="noreferrer">{link.label}</a>;
  return <div className="pd-receipt" data-layout={layout} data-block="detail.receipt">
    {routeItems.length > 0 && <List className="pd-route" role="list" aria-label={alternatives ? 'Варианты получения' : 'Порядок получения'}>
      {routeItems.map(([heading, text], index) => <li key={heading}>
        <span className="pd-route-mark" aria-hidden="true" />
        <h3>{heading}</h3><p>{text}</p>
        {index === link?.stepIndex && sourceLink}
        {alternatives && index < routeItems.length - 1 && <span className="pd-route-or">или</span>}
      </li>)}
    </List>}
    {notes.map(([heading, text]) => <section key={heading}><h3>{heading}</h3><p>{text}</p></section>)}
    {link?.stepIndex == null && sourceLink}
  </div>;
}

export function PaperNotice({ children }) {
  return <aside className="pd-notice">
    <span className="pd-notice-mark"><svg width="26" height="26" viewBox="-0.12 -3.6 31.2 31.2" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round">
        <circle cx="16.214" cy="12.002" r="11.492" fill="currentColor" /><path stroke="#fff" d="M16.214 10.65v6.76" />
      </g><circle cx="16.214" cy="6.594" r="1.352" fill="#fff" />
    </svg></span>
    <span>{children}</span>
  </aside>;
}

export function PaperPreparation({ steps = [], notice, template }) {
  return <div className="pd-preparation" data-block="detail.preparation">
    {steps.length > 0 && <ul role="list">{steps.map(step => Array.isArray(step)
      ? <li key={step[0]} className="pd-preparation-item"><h3>{step[0]}</h3><p>{step[1]}</p></li>
      : <li key={step}>{step}</li>)}</ul>}
    {template && <div><h3>Шаблон назначения</h3><p>{template}</p></div>}
    {notice && <PaperNotice>{notice}</PaperNotice>}
  </div>;
}

export function PaperOtherBanks({ names }) {
  if (!names) return null;
  return <section className="pd-other-banks" data-block="detail.otherBanks">
    <p>Другие банки для этого способа</p><strong>{names}</strong>
  </section>;
}

export function PaperProviderFooter({ caption, onContinue }) {
  if (!caption) return null;
  return <footer className="pd-provider" data-block="detail.provider">
    <button type="button" aria-description={caption} onClick={onContinue}><span>Перейти к обмену</span>
      <i aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></i>
    </button>
  </footer>;
}

export function ReceiptFormControl({ selected, onChange }) {
  const group = useId();
  return <fieldset className="pd-receipt-forms">
    <legend className="pr-visually-hidden">Способ получения</legend>
    {[['account', 'На счёт'], ['cash', 'Наличными']].map(([id, label]) => <label key={id}>
      <input type="radio" name={group} value={id} checked={selected === id} onChange={() => onChange(id)} />
      <span>{label}</span>
    </label>)}
  </fieldset>;
}

function PickupLocation({ place, onOpen }) {
  return <button type="button" className="paper-bank-row" aria-haspopup="dialog"
    onClick={event => onOpen('pickup', event.currentTarget)}>
    <PickupMark />
    <span className="paper-bank-copy"><span>Пункт выдачи</span><strong>{place}</strong></span>
    <span className="paper-edit">Выбрать</span>
  </button>;
}

export function PaperDetail({ item, parameters, onBack, onEdit, onExternal, initialPanel,
  receiptForm, onReceiptForm }) {
  const [opened, setOpened] = useState(() => sections[initialPanel] ? { item, type: initialPanel } : null);
  const panel = opened?.item === item ? opened.type : null;
  const method = item.methodId ?? item.id;
  const detail = item.detail || {};
  const openPanel = (type, trigger) => setOpened({ item, type, trigger });
  const closePanel = () => setOpened(null);
  const hasPreparation = detail.steps?.length || detail.notice || detail.template;
  const footer = detail.providerCaption && <PaperProviderFooter caption={detail.providerCaption}
    onContinue={event => onExternal ? onExternal(item.id) : openPanel('provider', event.currentTarget)} />;
  const heading = <PaperHeader title={item.name} description={detail.subtitle || item.description} onBack={onBack} />;
  return <PaperScreen className="pd-screen" data-method={item.id} footer={footer} pinnedHeader={heading}>
    <BankSummary sender={parameters.sender} bank={parameters.bank} budget={parameters.budget} currency={parameters.currency}
      betweenStages={onReceiptForm && <ReceiptFormControl selected={receiptForm} onChange={onReceiptForm} />}
      pickup={detail.pickupDirectory && <PickupLocation place={detail.pickupDirectory.city} onOpen={openPanel} />}
      onEdit={onEdit} block="detail.bankSummary">
      <PaperAmountCard method={method} amount={item.amount} amountUnknown={item.amountUnknown}
        quoteLabel={detail.quoteLabel} time={item.time ?? item.evaluation?.duration?.reason} timingNote={detail.timingNote}
        lossAmount={item.lossAmount} lossPercent={item.lossPercent} reliability={item.reliability} requiredRub={item.requiredRub}
        onEdit={method !== 'interbank' && onEdit ? trigger => onEdit('receipt', trigger, item.amount) : undefined} />
    </BankSummary>
    {detail.resultNotice && <PaperNotice>{detail.resultNotice}</PaperNotice>}
    <div className="pd-actions">
      <PaperDetailAction type="calculation" description={detail.actionDescriptions?.calculation} onOpen={openPanel} />
      {!!detail.receipt?.length && <PaperDetailAction type="receipt" description={detail.actionDescriptions?.receipt} onOpen={openPanel} />}
      {!!hasPreparation && <PaperDetailAction type="preparation" description={detail.actionDescriptions?.preparation} onOpen={openPanel} />}
    </div>
    <PaperOtherBanks names={detail.otherBanks} />
    {panel === 'pickup' && <LocationPicker title={'Пункты выдачи в ' + detail.pickupDirectory.city}
      description="Выберите пункт, чтобы открыть карту" points={detail.pickupDirectory.points}
      renderMark={point => <BankMark bank={point.bank} />} emptyText="Пункт выдачи не найден"
      onClose={closePanel} trigger={opened.trigger} />}
    {panel && panel !== 'pickup' && <PaperDialog title={sections[panel]?.title || 'Перейти к обмену'}
      context={method === 'korona' && sections[panel] ? 'Золотая Корона' : undefined} contextSize="regular"
      onDismiss={closePanel} trigger={opened.trigger}>
      {panel === 'calculation' && <PaperCalculation item={item} />}
      {panel === 'receipt' && <PaperReceipt items={detail.receipt} link={detail.receiptLink} layout={detail.receiptLayout} />}
      {panel === 'receipt' && detail.showCashTotal && <PaperDialogResult label={detail.resultLabel}
        value={receivedAmount(item)} note={item.time ?? detail.timingNote} />}
      {panel === 'preparation' && <PaperPreparation steps={detail.steps} template={detail.template} notice={detail.notice} />}
      {panel === 'provider' && <p className="pd-note">{detail.providerPreview || 'Адрес исполнителя пока уточняется.'}</p>}
    </PaperDialog>}
  </PaperScreen>;
}
