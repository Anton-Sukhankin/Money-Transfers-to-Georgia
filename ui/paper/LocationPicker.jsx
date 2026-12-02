import React, { useState } from 'react';
import { PaperHeader, PaperScreen } from './base.jsx';
import { PickerDialog, PickerTools } from './PickerDialog.jsx';

function mapSource(point) {
  const location = point.coordinates?.join(',') || new URL(point.mapUrl).searchParams.get('query');
  const parameters = new URLSearchParams({ q: location, z: '17', hl: 'ru', output: 'embed' });
  return 'https://www.google.com/maps?' + parameters;
}

export function LocationPicker({ title, description, points, renderMark, emptyText, onClose, trigger }) {
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState(null);
  const term = query.trim().toLocaleLowerCase('ru');
  const visible = points.filter(point => (point.name + ' ' + point.address).toLocaleLowerCase('ru').includes(term));
  const closeMap = () => setSelection(null);

  return <>
    <PickerDialog title={title} trigger={trigger} onClose={onClose}>
      <PaperScreen className="pe-bank-picker pd-pickup-picker">
        <div className="pe-picker-content">
          <PickerTools title={title} description={description} onClose={onClose}
            searchLabel="Поиск по названию или адресу" query={query} onQuery={setQuery} />
          <div className="pe-banks">
            {visible.map(point => <button type="button" key={point.id} className="pe-bank pd-pickup-link"
              aria-haspopup="dialog" onClick={event => setSelection({ point, trigger: event.currentTarget })}>
              {renderMark(point)}
              <span className="pd-pickup-copy"><span>{point.name}</span><small>{point.address}</small></span>
            </button>)}
          </div>
          {visible.length === 0 && <p role="status" className="pe-no-banks">{emptyText}</p>}
        </div>
      </PaperScreen>
    </PickerDialog>
    {selection && <PickerDialog title={'Карта · ' + selection.point.name} trigger={selection.trigger} onClose={closeMap}>
      <PaperScreen className="pd-location-map">
        <PaperHeader title={selection.point.name} description={selection.point.address} onBack={closeMap} />
        <iframe title={'Google Карты · ' + selection.point.name + ' · ' + selection.point.address}
          src={mapSource(selection.point)} sandbox="allow-scripts allow-same-origin"
          referrerPolicy="strict-origin-when-cross-origin" />
      </PaperScreen>
    </PickerDialog>}
  </>;
}
