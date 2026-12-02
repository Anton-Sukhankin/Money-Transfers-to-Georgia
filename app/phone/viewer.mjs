import { devices, fitDeviceToStage, syncDeviceBackdrop } from './devices.mjs';
import { previewDataMessage, previewDataReady, routeDataModes } from '../preview-data.mjs';

const device = document.querySelector('#device');
const stage = document.querySelector('.phone-stage');
const shell = document.querySelector('.device');
const page = document.querySelector('#page');
const dataMode = document.querySelector('#data-mode');
const appUrl = new URL(page.src);
const view = 'methods';

const query = new URLSearchParams(location.search);
const requestedDevice = query.get('device');
for (const [key, option] of Object.entries(routeDataModes)) dataMode.add(new Option(option.label, key));
if (Object.hasOwn(routeDataModes, query.get('data'))) dataMode.value = query.get('data');
for (const model of devices) device.add(new Option(model.name + ' · ' + model.width + ' px', model.id));
if (devices.some(model => model.id === requestedDevice)) device.value = requestedDevice;

function updateDevice() {
  shell.className = 'device device-' + device.value;
  const model = devices.find(item => item.id === device.value);
  document.title = page.title + ' · ' + model.name;
}

function updateUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('scenario');
  url.searchParams.delete('view');
  url.searchParams.set('device', device.value);
  url.searchParams.set('data', dataMode.value);
  history.replaceState(null, '', url);
}

device.addEventListener('change', () => {
  updateUrl();
  updateDevice();
});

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
page.src = appUrl.href;
updateUrl();
syncDeviceBackdrop(page.parentElement);
updateDevice();
const overlay = document.createElement('div');
overlay.className = 'preview-rules';
overlay.setAttribute('aria-hidden', 'true');
document.body.append(overlay);
let disconnectRules;

function paintRules() {
  const doc = page.contentDocument;
  const fields = doc?.querySelectorAll('.pe-bank-field[data-layout="entry"] button, .pe-budget[data-layout="entry"] .pe-input-box') ?? [];
  const frame = page.getBoundingClientRect();
  const scale = frame.width / (doc?.documentElement.clientWidth || 1);
  const modal = doc?.querySelector('dialog[open]');
  // On fractional-density displays use the shortest shared CSS/device pixel interval.
  let step = 1;
  while (step < 8 && Math.abs(step * devicePixelRatio - Math.round(step * devicePixelRatio)) > 0.001) step++;
  const paint = [];
  for (const field of fields) {
    const bounds = field.getBoundingClientRect();
    const scroller = field.closest('.paper-scroll-body').getBoundingClientRect();
    const active = field.matches('[data-error], :has(input:focus)');
    const replaced = !modal && !active && !matchMedia('(forced-colors: active)').matches;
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
  const sync = () => paintRules();
  for (const type of ['scroll', 'focusin', 'focusout']) {
    doc.addEventListener(type, sync, { capture: true, signal: events.signal });
  }
  const content = new MutationObserver(sync);
  content.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'data-error'] });
  const size = new ResizeObserver(sync);
  size.observe(page);
  disconnectRules = () => { events.abort(); content.disconnect(); size.disconnect(); };
  sync();
});
window.addEventListener('scroll', paintRules, { passive: true });
fitDeviceToStage(stage, shell, paintRules);
