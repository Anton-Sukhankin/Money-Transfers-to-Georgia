import { runLaunch } from './launch-transition.mjs';

const splash = document.querySelector('[data-transfer-loading="launch"]');
runLaunch(splash, () => import('./main.jsx').then(({ mountApplication }) => mountApplication()), () => {
  splash.remove();
  document.getElementById('root').inert = false;
});
