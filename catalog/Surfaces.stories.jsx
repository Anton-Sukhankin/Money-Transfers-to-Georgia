import React, { useState } from 'react';
import { Action, ActionArea, CostBreakdown, ResultCard, SegmentedControl } from 'transfer-monitor-ui/legacy';
import { costs, DetailExample, EditorExample, FormExample, results, Scope, SheetExample } from './examples.jsx';

export default { id: 'surfaces', title: 'Компоненты/Композиции', decorators: [Scope] };
export const Editor = { name: 'Редактор · черновик, выбор, отмена и применение', render: EditorExample };
export const Sheet = { name: 'Панель · выбор и возврат фокуса', render: SheetExample };
export const Form = { name: 'Начальная форма', render: FormExample };
export const Detail = { name: 'Подробности · учебный вариант A', render: DetailExample };
export const Costs = { name: 'Расходы · EX-05', render: () => <CostBreakdown rows={costs} /> };
export function Result() {
  const [opened, setOpened] = useState('');
  return <><ResultCard result={results[0]} onOpen={setOpened} />{opened && <output>Открытие варианта {opened}</output>}</>;
}
export function Actions() {
  const [notice, setNotice] = useState('');
  return <ActionArea><Action onClick={() => setNotice('Применено')}>Применить</Action>
    <Action kind="secondary" onClick={() => setNotice('Отменено')}>Отменить</Action><output>{notice}</output></ActionArea>;
}

function SegmentsExample({ longLabels = false }) {
  const [selected, setSelected] = useState('costs');
  const items = [
    { id: 'costs', label: longLabels ? 'Расходы и сумма получения' : 'Расходы', content: <CostBreakdown rows={costs} /> },
    { id: 'terms', label: longLabels ? 'Условия выбранного банка' : 'Условия',
      content: <p className="description">В учебном примере нужен собственный счёт в банке получения.</p> },
  ];
  if (longLabels) items.splice(1, 0, { id: 'preparation', label: 'Подготовка недоступна', disabled: true });
  return <SegmentedControl label="Раздел подробностей" items={items} selected={selected} onSelect={setSelected} />;
}

export const Segments = { name: 'Сегментный переключатель', render: () => <SegmentsExample /> };
export const SegmentsLong = { name: 'Сегменты · длинные подписи и недоступный пункт', render: () => <SegmentsExample longLabels /> };

Result.storyName = 'Краткая карточка · EX-05';
Actions.storyName = 'Область действий';
