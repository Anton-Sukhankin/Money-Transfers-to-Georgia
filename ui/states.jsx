import React from 'react';
import { Action } from './primitives.jsx';

export function LoadingState({ context }) {
  return <div className="panel tint status" role="status"><strong>Сравниваем варианты…</strong>
    {context && <p className="description">{context}</p>}</div>;
}

export function EmptyState({ onEdit, context }) {
  return <section className="panel status"><h2 className="subhead">Подходящих вариантов нет</h2>
    {context && <p className="description">{context}</p>}<Action kind="secondary" onClick={onEdit}>Изменить параметры</Action></section>;
}

export function ErrorState({ message, onRetry, onEdit }) {
  return <section className="panel status"><h2 className="subhead">Не удалось получить результат</h2>
    <p role="alert" className="error">{message}</p>
    {onRetry && <Action onClick={onRetry}>Повторить</Action>}
    {onEdit && <Action kind="secondary" onClick={onEdit}>Изменить параметры</Action>}</section>;
}

const statusLabels = { unknown: 'Нет подтверждения', stale: 'Данные устарели', conflict: 'Источники расходятся' };

export function DataStatus({ state, message, source, timestamp }) {
  return <aside className="panel status"><strong className="warning">{statusLabels[state]}</strong>
    {message && <p className="description">{message}</p>}{source && <p className="caption">{source}</p>}
    {timestamp && <p className="caption">{timestamp}</p>}
  </aside>;
}
