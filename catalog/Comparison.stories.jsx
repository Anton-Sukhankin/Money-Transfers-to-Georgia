import React, { useState } from 'react';
import { AppliedSummary, BankPicker, ContextSection, DataStatus, DetailIntro, EmptyState, ErrorState, ExtraConditions,
  LoadingState, OrderControl, Preparation, ResultCard, ResultList, ChoiceSheet } from 'transfer-monitor-ui/legacy';
import { banks, options, results, Scope } from './examples.jsx';

export default { id: 'comparison', title: 'Компоненты/Сравнение и состояния', decorators: [Scope] };

export function Bank() {
  const [selected, setSelected] = useState('all');
  return <BankPicker options={banks} selected={selected} onSelect={setSelected} />;
}
export function Conditions() {
  const [selected, setSelected] = useState(['plan']);
  return <ExtraConditions selected={selected} options={options} onChange={setSelected} />;
}
export function Summary() {
  const [notice, setNotice] = useState('');
  return <><AppliedSummary budget="150 000" bank="Bank of Georgia / SOLO" conditions={['Подписка РФ-банка']}
    onEdit={() => setNotice('Запрошено изменение применённых параметров')} /><output>{notice}</output></>;
}
export const Order = { name: 'Единственный порядок', render: () => <OrderControl label="По сумме получения" /> };
export function OrderChoice() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState('amount');
  const items = [{id:'amount', label:'По сумме получения'},{id:'name',label:'По названию · пример выбора'}];
  return <><OrderControl label={items.find(x => x.id === selected).label} onChoose={() => setOpen(true)} />
    <ChoiceSheet open={open} title="Порядок вариантов" selected={selected} options={items} onClose={() => setOpen(false)} onSelect={setSelected} /></>;
}
export function List() {
  const [opened, setOpened] = useState('');
  return <><ResultList results={results} onOpen={setOpened} />{opened && <output>Открытие варианта {opened}</output>}</>;
}
export function HistoricalCard() {
  const [opened, setOpened] = useState('');
  return <><ResultCard result={{id:'archive',method:'Платёжный агент · архивный снимок',received:'4 579,90',duration:'15–45 минут',
    condition:'На снимке условие о депозите относится к агенту. Применимость не подтверждена.'}} onOpen={setOpened} />{opened && <output>Запрошены подробности снимка</output>}</>;
}
export function Intro() {
  const [notice, setNotice] = useState('');
  return <><DetailIntro result={results[0]} context="Учебный пример" continueLabel="Посмотреть учебную инструкцию"
    onContinue={() => setNotice('Запрошена учебная инструкция')} /><output>{notice}</output></>;
}
export const BankContext = { name: 'Условие · область и источник', render: () =>
  <ContextSection title="Условия зачисления" scope="Архивная ветка Credo · транзит через BOG"
    summary="Банк получения и банк-посредник выполняют разные роли."
    detail="В архиве для этой ветки показан отдельный шаблон. Применимость к конкретному переводу не подтверждена."
    source="Архивный блок N02 · кадр 13" /> };
export const Documents = { name: 'Подготовка · документы и два шаблона', render: () => <div className="sections">
  <Preparation title="Прямой путь · BOG / TBC" steps={[{id:'income',text:'Подтверждение происхождения средств упомянуто в архиве. Требования для конкретной операции неизвестны.'}]}
    template="Пример структуры · прямое зачисление. Текст назначения подлежит подтверждению." source="Архив N01, N03 · кадры 12 и 14" />
  <Preparation title="Транзит · Credo" template="Пример структуры · отдельные сведения о посреднике и получателе." source="Архив N02 · кадр 13" />
  <Preparation title="Другие банки" /></div> };
export const Waiting = { name: 'Ожидание', render: () => <LoadingState context="Бюджет 150 000 RUB · Все банки" /> };
export function Empty() {
  const [notice, setNotice] = useState('');
  return <><EmptyState context="Для заданного бюджета и банка нет совпадений." onEdit={() => setNotice('Запрошено редактирование')} /><output>{notice}</output></>;
}
export function Failure() {
  const [notice, setNotice] = useState('');
  return <><ErrorState message="Сравнение прервано. Введённые параметры сохранены в этом образце."
    onRetry={() => setNotice('Запрошен повтор')} onEdit={() => setNotice('Запрошено редактирование')} /><output>{notice}</output></>;
}
export const Status = { name: 'Неизвестность, устаревание и конфликт', render: () => <div className="sections">
  <DataStatus state="unknown" message="Условия для выбранного канала не указаны." />
  <DataStatus state="stale" message="Время актуальности передано для образца состояния." source="Учебные данные" timestamp="Контрольная дата · 24 ноября" />
  <DataStatus state="conflict" message="Общая сводка и карточка карты / IBAN указывают разный статус." source="Архив X03 · кадры 01 и 06" />
</div> };

Bank.storyName = 'Выбор банка';
Conditions.storyName = 'Дополнительные условия';
Summary.storyName = 'Применённые параметры';
OrderChoice.storyName = 'Выбор порядка';
List.storyName = 'Список вариантов';
HistoricalCard.storyName = 'Карточка со сроком · архив';
Intro.storyName = 'Продолжение · заданное действие';
Empty.storyName = 'Пустая выдача';
Failure.storyName = 'Ошибка · повтор и редактирование';
