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

function syncPreviewScale(scale) {
  const smoothDividers = scale < 1 || !Number.isInteger(devicePixelRatio);
  page.contentDocument?.documentElement?.toggleAttribute('data-smooth-preview-dividers', smoothDividers);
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
page.addEventListener('load', () => syncPreviewScale(Number(shell.style.getPropertyValue('--scale') || 1)));
page.src = appUrl.href;
updateUrl();
syncDeviceBackdrop(page.parentElement);
updateDevice();
fitDeviceToStage(stage, shell, syncPreviewScale);
