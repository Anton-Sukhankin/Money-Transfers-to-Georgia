export const devices = [
  { id: 'iphone-14', name: 'iPhone 14', width: 390 },
  { id: 'galaxy-s8', name: 'Galaxy S8', width: 360 },
  { id: 'google-pixel-6-pro', name: 'Pixel 6 Pro', width: 412 },
];

export function mountDevicePreview(page, onScale) {
  const device = document.querySelector('#device');
  const stage = document.querySelector('.phone-stage');
  const shell = document.querySelector('.device');
  const requestedDevice = new URLSearchParams(location.search).get('device');

  for (const model of devices) device.add(new Option(model.name + ' · ' + model.width + ' px', model.id));
  if (devices.some(model => model.id === requestedDevice)) device.value = requestedDevice;

  function updateDevice() {
    const url = new URL(location.href);
    url.searchParams.set('device', device.value);
    history.replaceState(null, '', url);
    shell.className = 'device device-' + device.value;
    const model = devices.find(item => item.id === device.value);
    document.title = page.title + ' · ' + model.name;
  }

  device.addEventListener('change', updateDevice);
  updateDevice();
  syncDeviceBackdrop(page.parentElement);
  fitDeviceToStage(stage, shell, onScale);
}

// The simulated system bar lives outside the app iframe, beyond its native ::backdrop.
export function syncDeviceBackdrop(screen) {
  let unbind = () => {};
  function bindFrame(frame) {
    unbind();
    screen.style.removeProperty('--device-modal-shade');
    screen.style.removeProperty('--device-loading-surface');
    screen.style.removeProperty('--device-loading-fade');
    const doc = frame?.contentDocument;
    if (!doc) return;
    const win = doc.defaultView;
    let scheduled = 0;
    function sync() {
      const loading = doc.querySelector('[data-transfer-loading]');
      const style = loading && doc.defaultView.getComputedStyle(loading);
      const leaving = loading?.hasAttribute('data-leaving');
      if (leaving) screen.style.setProperty('--device-loading-fade', style.animationDuration + ' ' + style.animationTimingFunction);
      else screen.style.removeProperty('--device-loading-fade');
      if (loading && !leaving) screen.style.setProperty('--device-loading-surface', style.backgroundColor);
      else screen.style.removeProperty('--device-loading-surface');
      if (leaving || (!loading && doc.querySelector('#root:not([inert])')?.firstElementChild)) {
        screen.removeAttribute('data-launch-pending');
      }
      const dialogs = doc.querySelectorAll('dialog:modal:not(.currency-page, .paper-picker-dialog)');
      const layers = Array.from(dialogs, (dialog, index) => {
        const color = win.getComputedStyle(dialog, '::backdrop').backgroundColor;
        const step = dialog.querySelector('.paper-editor-picker');
        if (step) {
          const coveredFrom = Math.min(100, Math.max(0, step.getBoundingClientRect().left / win.innerWidth * 100)) + '%';
          const uncovered = (1 - Number(win.getComputedStyle(step).opacity)) * 100 + '%';
          return `linear-gradient(to right, ${color} ${coveredFrom}, color-mix(in srgb, ${color} ${uncovered}, transparent) ${coveredFrom})`;
        }
        return index === 0 ? color : `linear-gradient(${color}, ${color})`;
      });
      if (layers.length) screen.style.setProperty('--device-modal-shade', layers.reverse().join(', '));
      else screen.style.removeProperty('--device-modal-shade');
      // Sample the same frame as the iframe, including an interrupted or scrubbed transition.
      if (!scheduled && dialogs.length && doc.getAnimations().some(animation =>
        /^paper-(sheet|step)-/.test(animation.id) && ['running', 'paused'].includes(animation.playState))) {
        scheduled = win.requestAnimationFrame(() => { scheduled = 0; sync(); });
      }
    }
    const observer = new MutationObserver(records => {
      if (records.some(record => record.attributeName !== 'style' || record.target.matches('dialog'))) sync();
    });
    observer.observe(doc, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'data-leaving', 'data-picker', 'style'] });
    doc.addEventListener('paper-modal-motion', sync);
    unbind = () => {
      observer.disconnect();
      doc.removeEventListener('paper-modal-motion', sync);
      win.cancelAnimationFrame(scheduled);
    };
    sync();
  }
  function onLoad(event) {
    if (event.target.tagName === 'IFRAME') bindFrame(event.target);
  }
  screen.addEventListener('load', onLoad, true);
  bindFrame(screen.querySelector('iframe'));
  return () => {
    unbind();
    screen.removeEventListener('load', onLoad, true);
    screen.style.removeProperty('--device-modal-shade');
    screen.style.removeProperty('--device-loading-surface');
    screen.style.removeProperty('--device-loading-fade');
  };
}

export function fitDeviceToStage(stage, shell, onScale) {
  function fit() {
    if (!shell.offsetWidth || !shell.offsetHeight) return;
    const scale = Math.min(1, stage.clientWidth / shell.offsetWidth, stage.clientHeight / shell.offsetHeight);
    shell.style.setProperty('--scale', String(scale));
    onScale?.(scale);
  }
  const observer = new ResizeObserver(fit);
  observer.observe(stage);
  observer.observe(shell);
  fit();
  return () => observer.disconnect();
}
