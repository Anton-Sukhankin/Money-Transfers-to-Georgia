import React, { useLayoutEffect, useRef, useState } from 'react';
import { comparisonParametersDescription, entryDescription, entryTitle } from '../shared/comparison-copy.mjs';
import { AmountEditor, BankMark, BankSummary, MethodMark, PaperBankPicker, PaperButton, PaperHeader, PaperScreen } from 'transfer-monitor-ui';
import { senders } from '../app/playgrounds/results-variants/banks.mjs';

export default { title: 'Светлая библиотека/Основы', id: 'paper-base' };

const specimen = [Story => <div className="paper-ui" style={{
  margin: '0 auto', maxWidth: 400, padding: 'var(--paper-content-top) 16px 16px',
}}><Story /></div>];

export const Navigation = {
  decorators: specimen,
  name: 'Заголовок и возврат',
  args: { close: false },
  argTypes: { close: { name: 'Показать крестик', control: 'boolean' } },
  render: function NavigationSample({ close }) {
    const [open, setOpen] = useState(false);
    return <>{open
      ? <PaperHeader title="Варианты перевода" description="Сравните способы для выбранного банка." close={close} onBack={() => setOpen(false)} />
      : <><PaperHeader title={entryTitle} description={entryDescription} /><PaperButton onClick={() => setOpen(true)}>Сравнить варианты</PaperButton></>}
    </>;
  },
};
export const Marks = {
  decorators: specimen,
  name: 'Логотипы банков и пиктограммы способов',
  render: () => <div style={{ display: 'grid', gap: 16 }}>
    <div>{senders.map(bank => <BankMark key={bank.id} bank={bank} />)}</div>
    <div>{['tbc','bog','credo','liberty','basis'].map(bank => <BankMark key={bank} bank={bank} />)}</div>
    <div>{['usdt','interbank','agent','korona','iban'].map(method => <MethodMark key={method} method={method} />)}</div>
  </div>,
};
export const Summary = {
  name: 'Отправитель с бюджетом и банк получения',
  render: function EditExample() {
    const [field, setField] = useState(null);
    const [values, setValues] = useState({ sender: 'alfa', bank: 'tbc', budget: '150 000' });
    const summary = useRef(null);
    const opener = useRef(null);
    useLayoutEffect(() => {
      if (!field && opener.current) summary.current?.querySelector('[data-field="' + opener.current + '"]')?.focus({ preventScroll: true });
    }, [field]);
    function edit(field) {
      opener.current = field;
      setField(field);
    }
    function apply(value) {
      setValues({ ...values, [field]: value });
      setField(null);
    }
    if (field === 'sender' || field === 'bank') return <PaperBankPicker
      kind={field === 'sender' ? 'sender' : 'recipient'} selected={values[field]}
      onConfirm={apply} onClose={() => setField(null)} />;
    return <div className="paper-ui" ref={summary} style={{ margin: '0 auto', maxWidth: 400, padding: 16 }}>
      <BankSummary {...values} onEdit={edit} />
      {field === 'budget' && <AmountEditor budget={values.budget} onApply={apply} onClose={() => setField(null)} />}
    </div>;
  },
};
export const Screen = { name: 'Контейнер светлого экрана', render: () =>
  <PaperScreen style={{ paddingInline: 16 }}><PaperHeader title="Параметры сравнения" description={comparisonParametersDescription} /></PaperScreen> };
