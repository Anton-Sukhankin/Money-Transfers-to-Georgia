import React, { useState } from 'react';
import {
  AmountEditor, PaperAmountCard, PaperBankPicker, PaperCalculation, PaperDetail, PaperDetailAction, PaperDialog,
  PaperMetrics, PaperNotice, PaperOtherBanks, PaperPreparation, PaperProviderFooter, PaperReceipt, PaperResults, PaperScreen,
} from 'transfer-monitor-ui';
import { PaperFlow } from '../app/PaperFlow.jsx';
import { referenceComparison } from '../app/reference-comparison.mjs';
import { getUsdtDetail, getUsdtOffers } from '../app/usdt-offers.mjs';
import { paperExampleItems, paperSupplementItems } from '../ui/paper/data.mjs';

export default { id: 'paper-detail', title: 'Светлая библиотека/03 Подробности', parameters: { layout: 'fullscreen' } };

const params = { sender: 'alfa', bank: 'tbc', budget: '150 000', currency: 'RUB', conditions: [] };
const korona = paperExampleItems.find(item => item.id === 'korona');
const agent = paperExampleItems.find(item => item.id === 'agent');
const usdtParameters = { ...params, budget: '350 000' };
const atlas = getUsdtOffers(usdtParameters, 'complete').offers.find(offer => offer.seller === 'Atlas Desk');
const card = paperSupplementItems.find(item => item.id === 'iban');
const frame = { maxWidth: 400, padding: 'var(--paper-content-top) 16px 16px', margin: '0 auto' };

function Specimen({ children }) {
  return <div className="paper-ui paper-specimen" style={frame}>{children}</div>;
}

function SupplementalDetailExample({ item, initialPanel }) {
  const [selected, setSelected] = useState(item);
  const [field, setField] = useState(null);
  const [nextFlow, setNextFlow] = useState(null);
  function apply(value) {
    setField(null);
    if (String(value).replace(/\s/g, '') !== String(params[field]).replace(/\s/g, '')) {
      setNextFlow({ initialScreen: 'results', initialParameters: { ...params, [field]: value } });
    }
  }
  if (nextFlow) return <PaperFlow reference {...nextFlow} />;
  if (field === 'sender' || field === 'bank') return <PaperBankPicker kind={field === 'sender' ? 'sender' : 'recipient'}
    selected={params[field]} onConfirm={apply} onClose={() => setField(null)} />;
  return <>
    {selected
      ? <PaperDetail item={selected} parameters={params} onBack={() => setSelected(null)} onEdit={setField}
          initialPanel={initialPanel} />
      : <PaperResults parameters={params} results={paperSupplementItems} onEdit={setField}
          onOpen={id => setSelected(paperSupplementItems.find(quote => quote.id === id))}
          onBack={() => setNextFlow({ initialScreen: 'entry', initialParameters: params })} />}
    {field === 'budget' && <AmountEditor budget={params.budget} onApply={apply} onClose={() => setField(null)} />}
  </>;
}

function methodStory(id, name, initialPanel) {
  return {
    name,
    render: () => <PaperFlow reference initialParameters={params} initialScreen="detail" initialMethod={id} initialPanel={initialPanel} />,
  };
}

function UsdtPreview({ initialPanel, showOffers = false }) {
  return <PaperFlow routeData initialDataMode="complete" initialDataView="methods"
    initialParameters={usdtParameters} initialScreen={showOffers ? 'offers' : 'offer-detail'}
    initialMethod="usdt" initialOfferId={showOffers ? undefined : atlas.id} initialPanel={initialPanel} />;
}

function usdtStory(name, initialPanel) {
  return { name, render: () => <UsdtPreview initialPanel={initialPanel} /> };
}

export const Crown = methodStory('korona', 'Золотая Корона');
export const TransferStages = {
  name: 'Отправление и получение · пять способов',
  args: { method: 'korona' },
  argTypes: {
    method: { name: 'Способ перевода', options: paperExampleItems.map(item => item.id),
      control: { type: 'select', labels: Object.fromEntries(paperExampleItems.map(item => [item.id, item.name])) } },
  },
  render: ({ method }) => method === 'usdt' ? <UsdtPreview key={method} /> :
    <PaperFlow key={method} reference initialParameters={params} initialScreen="detail" initialMethod={method} />,
};
export const CrownCalculation = methodStory('korona', 'Золотая Корона · Расчёт суммы', 'calculation');
export const CrownReceipt = methodStory('korona', 'Золотая Корона · Как получить деньги', 'receipt');
export const CrownPreparation = methodStory('korona', 'Золотая Корона · Что подготовить', 'preparation');
export const CashDialogResult = {
  name: 'Золотая Корона · Расчёт выдачи наличными',
  render: () => <SupplementalDetailExample item={referenceComparison(params).koronaForms.cash} initialPanel="calculation" />,
};

export const Agent = methodStory('agent', 'Платёжный агент');
export const AgentCalculation = methodStory('agent', 'Платёжный агент · Расчёт суммы', 'calculation');
export const AgentReceipt = methodStory('agent', 'Платёжный агент · Как получить деньги', 'receipt');
export const AgentPreparation = methodStory('agent', 'Платёжный агент · Что подготовить', 'preparation');

