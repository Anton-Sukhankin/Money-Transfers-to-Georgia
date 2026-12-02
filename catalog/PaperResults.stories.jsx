import React, { useState } from 'react';
import {
  PaperScreen, PaperSort, PaperLossNote, PaperResultRow,
  PaperResultList, PaperResults, PaperResultsState,
} from 'transfer-monitor-ui';
import { exampleOrders, orderedExampleItems, paperExampleItems } from '../ui/paper/data.mjs';
import { PaperFlow } from '../app/PaperFlow.jsx';

const parameters = { bank: 'tbc', budget: '150 000', currency: 'RUB', conditions: [] };
const options = Object.keys(exampleOrders);

export default {
  id: 'paper-results',
  title: 'Светлая библиотека/02 Варианты перевода',
  component: PaperResults,
  parameters: { layout: 'fullscreen', docs: { description: {
    component: 'Строки получают готовые данные выбранного сравнения. Порядок способов передаёт потребитель. В историях используются фиксированные демонстрационные порядки для проверки взаимодействия.',
  } } },
};

function ExampleFlow({ start = 'ready', one = false }) {
  const initialParameters = {
    ...parameters, sender: !one && start === 'ready' ? 'alfa' : null,
    budget: one ? '2 500' : start === 'empty' ? '1 500' : parameters.budget,
    conditions: start === 'unsupported' ? ['night', 'subscription'] : [],
  };
  return <PaperFlow initialParameters={initialParameters}
    initialScreen={['loading', 'error'].includes(start) ? start : 'results'} />;
}

export const Found = { name: 'Варианты найдены', render: () => <ExampleFlow /> };
export const Single = { name: 'Найден один способ', render: () => <ExampleFlow one /> };
export const Loading = { name: 'Идёт расчёт', render: () => <ExampleFlow start="loading" /> };
export const Empty = { name: 'Нет подходящих способов', render: () => <ExampleFlow start="empty" /> };
export const Unsupported = { name: 'Нет расчёта для условий', render: () => <ExampleFlow start="unsupported" /> };
export const ErrorState = { name: 'Ошибка и повторный расчёт', render: () => <ExampleFlow start="error" /> };

function Specimen({ children }) {
  return <PaperScreen className="pr-screen pr-screen-ready paper-specimen">{children}</PaperScreen>;
}

function SortPreview() {
  const [sort, setSort] = useState('amount');
  return <Specimen>
    <PaperSort value={sort} options={options} onChange={setSort} />
    <output>Первый способ в примере: {orderedExampleItems(sort)[0].name}</output>
  </Specimen>;
}
export const Sorting = { name: 'Сортировка', render: () => <SortPreview /> };

function RowsPreview({ results, singleRow = false }) {
  const [opened, setOpened] = useState(null);
  const open = id => setOpened(results.find(item => item.id === id));
  return <Specimen>
    {singleRow
      ? <PaperResultRow result={results[0]} onOpen={open} />
      : <PaperResultList results={results} onOpen={open} />}
    {opened && <output>Выбран способ: {opened.name}. К получению {opened.amount} GEL.</output>}
  </Specimen>;
}
export const Row = {
  name: 'Строка способа', args: { name: 'Золотая Корона', time: '15–60 минут',
    amount: '4 570,44', lossPercent: '3,4' },
  render: ({ name, time, amount, lossPercent }) =>
    <RowsPreview singleRow results={[{ id: 'korona', name, amount, lossPercent, time }]} />,
};
export const ResultList = { name: 'Список и количество', render: () => <RowsPreview results={paperExampleItems} /> };
export const LossReference = { name: 'Пояснение к потерям', render: () => <Specimen><PaperLossNote /></Specimen> };

function StatePreview({ state }) {
  const [action, setAction] = useState('');
  return <Specimen>
    <PaperResultsState state={state} onEdit={() => setAction('Открыты параметры сравнения')}
      onRetry={() => setAction('Запрошен повторный расчёт')} />
    <output>{action}</output>
  </Specimen>;
}
export const StateContent = {
  name: 'Содержимое состояния',
  args: { state: 'error' },
  argTypes: { state: { control: 'select', options: ['error', 'empty', 'unsupported', 'loading'] } },
  render: ({ state }) => <StatePreview key={state} state={state} />,
};
