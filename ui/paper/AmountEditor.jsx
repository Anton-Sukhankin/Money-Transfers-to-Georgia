import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { validate } from '../../app/model.mjs';
import { PaperBack, PaperButton, PaperHeader } from './base.jsx';
import { BudgetField, CurrencyList, QuickAmounts } from './entry.jsx';
import { PaperNotice } from './detail.jsx';
import { ScrollLayout } from './ScrollLayout.jsx';
import { dismissSheet, enterPage, moveSheet } from './motion.js';
import './amount-editor.css';

export function AmountEditor({ budget, initialCurrency = 'RUB', onApply, onClose, sendingOnly = false }) {
  const [draft, setDraft] = useState(budget ?? '');
  const [currency, setCurrency] = useState(initialCurrency);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null);
  const input = useRef(null);
  const currencyButton = useRef(null);
  const pickerHeading = useRef(null);
  const surface = useRef(null);
  const openedBefore = useRef(false);
  const closing = useRef(false);
  const focusOnReturn = useRef('amount');
  const titleId = useId();
  const receiving = currency === 'GEL';

  useLayoutEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement;
    node.showModal();
    const viewport = window.visualViewport;
    function resize() {
      if (!viewport || viewport.scale !== 1) {
        node.style.removeProperty('--editor-height');
        node.style.removeProperty('--editor-top');
        return;
      }
      node.style.setProperty('--editor-height', viewport.height + 'px');
      node.style.setProperty('--editor-top', viewport.offsetTop + 'px');
    }
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const animation = openedBefore.current
      ? enterPage(surface.current, picking ? 'forward' : 'back')
      : moveSheet(surface.current);
    openedBefore.current = true;
    return () => animation?.cancel();
  }, [picking]);

  useLayoutEffect(() => {
    const target = picking ? pickerHeading : (receiving || focusOnReturn.current === 'currency') ? currencyButton : input;
    target.current?.focus({ preventScroll: true });
  }, [picking, receiving]);

  function back() {
    if (closing.current) return;
    if (!picking) {
      closing.current = true;
      dismissSheet(surface.current, onClose);
      return;
    }
    focusOnReturn.current = 'currency';
    setPicking(false);
  }
  function selectCurrency(code) {
    focusOnReturn.current = code === 'RUB' ? 'amount' : 'currency';
    setCurrency(code);
    setPicking(false);
  }
  function changeDraft(value) {
    setError('');
    setDraft(value);
  }
  function apply(event) {
    event.preventDefault();
    if (closing.current) return;
    if (receiving) { setPicking(true); return; }
    const message = validate({ budget: draft });
    if (message && !sendingOnly) {
      setError(message);
      input.current?.focus();
      return;
    }
    if (!message) onApply(draft);
  }

  return <dialog ref={dialog} className="paper-ui paper-amount-editor" data-picker={picking || undefined}
    aria-label={picking ? 'Выберите валюту' : undefined} aria-labelledby={picking ? undefined : titleId}
    onCancel={event => { event.preventDefault(); back(); }}
    onClickCapture={event => {
      if (closing.current) { event.preventDefault(); event.stopPropagation(); }
    }}
    onClick={event => { if (!picking && event.target === event.currentTarget) back(); }}>
    {picking ? <div ref={surface} className="paper-editor-picker">
      <ScrollLayout header={<PaperHeader title="Выберите валюту" onBack={back} headingRef={pickerHeading} />}>
        <CurrencyList currency={currency} onSelect={selectCurrency} sendingOnly={sendingOnly} inAmountEditor />
      </ScrollLayout>
    </div> : <form ref={surface} className="paper-editor-sheet" onSubmit={apply}>
      <ScrollLayout header={<header><h2 id={titleId}>Изменить сумму</h2><PaperBack close onClick={back} /></header>}>
        <BudgetField amount={draft} currency={currency} onAmount={changeDraft} onCurrency={() => setPicking(true)}
          error={receiving ? '' : error} amountRef={input} currencyRef={currencyButton} />
        {receiving
          ? <PaperNotice>Расчёт по сумме получения пока недоступен. Укажите сумму отправки в рублях.</PaperNotice>
          : <QuickAmounts amount={draft} onSelect={changeDraft} amountRef={input} />}
        <PaperButton type="submit" disabled={sendingOnly && Boolean(validate({ budget: draft }))}>
          {receiving ? 'Выбрать валюту' : 'Применить'}
        </PaperButton>
      </ScrollLayout>
    </form>}
  </dialog>;
}
