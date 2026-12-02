import React, { useLayoutEffect, useRef } from 'react';
import { enterPage } from './motion.js';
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

export function PickerDialog({ title, onClose, children, trigger }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('h1')?.focus({ preventScroll: true });
    const entrance = enterPage(dialog.querySelector('.paper-screen'));
    return () => {
      entrance?.cancel();
      dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);
  return <dialog ref={ref} className="paper-picker-dialog" aria-label={title}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    {children}
  </dialog>;
}
