import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AmountEditor, PaperBankPicker, PaperEntry, PaperResults, PaperDetail } from 'transfer-monitor-ui';
import { exampleOrders, modelDetailItem, paperExampleItems } from '../ui/paper/data.mjs';
import { compare, initial, parseBudget, validate } from './model.mjs';
import { screenScroller } from '../shared/screen-scroll.mjs';
import { enterPage } from '../ui/paper/motion.js';
import { referenceComparison, referenceTargetComparison } from './reference-comparison.mjs';
import { routeDataComparison } from './route-data-comparison.mjs';
import { previewDataMessage, previewDataReady, routeDataModes, routeDataViews } from './preview-data.mjs';
import { getUsdtDetail, getUsdtOffers } from './usdt-offers.mjs';
import { UsdtOffers, UsdtDetail } from './UsdtScreens.jsx';
import { TransferLoading } from './TransferLoading.jsx';

const emptyBanks = { ...initial, sender: null, bank: null, currency: 'RUB' };
const blankParameters = { ...emptyBanks, budget: '' };
const wholeRubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

export function readComparison(parameters) {
  const model = compare(parameters);
  const archive = parameters.bank === 'tbc' && parseBudget(parameters.budget) === 15000000 && !parameters.conditions.length;
  const results = archive ? paperExampleItems : model.results.map(modelDetailItem);
  return {
    parameters: { ...model.params, budget: model.displayBudget },
    results,
    exampleOrder: archive,
    state: results.length ? 'ready' : parameters.conditions.length ? 'unsupported' : 'empty',
    description: model.emptyKind === 'budget'
      ? 'При таком бюджете после комиссии не остаётся денег для обмена. Попробуйте увеличить сумму.' : undefined,
  };
}

