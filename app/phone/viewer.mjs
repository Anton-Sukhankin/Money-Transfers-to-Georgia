import { mountDevicePreview } from './devices.mjs';
import { previewDataMessage, previewDataReady, routeDataModes } from '../preview-data.mjs';

const page = document.querySelector('#page');
const dataMode = document.querySelector('#data-mode');
const appUrl = new URL(page.dataset.src, document.baseURI);
const view = 'methods';

const query = new URLSearchParams(location.search);
for (const [key, option] of Object.entries(routeDataModes)) dataMode.add(new Option(option.label, key));
if (Object.hasOwn(routeDataModes, query.get('data'))) dataMode.value = query.get('data');

function updateUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('scenario');
  url.searchParams.delete('view');
  url.searchParams.set('data', dataMode.value);
  history.replaceState(null, '', url);
}

function sendPreviewData() {
  page.contentWindow.postMessage({ type: previewDataMessage, mode: dataMode.value, view }, appUrl.origin);
}

dataMode.addEventListener('change', () => {
  updateUrl();
  sendPreviewData();
});
window.addEventListener('message', event => {
  if (event.origin === appUrl.origin && event.source === page.contentWindow && event.data?.type === previewDataReady) {
    sendPreviewData();
  }
});
appUrl.searchParams.set('scenario', 'route-data');
appUrl.searchParams.set('view', view);
appUrl.searchParams.set('data', dataMode.value);
updateUrl();
const overlay = document.createElement('div');
overlay.className = 'preview-rules';
overlay.setAttribute('aria-hidden', 'true');
document.body.append(overlay);
let disconnectRules;
const pendingEntrances = new WeakSet();

function paintRules() {
  const doc = page.contentDocument;
  const fields = doc?.querySelectorAll('#root:not([inert]) :is(.pe-bank-field[data-layout="entry"] button, .pe-budget[data-layout="entry"] .pe-input-box)') ?? [];
  const frame = page.getBoundingClientRect();
  const scale = frame.width / (doc?.documentElement?.clientWidth || 1);
  const modal = doc?.querySelector('dialog[open]');
  const entering = fields[0]?.closest('.paper-screen')?.getAnimations()
    .find(animation => animation.id.startsWith('paper-page-') && animation.playState === 'running');
  if (entering && !pendingEntrances.has(entering)) {
    pendingEntrances.add(entering);
    entering.finished.then(paintRules, paintRules);
  }
  // On fractional-density displays use the shortest shared CSS/device pixel interval.
  let step = 1;
  while (step < 8 && Math.abs(step * devicePixelRatio - Math.round(step * devicePixelRatio)) > 0.001) step++;
  const paint = [];
  for (const field of fields) {
    const bounds = field.getBoundingClientRect();
    const scroller = field.closest('.paper-scroll-body').getBoundingClientRect();
    const active = field.matches('[data-error], :has(input:focus)');
    const replaced = scale > 0 && !modal && !entering && !active && !matchMedia('(forced-colors: active)').matches;
    field.toggleAttribute('data-preview-rule', replaced);
    if (!replaced || bounds.bottom <= scroller.top || bounds.bottom > scroller.bottom) continue;
    const bottom = frame.top + bounds.bottom * scale;
    const top = Math.round((bottom - 1) / step) * step;
    if (top < frame.top + scroller.top * scale || top + 1 > frame.top + scroller.bottom * scale) continue;
    paint.push({ top, left: frame.left + bounds.left * scale, width: bounds.width * scale,
      color: doc.defaultView.getComputedStyle(field, '::after').backgroundColor });
  }
  while (overlay.childElementCount > paint.length) overlay.lastElementChild.remove();
  paint.forEach(({ top, left, width, color }, index) => {
    const rule = overlay.children[index] ?? overlay.appendChild(document.createElement('i'));
    Object.assign(rule.style, { top: top + 'px', left: left + 'px', width: width + 'px', backgroundColor: color });
  });
}

page.addEventListener('load', () => {
  disconnectRules?.();
  const doc = page.contentDocument;
  const events = new AbortController();
  const size = new ResizeObserver(() => paintRules());
  let observedForm;
  const sync = () => {
    const form = doc.querySelector('.pe-entry-underline .pe-form');
    if (form !== observedForm) {
      observedForm = form;
      size.disconnect();
      size.observe(page);
      if (form) {
        const screen = form.closest('.paper-screen');
        // The phone iframe can stay the same size while the form is laid out again.
        for (const node of screen.querySelectorAll('.paper-pinned-header, .paper-scroll-body, .pe-entry-fields, .pe-conditions, .pe-footer')) {
          size.observe(node);
        }
      }
    }
    paintRules();
  };
  for (const type of ['scroll', 'focusin', 'focusout']) {
    doc.addEventListener(type, sync, { capture: true, signal: events.signal });
  }
  const content = new MutationObserver(sync);
  // Includes the top padding set by the form after its first layout.
  content.observe(doc.documentElement, { subtree: true, childList: true, attributes: true,
    attributeFilter: ['open', 'data-error', 'style', 'class'] });
  doc.fonts.addEventListener('loadingdone', sync, { signal: events.signal });
  disconnectRules = () => { events.abort(); content.disconnect(); size.disconnect(); };
  sync();
});
window.addEventListener('scroll', paintRules, { passive: true });
mountDevicePreview(page, paintRules);
page.src = appUrl.href;
