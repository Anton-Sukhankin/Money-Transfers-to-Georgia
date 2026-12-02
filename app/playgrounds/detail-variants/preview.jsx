import React, { useState } from 'react';
import {
  MethodMark, PaperBack, PaperButton, PaperCalculation, PaperDialog, PaperOtherBanks,
  PaperPreparation, PaperProviderFooter, PaperReceipt,
} from 'transfer-monitor-ui';
import { comparisonParametersDescription } from '../../../shared/comparison-copy.mjs';
import { paperExampleItems } from '../../../ui/paper/data.mjs';
import { parseBudget, validate } from '../../model.mjs';
import { referenceComparison } from '../../reference-comparison.mjs';
import indicators from '../../phone/status-indicators.svg';
import { recipients, senders } from '../results-variants/banks.mjs';
import { Costs, Route, Summary } from './layouts.jsx';

const layouts = { summary: Summary, costs: Costs, route: Route };
const titles = {
  calculation: 'Расчёт суммы', receipt: 'Как получить деньги', preparation: 'Что подготовить',
  provider: 'Перейти к обмену', methods: 'Варианты перевода', edit: 'Параметры сравнения',
};

function ParameterForm({ parameters, onApply }) {
  const [draft, setDraft] = useState(parameters);
  const [error, setError] = useState('');
  function update(event) {
    setDraft({ ...draft, [event.target.name]: event.target.value });
    setError('');
  }
  function submit(event) {
    event.preventDefault();
    const message = validate(draft);
    if (message) {
      setError(message);
      event.currentTarget.elements.budget.focus();
    } else {
      onApply(draft);
    }
  }
  return <form className="param-form" onSubmit={submit}>
    <label>Банк отправителя<select name="sender" value={draft.sender} onChange={update}>
      {senders.map(bank => <option key={bank.id} value={bank.id}>{bank.label}</option>)}
    </select></label>
    <label>Банк получения в Грузии<select name="bank" value={draft.bank} onChange={update}>
      {recipients.map(bank => <option key={bank.id} value={bank.id}>{bank.label}</option>)}
    </select></label>
    <label>Сумма перевода, ₽<input name="budget" inputMode="decimal" value={draft.budget}
      aria-invalid={!!error} aria-describedby={error ? 'budget-error' : undefined} onChange={update} /></label>
    {error && <p id="budget-error" role="alert">{error}</p>}
    <PaperButton type="submit">Применить</PaperButton>
  </form>;
}

export function DetailPreview({ choice, variant, showStatus, onChoose }) {
  const [opened, setOpened] = useState(null);
  const { parameters, results } = referenceComparison({ ...choice, conditions: [], currency: 'RUB' });
  const selected = results.find(result => result.id === choice.method);
  const matchesArchive = choice.sender === 'alfa' && choice.bank === 'tbc' && parseBudget(choice.budget) === 15000000;
  const item = matchesArchive ? paperExampleItems.find(result => result.id === choice.method) : selected;
  const detail = item.detail;
  const Layout = layouts[variant];
  const open = (type, trigger) => setOpened({ type, trigger });
  const close = () => setOpened(null);
  function apply(next) {
    close();
    onChoose(next);
  }
  const panel = opened?.type;
  return <div className={'paper-ui preview-screen layout-' + variant} data-method={item.id}>
    {showStatus && <div className="system-line" aria-hidden="true"><span>9:41</span><img src={indicators} alt="" /></div>}
    <div className="screen-content">
      <header className="method-heading">
        <PaperBack onClick={event => open('methods', event.currentTarget)} />
        <div><h1 tabIndex={-1}>{item.name}</h1><p>{detail.subtitle}</p></div>
      </header>
      <Layout item={item} parameters={parameters} onOpen={open} />
      <PaperOtherBanks names={detail.otherBanks} />
    </div>
    <PaperProviderFooter caption={detail.providerCaption} onContinue={event => open('provider', event.currentTarget)} />
    {panel && <PaperDialog title={titles[panel]} trigger={opened.trigger} onDismiss={close}
      description={panel === 'edit' ? comparisonParametersDescription : undefined}>
      {panel === 'edit' && <ParameterForm parameters={parameters}
        onApply={({ sender, bank, budget }) => apply({ ...choice, sender, bank, budget })} />}
      {panel === 'methods' && <div className="method-list">{results.map(result =>
        <button type="button" key={result.id} aria-current={result.id === item.id || undefined}
          onClick={() => apply({ ...choice, method: result.id })}>
          <MethodMark method={result.id} /><span>{result.name}</span><strong>{result.amount} GEL</strong>
        </button>)}</div>}
      {panel === 'calculation' && <PaperCalculation item={item} />}
      {panel === 'receipt' && <PaperReceipt items={detail.receipt} link={detail.receiptLink} layout={detail.receiptLayout} />}
      {panel === 'preparation' && <PaperPreparation steps={detail.steps} notice={detail.notice} template={detail.template} />}
      {panel === 'provider' && <p className="pd-note">{selected.detail.providerPreview}</p>}
    </PaperDialog>}
  </div>;
}
