export function runLaunch(splash, prepare, onComplete) {
  const view = splash.ownerDocument.defaultView;
  const phoneScreen = view.frameElement?.closest('.device-screen');
  function centerLogo() {
    const { paddingTop, paddingBottom } = phoneScreen.ownerDocument.defaultView.getComputedStyle(phoneScreen);
    const offset = (parseFloat(paddingBottom) - parseFloat(paddingTop)) / 2;
    splash.style.setProperty('--launch-logo-offset', offset + 'px');
  }
  if (phoneScreen) {
    centerLogo();
    view.addEventListener('resize', centerLogo);
  }

  let active = true;
  let timer;
  const hold = new Promise(resolve => { timer = view.setTimeout(resolve, 2000); });
  function dispose() {
    active = false;
    view.clearTimeout(timer);
    view.removeEventListener('resize', centerLogo);
  }

  // End the splash only after the initial pause and the first render.
  Promise.all([hold, prepare()]).then(async () => {
    if (!active) return;
    splash.setAttribute('data-leaving', '');
    await Promise.allSettled(splash.getAnimations().map(animation => animation.finished));
    if (!active) return;
    dispose();
    onComplete();
  });
  return dispose;
}
