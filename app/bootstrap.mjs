// Hold the splash until both the opening pause and the first render have finished.
const hold = new Promise(resolve => setTimeout(resolve, 2000));
const ready = import('./main.jsx').then(({ mountApplication }) => mountApplication());

Promise.all([hold, ready]).then(async () => {
  const splash = document.querySelector('[data-transfer-loading="launch"]');
  splash.setAttribute('data-leaving', '');
  await Promise.allSettled(splash.getAnimations().map(animation => animation.finished));
  splash.remove();
  document.getElementById('root').inert = false;
});