export const UsdtOffers = { name: 'USDT · Выбор объявления', render: () => <UsdtPreview showOffers /> };
export const Usdt = usdtStory('USDT через P2P и обменник');
export const UsdtTerms = usdtStory('USDT через P2P и обменник · Условия объявления', 'terms');
export const UsdtCalculation = usdtStory('USDT через P2P и обменник · Расчёт суммы', 'calculation');
export const UsdtReceipt = usdtStory('USDT через P2P и обменник · Как получить деньги', 'receipt');
export const UsdtPreparation = usdtStory('USDT через P2P и обменник · Что подготовить', 'preparation');

export const Interbank = methodStory('interbank', 'Рублёвый межбанк');
export const InterbankCalculation = methodStory('interbank', 'Рублёвый межбанк · Расчёт суммы', 'calculation');
export const InterbankReceipt = methodStory('interbank', 'Рублёвый межбанк · Как получить деньги', 'receipt');
export const InterbankPreparation = methodStory('interbank', 'Рублёвый межбанк · Что подготовить', 'preparation');

export const Iban = methodStory('iban', 'Карта или IBAN');
export const IbanCalculation = methodStory('iban', 'Карта или IBAN · Расчёт суммы', 'calculation');
export const IbanReceipt = methodStory('iban', 'Карта или IBAN · Как получить деньги', 'receipt');
export const IbanPreparation = methodStory('iban', 'Карта или IBAN · Что подготовить', 'preparation');

export const CurrentUsdt = { name: 'USDT · снимок 26 ноября', render: () => <SupplementalDetailExample item={paperSupplementItems[0]} /> };
export const CurrentCrown = { name: 'Корона · снимок 26 ноября', render: () => <SupplementalDetailExample item={paperSupplementItems[1]} /> };
export const CurrentCard = { name: 'Карта или IBAN · снимок 26 ноября с комиссией банка РФ', render: () => <SupplementalDetailExample item={card} /> };

export const Amount = {
  name: 'Сводка перевода',
  args: { method: korona.id, amount: korona.amount, quoteLabel: korona.detail.quoteLabel, time: korona.time,
    lossAmount: korona.lossAmount, lossPercent: korona.lossPercent, reliability: korona.reliability },
  render: args => <Specimen><PaperAmountCard {...args} /></Specimen>,
};
export const Metrics = {
  name: 'Потери и надёжность',
  args: { lossAmount: korona.lossAmount, lossPercent: korona.lossPercent, reliability: korona.reliability },
  render: args => <Specimen><PaperMetrics {...args} /></Specimen>,
};

function CalculationExample() {
  const [withCommission, setWithCommission] = useState(true);
  const item = withCommission ? card : paperSupplementItems[1];
  return <Specimen>
    <label>Способ перевода <select value={item.id} onChange={e => setWithCommission(e.target.value === card.id)}>
      <option value={card.id}>{card.name}</option><option value="korona">{korona.name}</option>
    </select></label>
    <PaperCalculation item={item} />
  </Specimen>;
}
export const Calculation = { name: 'Расчёт · с комиссией и без неё', render: () => <CalculationExample /> };

function DialogExample() {
  const [open, setOpen] = useState(false);
  return <Specimen>
    <PaperDetailAction type="calculation" description={card.detail.actionDescriptions.calculation} onOpen={() => setOpen(true)} />
    {open && <PaperDialog title="Расчёт суммы" onDismiss={() => setOpen(false)}><PaperCalculation item={card} /></PaperDialog>}
  </Specimen>;
}
export const Dialog = { name: 'Строка действия и модальное окно', render: () => <DialogExample /> };
function ReceiptExample() {
  const [method, setMethod] = useState(korona.id);
  const { detail } = paperExampleItems.find(item => item.id === method);
  return <Specimen>
    <label>Способ перевода <select value={method} onChange={e => setMethod(e.target.value)}>
      {paperExampleItems.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    {method === 'usdt' ? <PaperReceipt items={getUsdtDetail(atlas, 'cash', usdtParameters).receipt} layout="sequence" /> :
      <PaperReceipt items={detail.receipt} link={detail.receiptLink} layout={detail.receiptLayout} />}
  </Specimen>;
}
export const Receipt = { name: 'Инструкция получения', render: () => <ReceiptExample /> };
export const Preparation = { name: 'Подготовка и предупреждение', render: () => <Specimen>
  <PaperPreparation steps={agent.detail.steps} notice={agent.detail.notice} /></Specimen> };
export const Notice = {
  name: 'Предупреждение',
  args: { children: agent.detail.notice },
  render: args => <Specimen><PaperNotice {...args} /></Specimen>,
};
export const OtherBanks = {
  name: 'Другие банки для этого способа',
  args: { names: agent.detail.otherBanks },
  render: args => <Specimen><PaperOtherBanks {...args} /></Specimen>,
};

function ProviderExample() {
  const [open, setOpen] = useState(false);
  return <PaperScreen footer={<PaperProviderFooter caption={agent.detail.providerCaption} onContinue={() => setOpen(true)} />}>
    {open && <PaperDialog title="Перейти к обмену" onDismiss={() => setOpen(false)}>
      <p className="pd-note">Адрес исполнителя пока уточняется.</p></PaperDialog>}
  </PaperScreen>;
}
export const Provider = { name: 'Футер внешнего перехода', render: () => <ProviderExample /> };