export function PaperFlow({ reference = false, routeData = false, initialParameters = reference || routeData ? blankParameters : emptyBanks,
  initialScreen = 'entry', initialMethod, initialPanel, initialDataMode = 'partial', initialDataView = 'withdrawal',
  fail = '', onSubmitParameters, pageTitles = false }) {
  const [dataOptions, setDataOptions] = useState({ mode: initialDataMode, view: initialDataView });
  const receiveTarget = !onSubmitParameters && (reference || (routeData && dataOptions.view === 'methods'));
  function compareCurrent(parameters, options = dataOptions) {
    if (routeData) return routeDataComparison(parameters, options);
    if (reference && parameters.currency === 'GEL') return referenceTargetComparison(parameters);
    return reference ? referenceComparison(parameters) : readComparison(parameters);
  }
  const [screen, setScreen] = useState(initialScreen);
  const [draft, setDraft] = useState(initialParameters);
  const [snapshot, setSnapshot] = useState(() => ['detail', 'results'].includes(initialScreen) ? compareCurrent(initialParameters) : null);
  const [detailId, setDetailId] = useState(initialMethod);
  const [koronaForm, setKoronaForm] = useState('account');
  const [offerId, setOfferId] = useState(null);
  const [usdtForm, setUsdtForm] = useState('cash');
  const [editingField, setEditingField] = useState(null);
  const [openingPanel, setOpeningPanel] = useState(initialPanel);
  const [sort, setSort] = useState('amount');
  const [editorOrigin, setEditorOrigin] = useState('results');
  const [attempt, setAttempt] = useState(initialParameters);
  const [error, setError] = useState('');
  const [comparisonCycle, setComparisonCycle] = useState(0);
  const pendingComparison = useRef(null);
  const failOnce = useRef(fail);
  const attemptOrigin = useRef(null);
  const container = useRef(null);
  const returnFocus = useRef({});
  const fieldTrigger = useRef(null);
  const firstRender = useRef(true);
  const direction = useRef('forward');
  const finishComparison = useCallback(() => {
    const complete = pendingComparison.current;
    pendingComparison.current = null;
    complete?.();
  }, []);
  const finishOpeningDetails = useCallback(() => {
    setScreen(current => {
      if (current === 'opening-detail') return 'detail';
      if (current === 'opening-offer-detail') return 'offer-detail';
      return current;
    });
  }, []);

  useLayoutEffect(() => {
    const scope = container.current;
    const heading = scope?.querySelector('h1, [role="status"]');
    if (pageTitles) document.title = heading?.textContent?.trim() || 'Переводы в Грузию';
    if (firstRender.current) { firstRender.current = false; return; }
    const saved = returnFocus.current[screen];
    delete returnFocus.current[screen];
    const buttons = scope?.querySelectorAll('button') || [];
    const target = saved && Array.from(buttons).find(button => saved.field ? button.dataset.field === saved.field :
      saved.offer ? button.dataset.offer === saved.offer :
      saved.method ? button.dataset.method === saved.method :
      (button.getAttribute('aria-label') || button.textContent) === saved.name);
    screenScroller(scope).scrollTop = saved?.y ?? 0;
    if (target) target.focus({ preventScroll: true });
    else if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    const animation = screen !== 'loading' && enterPage(scope.querySelector('.paper-screen'), direction.current);
    return () => { if (animation) animation.cancel(); };
  }, [screen, pageTitles]);

  function rememberOrigin(trigger = document.activeElement) {
    returnFocus.current[screen] = { method: trigger?.dataset.method, offer: trigger?.dataset.offer,
      name: trigger?.getAttribute('aria-label') || trigger?.textContent,
      y: screenScroller(container.current).scrollTop };
  }
  function change(next) { setDraft(next); setError(''); }
  function submit(parameters = draft, options = dataOptions, usdtOrigin = null) {
    const message = validate(parameters);
    if (message || (parameters.currency === 'GEL' && !receiveTarget)) {
      setError(message || 'Расчёт в лари пока недоступен.');
      container.current?.querySelector('input[inputmode="decimal"], input[inputmode="numeric"]')?.focus();
      return;
    }
    if (!parameters.bank) return;
    const editedBank = fieldTrigger.current?.dataset.field;
    const bankReturn = (editedBank === 'sender' || editedBank === 'bank') &&
      { field: editedBank, y: screenScroller(container.current).scrollTop };
    setEditingField(null);
    fieldTrigger.current = null;
    setDraft(parameters);
    if (onSubmitParameters) { onSubmitParameters(parameters); return; }
    attemptOrigin.current = usdtOrigin;
    setAttempt(parameters);
    setError('');
    direction.current = 'refresh';
    pendingComparison.current = () => {
      if (failOnce.current === (snapshot ? 'edit' : 'first')) {
        failOnce.current = '';
        setScreen('error');
        return;
      }
      const next = compareCurrent(parameters, options);
      setSnapshot(next);
      setSort('amount');
      attemptOrigin.current = null;
      if (usdtOrigin && next.results.some(item => item.id === 'usdt')) {
        const catalog = offersFor(next, options.mode);
        const keepOffer = usdtOrigin === 'offer-detail' && catalog.offers.some(offer => offer.id === offerId);
        if (!keepOffer) setOfferId(null);
        const destination = keepOffer ? 'offer-detail' : 'offers';
        if (bankReturn) returnFocus.current[destination] = bankReturn;
        setScreen(destination);
        return;
      }
      setDetailId(null);
      setOfferId(null);
      setUsdtForm('cash');
      returnFocus.current = bankReturn ? { results: bankReturn } : {};
      setScreen('results');
    };
    setComparisonCycle(current => current + 1);
    setScreen('loading');
  }
  useEffect(() => {
    if (!routeData || window.parent === window) return;
    function onPreviewData(event) {
      if (event.source !== window.parent || event.origin !== window.location.origin ||
          event.data?.type !== previewDataMessage) return;
      const { mode, view } = event.data;
      if (!Object.hasOwn(routeDataModes, mode) || !routeDataViews.includes(view) ||
          (mode === dataOptions.mode && view === dataOptions.view)) return;
      const options = { mode, view };
      setDataOptions(options);
      setKoronaForm('account');
      if (screen === 'loading' || screen === 'error') submit(attempt, options);
      else if (snapshot) submit(snapshot.parameters, options);
    }
    window.addEventListener('message', onPreviewData);
    return () => window.removeEventListener('message', onPreviewData);
  });
  useEffect(() => {
    if (routeData && window.parent !== window) {
      window.parent.postMessage({ type: previewDataReady }, window.location.origin);
    }
  }, [routeData]);
  function edit(field, trigger, amount) {
    if (['sender', 'bank', 'budget', 'receipt'].includes(field) && snapshot) {
      fieldTrigger.current = trigger ?? document.activeElement;
      const parameters = snapshot.parameters;
      const editReceipt = field === 'receipt';
      const useGel = editReceipt && receiveTarget && (!routeData || dataOptions.mode !== 'verified');
      setDraft(useGel && parameters.currency !== 'GEL' ? { ...parameters, currency: 'GEL', budget: amount ?? '' } : parameters);
      setEditingField(editReceipt ? 'budget' : field);
      return;
    }
    rememberOrigin(field?.currentTarget || trigger);
    direction.current = 'forward';
    setDraft(screen === 'error' ? attempt : snapshot.parameters);
    setError('');
    setEditorOrigin(screen === 'detail' ? 'detail' : 'results');
    setScreen(snapshot ? 'editor' : 'entry');
  }
  function cancelField() {
    setEditingField(null);
    const trigger = fieldTrigger.current;
    fieldTrigger.current = null;
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  }
  function back() {
    direction.current = 'back';
    pendingComparison.current = null;
    if ((screen === 'loading' || screen === 'error') && attemptOrigin.current && snapshot) {
      setDraft(snapshot.parameters);
      setError('');
      setScreen(attemptOrigin.current);
      attemptOrigin.current = null;
      return;
    }
    if (screen === 'editor') { setScreen(editorOrigin); return; }
    if (screen === 'offer-detail') { setScreen('offers'); return; }
    if (screen === 'offers') { setScreen('results'); return; }
    if (screen === 'detail' || (screen === 'error' && snapshot)) { setScreen('results'); return; }
    setDraft(screen === 'error' ? attempt : snapshot?.parameters || draft);
    setKoronaForm('account');
    setOfferId(null);
    setUsdtForm('cash');
    setSnapshot(null);
    setError('');
    setScreen('entry');
  }
  function offersFor(comparison, mode) {
    if (comparison.parameters.currency === 'GEL') {
      return { status: 'ready', offers: [comparison.usdtTargetOffer].filter(Boolean), message: '' };
    }
    return getUsdtOffers(comparison.parameters, routeData ? mode : 'complete');
  }
  const onUsdtPath = screen === 'offers' || screen === 'offer-detail';
  const targetMode = snapshot?.parameters.currency === 'GEL';
  const catalog = snapshot && (onUsdtPath || offerId)
    ? offersFor(snapshot, dataOptions.mode) : null;
  const offer = catalog?.offers.find(item => item.id === offerId);
  const usdtResult = screen === 'results' && offer && !targetMode ? getUsdtDetail(offer, usdtForm, snapshot.parameters) : null;
  const results = snapshot?.results.map(item => {
    if (item.id === 'korona' && snapshot.koronaForms) return snapshot.koronaForms[koronaForm];
    if (item.id === 'usdt' && usdtResult) {
      const referenceMinor = item.evaluation?.referenceAmount?.value?.minor;
      let lossPercent = usdtResult.amount ? item.lossPercent : null;
      if (usdtForm === 'account') {
        lossPercent = usdtResult.amountMinor != null && referenceMinor > 0
          ? percent.format((referenceMinor - usdtResult.amountMinor) * 100 / referenceMinor) : null;
      }
      return { ...item, amount: usdtResult.amount, amountUnknown: !usdtResult.amount, listTime: usdtResult.timing,
        lossPercent };
    }
    return item;
  });
  const selected = results?.find(item => item.id === detailId);
  function openMethod(id, trigger) {
    rememberOrigin(trigger);
    direction.current = 'forward';
    setOpeningPanel(undefined);
    setDetailId(id);
    if (id === 'usdt' && (reference || routeData)) {
      setScreen('offers');
    } else {
      setScreen('opening-detail');
    }
  }
  function openOffer(id, trigger) {
    rememberOrigin(trigger);
    direction.current = 'forward';
    setOfferId(id);
    setScreen('opening-offer-detail');
  }
  if (screen === 'opening-detail' || screen === 'opening-offer-detail') {
    return <div ref={container} className="paper-flow"><TransferLoading onComplete={finishOpeningDetails} /></div>;
  }
  const isEntry = screen === 'entry' || screen === 'editor';
  const exampleOrder = snapshot?.exampleOrder;
  const orderedResults = exampleOrder
    ? exampleOrders[sort].map(id => results.find(item => item.id === id))
    : results;
  const displayResults = targetMode && orderedResults
    ? [...orderedResults].sort((a, b) => a.requiredRubMinor - b.requiredRubMinor)
    : usdtResult && sort === 'amount'
    ? [...orderedResults].sort((a, b) => (parseBudget(b.amount) ?? -1) - (parseBudget(a.amount) ?? -1))
    : orderedResults;
  const loadingOrError = screen === 'loading' || screen === 'error';
  return <div ref={container} className="paper-flow">
    {isEntry && <PaperEntry key={screen} value={draft} onChange={change} onCompare={() => submit(draft)}
      onBack={screen === 'editor' ? back : undefined} editor={screen === 'editor'} error={error}
      sendingOnly={(reference || routeData) && !receiveTarget} receiveTarget={receiveTarget}
      canCompare={!(reference || routeData) || Boolean(draft.sender && parseBudget(draft.budget))}
      subscriptionLimit={50000} />}
    {!isEntry && <div>
      {screen !== 'detail' && !onUsdtPath && <PaperResults
        key={screen === 'loading' ? comparisonCycle : 'results'}
        parameters={loadingOrError ? { ...attempt, budget: wholeRubles.format(parseBudget(attempt.budget) / 100) } : snapshot.parameters}
        state={loadingOrError ? screen : snapshot.state} stateDescription={loadingOrError ? undefined : snapshot.description}
        results={displayResults} sort={sort}
        sortOptions={exampleOrder ? Object.keys(exampleOrders) : ['amount']} onSort={setSort}
        onOpen={openMethod}
        onEdit={edit} onBack={back} onLoadComplete={finishComparison}
        onRetry={() => submit(attempt, dataOptions, attemptOrigin.current)} />}
      {screen === 'detail' && selected && <PaperDetail key={selected.id} item={selected} parameters={snapshot.parameters}
        receiptForm={koronaForm} onReceiptForm={selected.id === 'korona' && snapshot.koronaForms ? setKoronaForm : undefined}
        onBack={back} onEdit={edit} initialPanel={openingPanel} />}
      {onUsdtPath && (screen === 'offer-detail' && offer
        ? <UsdtDetail offer={offer} parameters={snapshot.parameters} form={targetMode ? 'cash' : usdtForm}
            onForm={targetMode ? undefined : setUsdtForm}
            onChangeOffer={back} onEdit={edit} onBack={back} />
        : <UsdtOffers catalog={catalog} parameters={snapshot.parameters} onEdit={edit} onOpen={openOffer} onBack={back} />)}
    </div>}
    {(editingField === 'sender' || editingField === 'bank') && <PaperBankPicker modal
      kind={editingField === 'sender' ? 'sender' : 'recipient'} selected={draft[editingField]}
      onConfirm={id => submit({ ...draft, [editingField]: id }, dataOptions, onUsdtPath ? screen : null)} onClose={cancelField} />}
    {editingField === 'budget' && <AmountEditor budget={draft.budget} initialCurrency={draft.currency}
      sendingOnly={(reference || routeData) && !receiveTarget} receiveTarget={receiveTarget}
      onClose={cancelField} onApply={(budget, currency) =>
        submit({ ...draft, budget, currency }, dataOptions, onUsdtPath ? screen : null)} />}
  </div>;
}
