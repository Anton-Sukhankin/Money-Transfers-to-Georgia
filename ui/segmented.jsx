import React, { useId } from 'react';

export function SegmentedControl({ label, items, selected, onSelect }) {
  const id = useId();
  const available = items.filter(item => !item.disabled);
  const active = available.find(item => item.id === selected) ?? available[0];
  if (!active) return null;

  function activate(item) {
    if (item.id !== active.id) onSelect(item.id);
  }

  function navigate(event) {
    const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
    const position = buttons.indexOf(event.target);
    if (position < 0) return;

    let next;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const direction = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
      const step = event.key === 'ArrowRight' ? direction : -direction;
      next = (position + step + buttons.length) % buttons.length;
    } else return;

    event.preventDefault();
    buttons[next].focus();
    activate(available[next]);
  }

  return <div className="stack">
    <div className="segments" role="tablist" aria-label={label} onKeyDown={navigate}>
      {items.map((item, index) => <button key={item.id} className="segment" type="button" role="tab"
        id={id + '-tab-' + index} aria-controls={id + '-panel-' + index} aria-selected={item.id === active.id}
        disabled={item.disabled} tabIndex={item.id === active.id ? 0 : -1} onClick={() => activate(item)}>
        {item.label}
      </button>)}
    </div>
    {items.map((item, index) => <div key={item.id} className="segment-panel" role="tabpanel"
      id={id + '-panel-' + index} aria-labelledby={id + '-tab-' + index}
      hidden={item.id !== active.id} tabIndex={item.id === active.id ? 0 : -1}>
      {item.content}
    </div>)}
  </div>;
}
