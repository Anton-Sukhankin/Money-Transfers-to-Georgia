import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PaperDetail, PaperHeader, PaperResultList, PaperResultsState, PaperSort } from 'transfer-monitor-ui';
import { exampleOrders, orderedExampleItems, paperExampleItems } from '../../../ui/paper/data.mjs';
import { readComparison } from '../../PaperFlow.jsx';
import { readParameters, parameterQuery } from '../../comparison-location.mjs';
import indicators from '../../phone/status-indicators.svg';
import { recipients, senders } from './banks.mjs';
import { Editor } from './editor.jsx';
import { Summary } from './summary.jsx';
import './styles.css';

const variants = { compact: 'Компактная сводка', columns: 'Банки рядом', stages: 'Два этапа' };
const editVariants = { route: 'Маршрут с карандашом', receipt: 'Сумма и параметры' };
const allVariants = { ...variants, ...editVariants };
const query = new URLSearchParams(location.search);
const embedded = query.get('embedded') === '1';
const initial = readParameters(query) ?? { budget: '150 000', bank: 'tbc', conditions: [] };
initial.sender = senders.find(bank => bank.id === query.get('sender'))?.id ?? 'alfa';

function Lab() {
  const [snapshot, setSnapshot] = useState(() => readComparison(initial));
  const [variant, setVariant] = useState(Object.hasOwn(allVariants, query.get('variant')) ? query.get('variant') : 'compact');
  const comparingEdit = Object.hasOwn(editVariants, variant);
  const visibleVariants = Object.entries(comparingEdit ? editVariants : variants);
  const [sort, setSort] = useState(Object.hasOwn(exampleOrders, query.get('sort')) ? query.get('sort') : 'amount');
  const [editor, setEditor] = useState(null);
  const [detail, setDetail] = useState(null);
  const articleRefs = useRef({});
  const returnPosition = useRef(null);
  const { parameters } = snapshot;
  const archive = snapshot.results === paperExampleItems;
  const results = archive ? orderedExampleItems(sort) : snapshot.results;
  const sender = senders.find(item => item.id === parameters.sender);
  const recipient = recipients.find(item => item.id === parameters.bank);
  const sourceNote = 'Банк отправителя показан для сравнения макетов и не влияет на расчёт.';

  useEffect(() => {
    const url = new URL(location.href);
    url.search = parameterQuery(parameters);
    url.searchParams.set('sender', parameters.sender);
    url.searchParams.set('variant', variant);
    url.searchParams.set('sort', archive ? sort : 'amount');
    if (embedded) url.searchParams.set('embedded', '1');
    history.replaceState(null, '', url);
  }, [variant, parameters, sort, archive]);

  useEffect(() => {
    if (!embedded || window.parent === window) return;
    function message(event) {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data?.type === 'results-variant' && Object.hasOwn(allVariants, event.data.variant)) setVariant(event.data.variant);
    }
    window.addEventListener('message', message);
    window.parent.postMessage({ type: 'results-variants-ready' }, location.origin);
    return () => window.removeEventListener('message', message);
  }, []);

  function openMethod(id, method) {
    const viewport = articleRefs.current[id];
    returnPosition.current = viewport.scrollTop;
    setDetail({ variant: id, method });
    requestAnimationFrame(() => {
      viewport.scrollTop = 0;
      viewport.querySelector('h1')?.focus({ preventScroll: true });
    });
  }
  function closeMethod() {
    const viewport = articleRefs.current[detail.variant];
    const method = detail.method;
    setDetail(null);
    requestAnimationFrame(() => {
      viewport.scrollTop = returnPosition.current || 0;
      viewport.querySelector('.pr-row[data-method="' + method + '"]')?.focus({ preventScroll: true });
    });
  }
  function apply(next) {
    const viewport = articleRefs.current[editor.variant];
    setSnapshot(readComparison(next));
    setSort('amount');
    setDetail(null);
    setEditor(null);
    requestAnimationFrame(() => {
      viewport.scrollTop = 0;
      viewport.querySelector('h1')?.focus({ preventScroll: true });
    });
  }

  return <div className={'paper-ui rv-lab' + (embedded ? ' rv-embedded' : '')}>
    <header className="rv-lab-head">
      {!embedded && <h1>Варианты перевода · Экран 02</h1>}
      <p>{sourceNote}</p>
      {!embedded && <nav className="rv-series" aria-label="Серия сравнения">
        <button type="button" aria-pressed={!comparingEdit} onClick={() => setVariant('compact')}>Компоновки выдачи</button>
        <button type="button" aria-pressed={comparingEdit} onClick={() => setVariant('route')}>Редактирование параметров</button>
      </nav>}
    </header>
    <nav className="rv-switch" aria-label="Компоновка выдачи">
      {visibleVariants.map(([id, name]) => <button type="button" key={id}
        aria-pressed={variant === id} onClick={() => setVariant(id)}>{name}</button>)}
    </nav>
    <div className={'rv-designs' + (comparingEdit ? ' rv-two-designs' : '')}>{visibleVariants.map(([id, name]) => {
      const item = detail?.variant === id && results.find(row => row.id === detail.method);
      const edit = () => setEditor({ variant: id, initialPage: false });
      return <article className="rv-design" key={id} data-variant={id} data-active={variant === id} aria-label={name}>
        <h2>{name}</h2>
        <div className="rv-frame">
          <div className="rv-status" aria-hidden="true"><span>9:41</span><img src={indicators} alt="" /></div>
          <div className="rv-viewport" ref={node => { articleRefs.current[id] = node; }}>
            {item ? <PaperDetail key={item.id} item={item} parameters={parameters} onBack={closeMethod} onEdit={edit} /> :
              <div className="rv-results">
                <PaperHeader title="Варианты перевода" description={results.length > 1 ? 'Сравните суммы и сроки' : undefined}
                  onBack={() => setEditor({ variant: id, initialPage: true })} />
                {results.length ? <>
                  <Summary variant={id} sender={sender} recipient={recipient} budget={parameters.budget} onEdit={edit} />
                  {archive && <PaperSort value={sort} options={Object.keys(exampleOrders)} onChange={setSort} />}
                  <PaperResultList results={results} onOpen={method => openMethod(id, method)} />
                </> : <PaperResultsState state={snapshot.state} description={snapshot.description} onEdit={edit} />}
              </div>}
          </div>
        </div>
      </article>;
    })}</div>
    {editor && <div className="rv-editor"><Editor parameters={parameters} initialPage={editor.initialPage}
      onClose={() => setEditor(null)} onApply={apply} /></div>}
  </div>;
}

createRoot(document.getElementById('lab')).render(<Lab />);
