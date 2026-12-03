import React, { useState } from 'react';
import { BankMark, MethodMark, PaperHeader, PaperScreen } from '../ui/paper/base.jsx';
import usdtCoin from '../ui/paper/payout-art/usdt-coin.png?no-inline';
import usdtCoin3x from '../ui/paper/payout-art/usdt-coin@3x.png';
import {
  PaperAmountCard, PaperDetailAction, PaperDialog, PaperDialogResult, PaperNotice,
  PaperPreparation, PaperProviderFooter, PaperReceipt, ReceiptFormControl,
} from '../ui/paper/detail.jsx';
import { LocationPicker } from '../ui/paper/LocationPicker.jsx';
import { PickupMark } from '../ui/paper/PickupMark.jsx';
import { recipients, senders } from './playgrounds/results-variants/banks.mjs';
import { gausOffices, getUsdtDetail } from './usdt-offers.mjs';
import './usdt-screens.css';

const marks = import.meta.glob('./usdt-marks/*.svg', { eager: true, query: '?url', import: 'default' });
const titles = { terms: 'Условия объявления', calculation: 'Расчёт суммы', receipt: 'Как получить деньги',
  preparation: 'Что подготовить', provider: 'Перейти к обмену' };
const plural = new Intl.PluralRules('ru');
const offerNouns = { one: 'объявление', few: 'объявления', many: 'объявлений', other: 'объявления' };

function ProviderMark({ id }) {
  const src = marks['./usdt-marks/' + id + '.svg'];
  return <span className="usdt-mark" aria-hidden="true">
    {src ? <img alt="" src={src} /> : <MethodMark method="usdt" />}
  </span>;
}

function BankRow({ field, id, onEdit }) {
  const sender = field === 'sender';
  const bank = (sender ? senders : recipients).find(option => option.id === id);
  return <button type="button" className="paper-bank-row" data-field={field} aria-haspopup="dialog"
    onClick={event => onEdit(field, event.currentTarget)}>
    <BankMark bank={id} />
    <span className="paper-bank-copy"><span>{sender ? 'Банк отправителя' : 'Банк получения'}</span>
      <strong>{bank?.label || 'Не указан'}</strong></span>
    <span className="paper-edit">Изменить</span>
  </button>;
}

function PurchaseParameters({ parameters, onEdit, children }) {
  const target = parameters.currency === 'GEL';
  return <div className="usdt-purchase" data-block="offers.context">
    <div className="usdt-sender-group">
      <BankRow field="sender" id={parameters.sender} onEdit={onEdit} />
      <button type="button" className="paper-summary-amount" data-field="budget" aria-haspopup="dialog"
        onClick={event => onEdit('budget', event.currentTarget)}>
        <span className="paper-amount-heading">{target ? 'Сумма к получению' : 'Бюджет на покупку'}<span className="paper-edit">Изменить</span></span>
        <span className="paper-budget-value"><strong>{parameters.budget}</strong><small>{target ? 'GEL' : 'RUB'}</small></span>
      </button>
    </div>
    {children}
  </div>;
}

export function UsdtOffers({ parameters, catalog, onOpen, onBack, onEdit }) {
  const { offers, status, message } = catalog;
  return <PaperScreen className="pd-screen usdt-catalog"
    pinnedHeader={<PaperHeader title="Выбор объявления" description="Покупка USDT за рубли" onBack={onBack} />}>
    <PurchaseParameters parameters={parameters} onEdit={onEdit} />
    {parameters.currency === 'GEL' && offers[0] && <p className="pd-time">
      Бюджет на покупку ≈ {offers[0].budget} RUB
    </p>}
    {status === 'ready' ? <section className="usdt-list" aria-label="Подходящие объявления">
      <div className="usdt-list-head"><span>{offers.length} {offerNouns[plural.select(offers.length)]}</span><span>Сколько купите</span></div>
      {offers.map(offer => <button type="button" key={offer.id} className="usdt-list-row" data-offer={offer.id}
        onClick={event => onOpen(offer.id, event.currentTarget)}>
        <ProviderMark id={offer.platformId} />
        <span className="usdt-offer-column"><strong>{offer.platform}</strong><small>{offer.seller}</small></span>
        <span className="usdt-offer-column usdt-offer-price"><strong>{offer.amount} USDT</strong><small>{offer.price} RUB за 1 USDT</small></span>
      </button>)}
    </section> : <div role="status" className="usdt-empty"><PaperNotice>{message}</PaperNotice></div>}
  </PaperScreen>;
}

