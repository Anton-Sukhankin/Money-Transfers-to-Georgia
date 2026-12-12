import React, { useLayoutEffect, useRef, useState } from 'react';
import { PaperFlow } from '../app/PaperFlow.jsx';
import { runLaunch } from '../app/launch-transition.mjs';
import launchWordmark from '../app/launch-wordmark.svg';
import '../app/launch.css';

export default { title: 'Основной путь/Переводы в Грузию', id: 'paper-flow', parameters: { layout: 'fullscreen' } };

function AppFlowPreview() {
  return <PaperFlow routeData initialDataView="methods" initialDataMode="complete" />;
}

function LaunchPreview() {
  const splash = useRef(null);
  const [launching, setLaunching] = useState(true);
  useLayoutEffect(() => runLaunch(splash.current, () => Promise.resolve(), () => setLaunching(false)), []);

  return <>
    {launching && <div ref={splash} className="transfer-loading" data-transfer-loading="launch" role="status" aria-label="Запускаем приложение">
      <div className="app-launch-logo" aria-hidden="true">
        <span><img src={launchWordmark} width={128} height={26} alt="" /></span>
        <span><img src={launchWordmark} width={128} height={26} alt="" /></span>
      </div>
    </div>}
    <main id="root" inert={launching}><AppFlowPreview /></main>
  </>;
}

export const Main = { name: 'От бюджета до получения', render: () => <AppFlowPreview /> };
export const Launch = { name: 'Стартовая заставка', render: () => <LaunchPreview /> };
export const Retry = { name: 'Повторить расчёт', render: () => <PaperFlow fail="first" /> };
