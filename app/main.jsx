import React from 'react';
import { createRoot } from 'react-dom/client';
import { PaperFlow } from './PaperFlow.jsx';
import { parameterQuery, readParameters } from './comparison-location.mjs';
import { routeDataModes, routeDataViews } from './preview-data.mjs';
import './paper-app.css';

const query = new URLSearchParams(location.search);
const fromPlayground = query.get('from') === 'playground';
const routeData = query.get('scenario') === 'route-data';
const dataMode = query.get('data');
const dataView = query.get('view');
function returnToPlayground(parameters) {
  const next = parameterQuery(parameters);
  if (query.get('example') === 'tbc') next.set('example', 'tbc');
  location.assign('./playgrounds/results/?' + next);
}

createRoot(document.getElementById('root')).render(<PaperFlow
  reference={!routeData && !fromPlayground && !query.has('fail') && query.get('scenario') !== 'diagnostic'}
  routeData={routeData}
  initialDataMode={Object.hasOwn(routeDataModes, dataMode) ? dataMode : undefined}
  initialDataView={routeDataViews.includes(dataView) ? dataView : undefined}
  initialParameters={fromPlayground ? readParameters(query) ?? undefined : undefined}
  onSubmitParameters={fromPlayground ? returnToPlayground : undefined}
  fail={query.get('fail')} pageTitles />);
