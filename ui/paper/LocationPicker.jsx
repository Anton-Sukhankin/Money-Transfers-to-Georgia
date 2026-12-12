import React, { useLayoutEffect, useRef, useState } from 'react';
import { PaperHeader, PaperScreen } from './base.jsx';
import { PickerDialog, PickerTools } from './PickerDialog.jsx';
import { useModalStep } from './useModalStep.js';
import { MapLoading } from './MapLoading.jsx';

function mapSource(point) {
  const location = point.coordinates?.join(',') || new URL(point.mapUrl).searchParams.get('query');
  const parameters = new URLSearchParams({ q: location, z: '17', hl: 'ru', output: 'embed' });
  return 'https://www.google.com/maps?' + parameters;
}

function LocationMap({ selection }) {
  const [loading, setLoading] = useState(true);
  return <div className="pd-map-area">
    <iframe title={'Google Карты · ' + selection.name + ' · ' + selection.address}
      src={mapSource(selection)} sandbox="allow-scripts allow-same-origin" referrerPolicy="strict-origin-when-cross-origin"
      onLoad={() => setLoading(false)} />
    {loading && <MapLoading />}
  </div>;
}

export function LocationPicker({ title, description, points, renderMark, emptyText, onClose, trigger }) {
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState(null);
  const mapHeading = useRef(null);
  const triggerRow = useRef(null);
  const [mapSurface, popMap] = useModalStep(Boolean(selection));
  const term = query.trim().toLocaleLowerCase('ru');
  const visible = points.filter(point => (point.name + ' ' + point.address).toLocaleLowerCase('ru').includes(term));
  const closeMap = () => popMap(() => setSelection(null));
  useLayoutEffect(() => {
    if (selection) mapHeading.current.focus({ preventScroll: true });
    else if (triggerRow.current) triggerRow.current.focus({ preventScroll: true });
  }, [selection]);

  return <PickerDialog title={selection ? 'Карта · ' + selection.name : title} trigger={trigger}
    onBackStep={selection ? closeMap : undefined} onClose={onClose}>
    {finish => <><PaperScreen className="pe-bank-picker pd-pickup-picker" inert={Boolean(selection)} aria-hidden={selection ? true : undefined}
      pinnedHeader={<PickerTools title={title} description={description} onClose={() => finish()}
        searchLabel="Поиск по названию или адресу" query={query} onQuery={setQuery} />}>
      <div className="pe-banks">
        {visible.map(point => <button type="button" key={point.id} data-point={point.id} className="pe-bank pd-pickup-link"
          onClick={event => {
            triggerRow.current = event.currentTarget;
            setSelection(point);
          }}>
          {renderMark(point)}
          <span className="pd-pickup-copy"><span>{point.name}</span><small>{point.address}</small></span>
        </button>)}
      </div>
      {visible.length === 0 && <p role="status" className="pe-no-banks">{emptyText}</p>}
    </PaperScreen>
    {selection && <div className="paper-map-step" ref={mapSurface}>
      <PaperScreen className="pd-location-map"
        pinnedHeader={<PaperHeader title={selection.name} description={selection.address} headingRef={mapHeading} onBack={closeMap} />}>
        <LocationMap key={selection.id} selection={selection} />
      </PaperScreen>
    </div>}</>}
  </PickerDialog>;
}
