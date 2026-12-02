import React from 'react';
import {
  AppliedSummary, BankPicker, BudgetField, ContextSection, CostBreakdown, DetailIntro, DetailView,
  EmptyState, EntryForm, ExtraConditions, Header, OrderControl, Preparation, ResultList, SelectField,
} from 'transfer-monitor-ui/legacy';

export function Entry({ draft, change, error, field, bankButton, banks, options, onPick, onCompare }) {
  return <>
    <Header title="Сравнить переводы в Грузию" />
    <EntryForm onCompare={onCompare} disabled={draft.currency === 'GEL'}>
      <BudgetField currency={draft.currency} onCurrencyChange={currency => change({ currency })}
        value={draft.budget} onChange={budget => change({ budget })} inputRef={field} error={error} />
      <SelectField label="Банк получения" value={banks.find(bank => bank.id === draft.bank)?.label}
        onOpen={onPick} controlRef={bankButton} />
      <ExtraConditions options={options} selected={draft.conditions} onChange={conditions => change({ conditions })} />
    </EntryForm>
  </>;
}

export function ChooseBank({ banks, selected, select, close }) {
  return <><Header title="Выбор банка" onBack={close} /><BankPicker options={banks} selected={selected} onSelect={select} /></>;
}

export function Results({ snapshot, edit, open }) {
  return <>
    <Header title="Варианты перевода" />
    {snapshot.results.length > 1 && <p className="results-description">Сравните суммы и сроки</p>}
    {snapshot.results.length > 0 ? <>
      <AppliedSummary budget={snapshot.displayBudget} bank={snapshot.bank} conditions={snapshot.labels} onEdit={edit} />
      <div className="stack"><OrderControl label="Сначала больше GEL к получению" />
        <ResultList results={snapshot.results} onOpen={open} /></div>
    </> : <>
      <p>{snapshot.displayBudget} RUB · {snapshot.bank}{snapshot.labels.length ? ' · ' + snapshot.labels.join(', ') : ''}</p>
      <EmptyState context={snapshot.emptyReason} onEdit={edit} />
    </>}
  </>;
}

export function Details({ snapshot, result, back }) {
  return <><button type="button" className="screen-back" aria-label="К вариантам" onClick={back} /><DetailView>
    <DetailIntro result={result} context={'Бюджет ' + snapshot.displayBudget + ' RUB · ' + snapshot.bank} />
    <CostBreakdown rows={result.rows} />
    <ContextSection title="Условия получения" scope={snapshot.bank + ' · ' + result.method}
      summary={result.context} />
    <Preparation steps={result.steps} template={result.template} />
  </DetailView></>;
}
