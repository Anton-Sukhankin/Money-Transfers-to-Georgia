const splash = document.querySelector('[data-transfer-loading="launch"]');
const phoneScreen = window.frameElement?.closest('.device-screen');

function centerLogoInPhone() {
  const { paddingTop, paddingBottom } = phoneScreen.ownerDocument.defaultView.getComputedStyle(phoneScreen);
  const offset = (parseFloat(paddingBottom) - parseFloat(paddingTop)) / 2;
  splash.style.setProperty('--launch-logo-offset', offset + 'px');
}

if (phoneScreen) {
  centerLogoInPhone();
  window.addEventListener('resize', centerLogoInPhone);
}

// Hold the splash until both the opening pause and the first render have finished.
const hold = new Promise(resolve => setTimeout(resolve, 2000));
const ready = import('./main.jsx').then(({ mountApplication }) => mountApplication());

Promise.all([hold, ready]).then(async () => {
  splash.setAttribute('data-leaving', '');
  await Promise.allSettled(splash.getAnimations().map(animation => animation.finished));
  window.removeEventListener('resize', centerLogoInPhone);
  splash.remove();
  document.getElementById('root').inert = false;
});
