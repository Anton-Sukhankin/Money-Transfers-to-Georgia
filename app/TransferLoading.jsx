import React, { useLayoutEffect, useRef } from 'react';
import { playTransferLoading } from './transfer-loading.mjs';
import './transfer-loading.css';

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
    <span className="transfer-loading-dots" aria-hidden="true">
      <i className="transfer-loading-dot" /><i className="transfer-loading-dot" /><i className="transfer-loading-dot" />
    </span>
  </div>;
}