function QuoteRows({ title, rows }) {
  if (!rows?.length) return null;
  return <section className="usdt-quote-group">
    <h3>{title}</h3><dl className="pd-rows">{rows.map(([label,value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}

function OfferDialog({ panel, offer, form, route, onClose }) {
  const { type, trigger } = panel;
  if (type === 'offices') return <LocationPicker title="Офисы Gaus в Тбилиси"
    description="Выберите офис, чтобы открыть карту" points={gausOffices}
    renderMark={() => <ProviderMark id="gaus" />} emptyText="Офис не найден"
    trigger={trigger} onClose={onClose} />;
  const description = offer.platform + ' · ' + offer.seller;
  const amount = route.amount ? route.amount + ' GEL' : 'Сумма пока неизвестна';
  const contextSize = ['calculation', 'receipt', 'preparation'].includes(type) ? 'regular' : 'compact';
  return <PaperDialog title={titles[type]} context={description} contextSize={contextSize}
    trigger={trigger} onDismiss={onClose}>
    {type === 'terms' && <div className="usdt-terms" data-block="offers.details">
      {route.termsGroups.map(group => <QuoteRows key={group.title} {...group} />)}
      <div className="usdt-seller-terms"><small>Условие продавца</small>{route.sellerTerms || 'Не передано'}</div>
    </div>}
    {type === 'calculation' && <div className="usdt-calculation" data-block="detail.calculation">
      <QuoteRows title="Покупка USDT" rows={route.purchaseRows} />
      <QuoteRows title={form === 'cash' ? 'Обмен в Gaus' : 'Зачисление на счёт'} rows={route.exchangeRows} />
      <PaperDialogResult label={route.resultLabel} value={amount} note={route.reason} />
    </div>}
    {type === 'receipt' && <><PaperReceipt items={route.receipt} layout="sequence" />
      <PaperDialogResult label={route.resultLabel} value={amount} note={route.timing || route.reason} /></>}
    {type === 'preparation' && <PaperPreparation steps={route.preparation} />}
    {type === 'provider' && <p className="pd-note">{form === 'cash' ? 'Уточните у обменника валюту, сумму и место выдачи.' :
      'Уточните у обменника условия зачисления на свой счёт.'}</p>}
  </PaperDialog>;
}

export function UsdtDetail({ offer, parameters, form, onForm, onChangeOffer, onEdit, onBack }) {
  const [panel, setPanel] = useState(null);
  const route = getUsdtDetail(offer, form, parameters);
  const cash = form === 'cash';
  const descriptions = cash
    ? ['Покупка USDT, вывод и курс Gaus', 'Согласовать обмен и получить лари в офисе', 'Удостоверение личности и личный кошелёк']
    : ['Покупка USDT, обмен и зачисление', 'Получить лари на свой счёт', 'Реквизиты счёта и условия обмена'];
  const open = (type, trigger) => setPanel({ type, trigger });
  const footer = <PaperProviderFooter caption={route.provider} onContinue={event => {
    if (route.providerUrl) window.open(route.providerUrl, '_blank', 'noopener,noreferrer');
    else open('provider', event.currentTarget);
  }} />;
  const heading = <PaperHeader title="USDT через P2P и обменник" description={route.subtitle} onBack={onBack} />;
  return <PaperScreen className="pd-screen usdt-detail" data-method="usdt" footer={footer} pinnedHeader={heading}>
    <PurchaseParameters parameters={parameters} onEdit={onEdit}>
      <div className="usdt-offer-group">
        <button type="button" className="usdt-chosen" data-block="detail.selectedOffer" onClick={onChangeOffer}>
          <span className="paper-bank-direction" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 18.666 18.666">
              <path d="M9.333 3.11v12.445m-4.666-4.667 4.666 4.667 4.667-4.667" fill="none" stroke="currentColor"
                strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="usdt-chosen-head">
            <span className="usdt-chosen-identity">
              <img className="usdt-coin" src={usdtCoin} srcSet={usdtCoin3x + ' 3x'} alt="" width="38" height="38" />
              <span className="usdt-chosen-copy"><strong>{offer.platform}</strong><small>{offer.seller}</small></span>
            </span>
            <span className="paper-edit">Изменить</span>
          </span>
          <span className="usdt-chosen-quote"><span className="paper-budget-value"><strong>{offer.amount}</strong><small>USDT</small></span>
            <span><strong>{offer.price} RUB</strong> за 1 USDT</span></span>
        </button>
        <button type="button" className="usdt-open-terms" aria-haspopup="dialog" onClick={event => open('terms',event.currentTarget)}>
          Условия объявления<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="m6.25 3.75 4.25 4.25-4.25 4.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </PurchaseParameters>
    {onForm && <ReceiptFormControl selected={form} onChange={onForm} />}
    <div className="paper-transfer-stage usdt-destination" data-stage="bank" data-joined="true">
      {cash ? <button type="button" className="paper-bank-row" aria-haspopup="dialog" onClick={event => open('offices',event.currentTarget)}>
        <PickupMark />
        <span className="paper-bank-copy"><span>Офис обменника</span><strong>Gaus · Тбилиси</strong></span>
        <span className="paper-edit">Выбрать</span>
      </button> : <BankRow field="bank" id={parameters.bank} onEdit={onEdit} />}
      <PaperAmountCard method="usdt" quoteLabel={route.resultLabel} amount={route.amount} amountUnknown={!route.amount}
        time={route.timing} requiredRub={parameters.currency === 'GEL' ? offer.budget : undefined}
        onEdit={trigger => onEdit('receipt', trigger, route.amount)} />
    </div>
    {route.reason && <PaperNotice>{route.reason}</PaperNotice>}
    <div className="pd-actions">{['calculation','receipt','preparation'].map((type,index) =>
      <PaperDetailAction key={type} type={type} description={descriptions[index]} onOpen={open} />)}</div>
    {panel && <OfferDialog panel={panel} offer={offer} route={route} form={form} onClose={() => setPanel(null)} />}
  </PaperScreen>;
}
