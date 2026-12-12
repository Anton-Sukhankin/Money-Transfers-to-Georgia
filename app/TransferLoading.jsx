import React, { useId, useLayoutEffect, useRef } from 'react';
import { playTransferLoading, restingCards } from './transfer-loading.mjs';
import './transfer-loading.css';

const palette = [
  ['#a9eb86', '#55bf54', '#36a960'],
  ['#80db9b', '#21a979', '#1b9164'],
  ['#ceef93', '#83d263', '#6db859'],
];

function Cascade() {
  const id = useId();
  return <span className="transfer-loading-deck" aria-hidden="true">
    {palette.map(([light, dark, edge], index) => {
      const gradient = id + '-' + index;
      return <svg key={edge} className="transfer-loading-card" style={restingCards[index]}
        viewBox="-32 -32 64 64" width="64" height="64">
        <defs>
          <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="-26" y1="-17" x2="18" y2="15">
            <stop stopColor={light} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
        </defs>
        <rect x="-27" y="-15.5" width="51" height="34" rx="6" fill={edge} />
        <rect x="-25.5" y="-18" width="51" height="34" rx="6" fill={'url(#' + gradient + ')'} />
        <rect x="-20" y="-12" width="9" height="6.5" rx="1.6" fill="#ffffffda" />
        <rect x="-20" y="7" width="17" height="2.5" rx="1.25" fill="#ffffffd9" />
        <rect x="1" y="7" width="8" height="2.5" rx="1.25" fill="#fff9" />
      </svg>;
    })}
  </span>;
}

export function TransferLoading({ kind = 'detail', onComplete }) {
  const surface = useRef(null);

  useLayoutEffect(() => {
    const motion = playTransferLoading(surface.current);
    if (!motion) { onComplete?.(); return; }
    let active = true;
    motion.finished.then(() => { if (active) onComplete?.(); });
    return () => { active = false; motion.cancel(); };
  }, [onComplete]);

  return <div ref={surface} className="transfer-loading" data-transfer-loading={kind} role="status"
    aria-label={kind === 'comparison' ? 'Сравниваем варианты' : 'Открываем подробности'}>
    <Cascade />
  </div>;
}
