import React, { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { PaperFlow } from './PaperFlow.jsx';
import { routeDataModes, routeDataViews } from './preview-data.mjs';
import './paper-app.css';

const query = new URLSearchParams(location.search);
const routeData = query.get('scenario') === 'route-data';
const dataMode = query.get('data');
const dataView = query.get('view');

function Application({ onReady }) {
  useLayoutEffect(onReady, [onReady]);
  return <PaperFlow
    reference={!routeData && !query.has('fail') && query.get('scenario') !== 'diagnostic'}
    routeData={routeData}
    initialDataMode={Object.hasOwn(routeDataModes, dataMode) ? dataMode : undefined}
    initialDataView={routeDataViews.includes(dataView) ? dataView : undefined}
    fail={query.get('fail')} pageTitles />;
}

export function mountApplication() {
  const root = createRoot(document.getElementById('root'));
  return new Promise(resolve => root.render(<Application onReady={resolve} />));
}
