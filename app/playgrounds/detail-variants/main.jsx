import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { archiveRoutes } from '../results/tbc-example.mjs';
import { recipients, senders } from '../results-variants/banks.mjs';
import { parseBudget } from '../../model.mjs';
import { DetailPreview } from './preview.jsx';
import { variants } from './variants.mjs';
import './styles.css';

const query = new URLSearchParams(location.search);
const boardFrame = query.get('preview') === 'board';
const deviceFrame = query.get('embedded') === '1';
const inPreview = boardFrame || deviceFrame;
const budgetFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const initialVariant = Object.hasOwn(variants, query.get('variant')) ? query.get('variant') : 'summary';

function readChoice({ sender, bank, budget, method }) {
  const cents = parseBudget(budget);
  return {
    sender: senders.find(item => item.id === sender)?.id ?? 'alfa',
    bank: recipients.find(item => item.id === bank)?.id ?? 'tbc',
    budget: budgetFormat.format(cents === null ? 150000 : cents / 100),
    method: archiveRoutes.find(item => item.id === method)?.id ?? 'korona',
  };
}

const initialChoice = readChoice(Object.fromEntries(query));

function previewUrl(id) {
  const url = new URL(location.href);
  url.search = new URLSearchParams({ ...initialChoice, variant: id, preview: 'board' }).toString();
  return url.href;
}

function Board({ choice, onChoose, variant, onVariant }) {
  const frames = useRef(new Map());

  useEffect(() => {
    function send(target) { target?.postMessage({ type: 'detail-context', choice }, location.origin); }
    function receive(event) {
      if (event.origin !== location.origin || !Array.from(frames.current.values()).some(frame => frame.contentWindow === event.source)) return;
      if (event.data?.type === 'detail-variants-ready') send(event.source);
      if (event.data?.type === 'detail-choice' && event.data.choice) onChoose(readChoice(event.data.choice));
    }
    window.addEventListener('message', receive);
    frames.current.forEach(frame => send(frame.contentWindow));
    return () => window.removeEventListener('message', receive);
  }, [choice, onChoose]);

  return <div className="paper-ui board">
    <header className="board-head">
      <div><h1>Подробности перевода</h1><p>Экран 03 · Три компоновки на одном учебном примере</p></div>
      <label className="method-select">Способ перевода
        <select value={choice.method} onChange={event => onChoose({ ...choice, method: event.target.value })}>
          {archiveRoutes.map(item => <option key={item.id} value={item.id}>{item.method}</option>)}
        </select>
      </label>
    </header>
    <div className="variant-switch" role="group" aria-label="Компоновка экрана">
      {Object.entries(variants).map(([id, option]) => <button type="button" key={id}
        aria-pressed={variant === id} onClick={() => onVariant(id)}>{option.title}</button>)}
    </div>
    <div className="designs">{Object.entries(variants).map(([id, option]) =>
      <section className="design" key={id} data-variant={id} data-active={variant === id} aria-label={option.title}>
        <header className="design-head"><h2>{option.title}</h2><p>{option.question}</p></header>
        <iframe title={'Экран 03 · ' + option.title} src={previewUrl(id)} ref={frame => {
          if (frame) frames.current.set(id, frame); else frames.current.delete(id);
        }} />
      </section>)}</div>
  </div>;
}

function Lab() {
  const [choice, setChoice] = useState(initialChoice);
  const [variant, setVariant] = useState(initialVariant);
  useEffect(() => {
    const address = new URL(location.href);
    for (const [key, value] of Object.entries({ ...choice, variant })) address.searchParams.set(key, value);
    if (address.href !== location.href) history.replaceState(null, '', address);
  }, [choice, variant]);

  useEffect(() => {
    if (!inPreview || window.parent === window) return;
    function receive(event) {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      const data = event.data;
      if (boardFrame && data?.type === 'detail-context' && data.choice) setChoice(readChoice(data.choice));
      if (deviceFrame && data?.type === 'detail-variant' && Object.hasOwn(variants, data.variant)) setVariant(data.variant);
      if (deviceFrame && data?.type === 'detail-method' && archiveRoutes.some(route => route.id === data.method)) {
        setChoice(current => ({ ...current, method: data.method }));
      }
    }
    window.addEventListener('message', receive);
    window.parent.postMessage({ type: 'detail-variants-ready' }, location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);

  function choose(next) {
    const selection = readChoice(next);
    setChoice(selection);
    if (Object.keys(selection).some(field => selection[field] !== choice[field])) {
      const target = selection.method === choice.method ? '.transfer-input' : '.method-heading h1';
      requestAnimationFrame(() => document.querySelector(target)?.focus({ preventScroll: true }));
    }
    if (inPreview && window.parent !== window) {
      window.parent.postMessage({ type: 'detail-choice', choice: selection }, location.origin);
    }
  }
  if (inPreview) return <DetailPreview key={[variant, choice.method, choice.bank, choice.sender, choice.budget].join('/')}
    choice={choice} variant={variant} showStatus={boardFrame} onChoose={choose} />;
  return <Board choice={choice} onChoose={setChoice} variant={variant} onVariant={setVariant} />;
}

createRoot(document.querySelector('#lab')).render(<Lab />);
