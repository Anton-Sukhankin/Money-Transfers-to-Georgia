import { devices, fitDeviceToStage, syncDeviceBackdrop } from './devices.mjs';
import { previewDataMessage, previewDataReady, routeDataModes, routeDataViews } from '../preview-data.mjs';

const device = document.querySelector('#device');
const stage = document.querySelector('.phone-stage');
const shell = document.querySelector('.device');
const page = document.querySelector('#page');
const scenario = document.querySelector('#scenario');
const dataMode = document.querySelector('#data-mode');
const appUrl = new URL(page.src);
let frameScenario;

const query = new URLSearchParams(location.search);
const requestedDevice = query.get('device');
const savedScenario = query.get('view');
if (Array.from(scenario.options).some(option => option.value === savedScenario)) scenario.value = savedScenario;
for (const [key, option] of Object.entries(routeDataModes)) dataMode.add(new Option(option.label, key));
if (Object.hasOwn(routeDataModes, query.get('data'))) dataMode.value = query.get('data');
for (const model of devices) device.add(new Option(model.name + ' · ' + model.width + ' px', model.id));
if (devices.some(model => model.id === requestedDevice)) device.value = requestedDevice;

function updateDevice() {
  shell.className = 'device device-' + device.value;
  const model = devices.find(item => item.id === device.value);
  document.title = page.title + ' · ' + model.name;
}

device.addEventListener('change', () => {
  const url = new URL(location.href);
  url.searchParams.set('device', device.value);
  history.replaceState(null, '', url);
  updateDevice();
});

function sendPreviewData() {
  if (frameScenario === 'route-data') {
    page.contentWindow.postMessage({ type: previewDataMessage, mode: dataMode.value, view: scenario.value }, appUrl.origin);
  }
}

function updateScenario() {
  const view = scenario.value;
  const usesData = routeDataViews.includes(view);
  dataMode.disabled = !usesData;
  const url = new URL(location.href);
  url.searchParams.set('scenario', 'route-data');
  url.searchParams.set('view', view);
  url.searchParams.set('data', dataMode.value);
  history.replaceState(null, '', url);
  const nextFrameScenario = usesData ? 'route-data' : view;
  if (nextFrameScenario === frameScenario) {
    sendPreviewData();
    return;
  }
  frameScenario = nextFrameScenario;
  const source = new URL(appUrl);
  if (usesData) {
    source.searchParams.set('scenario', 'route-data');
    source.searchParams.set('view', view);
    source.searchParams.set('data', dataMode.value);
  } else if (view === 'diagnostic') {
    source.searchParams.set('scenario', 'diagnostic');
  } else {
    source.searchParams.set('fail', view === 'fail-first' ? 'first' : 'edit');
  }
  page.src = source.href;
}

scenario.addEventListener('change', updateScenario);
dataMode.addEventListener('change', updateScenario);
window.addEventListener('message', event => {
  if (event.origin === appUrl.origin && event.source === page.contentWindow && event.data?.type === previewDataReady) {
    sendPreviewData();
  }
});
updateScenario();
syncDeviceBackdrop(page.parentElement);
updateDevice();
fitDeviceToStage(stage, shell);
