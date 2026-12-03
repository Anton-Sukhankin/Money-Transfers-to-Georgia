import React, { useLayoutEffect, useRef } from 'react';
import { dismissSheet, moveSheet } from './motion.js';
import { useDialogBack } from './dialogBack.js';
import { PaperHeader } from './base.jsx';

export function PickerTools({ title, description, headingRef, onClose, searchLabel, query, onQuery }) {
  return <div className="pe-bank-picker-tools">
    <PaperHeader headingRef={headingRef} title={title} description={description} close onBack={onClose} />
    <label className="pe-bank-search">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 3.5 3.5" />
      </svg>
      <input type="search" aria-label={searchLabel} placeholder={searchLabel}
        value={query} onChange={event => onQuery(event.target.value)} />
    </label>
  </div>;
}

export function PickerDialog({ title, onClose, onBackStep, children, trigger }) {
  const ref = useRef(null);
  const leaving = useRef(false);
  useDialogBack(ref);
  function finish(action = onClose) {
    if (leaving.current) return;
    leaving.current = true;
    const dialog = ref.current;
    dismissSheet(dialog, action, 'picker');
  }
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('h1')?.focus({ preventScroll: true });
    const entrance = moveSheet(dialog, false, 'picker');
    return () => {
      entrance?.cancel();
      dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);
  return <dialog ref={ref} className="paper-picker-dialog" aria-label={title}
    onClickCapture={event => {
      if (leaving.current) { event.stopPropagation(); event.preventDefault(); }
    }}
    onCancel={event => {
      event.preventDefault();
      if (leaving.current) return;
      if (onBackStep) onBackStep();
      else finish();
    }}>
    {children(finish)}
  </dialog>;
}
