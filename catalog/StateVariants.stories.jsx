import React, { useState } from 'react';
import { AppliedSummary, BankPicker, ExtraConditions, ErrorState, ResultCard, ResultList, BudgetField } from 'transfer-monitor-ui/legacy';
import { banks, options, results, Scope } from './examples.jsx';
export default { id: 'variants', title: 'Состояния/Граничные примеры', decorators:[Scope] };

export function MissingAmount() {
  const [notice, setNotice] = useState('');
  return <><ResultCard result={{id:'missing',method:'Получение по номеру карты или на банковский счёт в Грузии',received:null,
    condition:'Сумма и срок для этого канала пока неизвестны.'}} onOpen={() => setNotice('Запрошены подробности')} /><output>{notice}</output></>;
}
export function DisabledChoices() {
  const [bank, setBank] = useState('all');
  const [selected, setSelected] = useState(['time','plan']);
  return <div className="sections"><BankPicker selected={bank} onSelect={setBank} options={[banks[0],{...banks[1],disabled:true}]} />
    <ExtraConditions options={[options[0],{...options[1],disabled:true}]} selected={selected} onChange={setSelected} /></div>;
}
export function OneResult() {
  const [notice, setNotice] = useState('');
  return <div className="stack"><AppliedSummary bank="Все банки" budget="150 000" onEdit={() => setNotice('Изменить параметры')} />
    <ResultList results={results.slice(0,1)} onOpen={() => setNotice('Открыть подробности')} /><output>{notice}</output></div>;
}
export function LongInput() {
  const [value, setValue] = useState('123 456 789 012 345 678,90');
  return <BudgetField value={value} onChange={setValue} error="Проверьте введённое значение. В этом образце показано длинное сообщение при открытой клавиатуре." />;
}
export function Recovery() {
  const [notice, setNotice] = useState('');
  return <><ErrorState message="Измените параметры для повторного сравнения." onEdit={() => setNotice('Запрошено редактирование')} /><output>{notice}</output></>;
}

MissingAmount.storyName = 'Неизвестная сумма';
DisabledChoices.storyName = 'Недоступные варианты';
OneResult.storyName = 'Один результат';
LongInput.storyName = 'Длинная сумма и ошибка';
Recovery.storyName = 'Ошибка · только редактирование';
