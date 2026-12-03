import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { parseBudget, validate } from '../../app/model.mjs';
import { PaperBack, PaperButton, PaperHeader } from './base.jsx';
import { BudgetField, CurrencyList, QuickAmounts } from './entry.jsx';
import { PaperNotice } from './detail.jsx';
import { ScrollLayout } from './ScrollLayout.jsx';
import { dismissSheet, moveSheet } from './motion.js';
import { useModalStep } from './useModalStep.js';
import { useSheetSwipe } from './useSheetSwipe.js';
import { useDialogBack } from './dialogBack.js';
import './amount-editor.css';

export function AmountEditor({ budget, initialCurrency = 'RUB', onApply, onClose, sendingOnly = false, receiveTarget = false }) {
  const [draft, setDraft] = useState(budget ?? '');
  const [currency, setCurrency] = useState(initialCurrency);
  const [picking, setPicking] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null);
  const input = useRef(null);
  const currencyButton = useRef(null);
  const pickerHeading = useRef(null);
  const continueButton = useRef(null);
  const surface = useRef(null);
  const [pickerSurface, popPicker] = useModalStep(picking);
  const closing = useRef(false);
  const focusOnReturn = useRef('amount');
  const currencyDrafts = useRef({});
  const titleId = useId();
  const unavailable = currency === 'GEL' && !receiveTarget;
  const original = parseBudget(budget) ?? String(budget ?? '').trim();
  const current = parseBudget(draft) ?? String(draft ?? '').trim();
  const dirty = currency !== initialCurrency || current !== original;
  useDialogBack(dialog);
  useSheetSwipe(surface, back, !picking && !confirmDiscard);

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
    const entrance = moveSheet(surface.current);
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      entrance.cancel();
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const target = confirmDiscard ? continueButton : picking ? pickerHeading : (unavailable || focusOnReturn.current === 'currency') ? currencyButton : input;
    target.current?.focus({ preventScroll: true });
  }, [picking, unavailable, confirmDiscard]);

  function finish(action = onClose) {
    if (closing.current) return;
    closing.current = true;
    dismissSheet(surface.current, action);
  }
  function back() {
    if (closing.current) return true;
    if (picking) {
      popPicker(() => { focusOnReturn.current = 'currency'; setPicking(false); });
    } else if (confirmDiscard) {
      setConfirmDiscard(false);
    } else if (dirty) {
      setConfirmDiscard(true);
    } else {
      finish();
      return true;
    }
    return false;
  }
  function selectCurrency(code) {
    popPicker(() => {
      if (receiveTarget && code !== currency) {
        currencyDrafts.current[currency] = draft;
        setDraft(currencyDrafts.current[code] ?? '');
        setError('');
      }
      focusOnReturn.current = code === 'RUB' || receiveTarget ? 'amount' : 'currency';
      setCurrency(code);
      setPicking(false);
    });
  }
  function changeDraft(value) {
    setError('');
    setDraft(value);
  }
  function apply(event) {
    event.preventDefault();
    if (closing.current || confirmDiscard) return;
    if (unavailable) { setPicking(true); return; }
    const message = validate({ budget: draft, currency });
    if (message && !sendingOnly) {
      setError(message);
      input.current?.focus();
      return;
    }
    if (!message) finish(() => onApply(draft, currency));
  }

  return <dialog ref={dialog} className="paper-ui paper-amount-editor" data-picker={picking || undefined}
    aria-label={picking ? 'Выберите валюту' : undefined} aria-labelledby={picking ? undefined : titleId}
    onCancel={event => { event.preventDefault(); back(); }}
    onClickCapture={event => {
      if (closing.current) { event.preventDefault(); event.stopPropagation(); }
    }}
    onClick={event => { if (!picking && event.target === event.currentTarget) back(); }}>
    <form ref={surface} className="paper-editor-sheet" onSubmit={apply} inert={picking} aria-hidden={picking || undefined}>
      <ScrollLayout header={<header><h2 id={titleId}>{confirmDiscard ? 'Сбросить изменения суммы?' : 'Изменить сумму'}</h2>
        {!confirmDiscard && <PaperBack close onClick={back} />}</header>}>
        {confirmDiscard ? <>
          <PaperButton ref={continueButton} onClick={() => setConfirmDiscard(false)}>Продолжить ввод</PaperButton>
          <PaperButton className="pe-reset" onClick={() => finish()}>Сбросить изменения</PaperButton>
        </> : <><BudgetField variant="entry" amount={draft} currency={currency} onAmount={changeDraft} onCurrency={() => setPicking(true)}
          error={unavailable ? '' : error} receiveTarget={receiveTarget} amountRef={input} currencyRef={currencyButton} />
        {unavailable
          ? <PaperNotice>Расчёт по сумме получения пока недоступен. Укажите сумму отправки в рублях.</PaperNotice>
          : <QuickAmounts variant="entry" extended amount={draft} currency={currency} receiveTarget={receiveTarget}
            onSelect={changeDraft} amountRef={input} />}
        <PaperButton type="submit" disabled={sendingOnly && Boolean(validate({ budget: draft }))}>
          {unavailable ? 'Выбрать валюту' : 'Применить'}
        </PaperButton></>}
      </ScrollLayout>
    </form>
    {picking && <div ref={pickerSurface} className="paper-editor-picker">
      <ScrollLayout header={<PaperHeader title="Выберите валюту" onBack={back} headingRef={pickerHeading} />}>
        <CurrencyList currency={currency} onSelect={selectCurrency} sendingOnly={sendingOnly} receiveTarget={receiveTarget} inAmountEditor />
      </ScrollLayout>
    </div>}
  </dialog>;
}
