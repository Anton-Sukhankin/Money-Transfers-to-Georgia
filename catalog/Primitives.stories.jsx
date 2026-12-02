import React, { useId, useRef, useState } from 'react';
import { BudgetPresets } from 'transfer-monitor-ui/legacy';
import { Action, BudgetField, ChoiceRow, FieldMessage, Header, InfoGroup, Money, SelectField } from '../ui/primitives.jsx';
import '../ui/styles.css';

export default { id: 'primitives', title: 'Компоненты/Базовые', decorators: [
  Story => <main className="tm" lang="ru"><div className="page stack"><Story /></div></main>
] };

export const Amounts = { name: 'Сумма · обычная, длинная, неизвестная', render: () => <>
  <Money prominent value="4 410,00" currency="GEL" /><Money value="123 456 789 012,34" currency="RUB" /><Money currency="GEL" /></> };

export function Buttons() {
  const [pressed, setPressed] = useState('');
  const act = e => setPressed(e.currentTarget.getAttribute('aria-label') || e.currentTarget.textContent);
  return <><Action onClick={act}>Применить</Action><Action kind="secondary" onClick={act}>Отменить</Action>
    <Action kind="text" onClick={act}>Изменить параметры</Action><Action kind="icon" icon="back" label="Назад" onClick={act} />
    <Action disabled>Продолжить</Action><output>{pressed}</output></>;
}

export const Messages = { name: 'Пояснение и ошибка поля', render: () => <>
  <FieldMessage>Расходы входят в бюджет.</FieldMessage><FieldMessage error>Введите сумму в рублях и проверьте разделитель дробной части.</FieldMessage></> };

function BudgetExample({ initial = '', error }) {
  const [value, setValue] = useState(initial);
  return <BudgetField value={value} onChange={setValue} error={error} />;
}
export const Budget = { name: 'Бюджет · ввод', render: () => <BudgetExample /> };
export const BudgetError = { name: 'Бюджет · многострочная ошибка', render: () =>
  <BudgetExample initial="150 000," error="После запятой укажите дробную часть суммы. Проверьте введённый бюджет." /> };

const presetAmounts = ['30 000', '100 000', '150 000', '350 000'].map(value => ({ value, label: value + '\u00a0₽' }));

export function AmountPresets() {
  const [value, setValue] = useState('150 000');
  const digits = value.replace(/\s/g, '');
  const selected = presetAmounts.find(option => option.value.replace(/ /g, '') === digits)?.value;
  return <div className="field">
    <BudgetField value={value} onChange={setValue} help="" />
    <BudgetPresets options={presetAmounts} selected={selected} onSelect={setValue} />
  </div>;
}

export function BankField() {
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const control = useRef(null);
  const options = useId();
  return <><SelectField label="Банк получения" value={value} controlRef={control}
    expanded={open} controls={options} onOpen={() => setOpen(previous => !previous)} />
    <div id={options} hidden={!open}><ChoiceRow selected={Boolean(value)} onChoose={() => {
      setValue('Bank of Georgia / SOLO'); setOpen(false); control.current?.focus();
    }}>Bank of Georgia / SOLO</ChoiceRow></div></>;
}

export function Choices() {
  const [value, setValue] = useState('Все банки');
  return <>{['Все банки','Bank of Georgia / SOLO','Недоступный вариант'].map((item, i) =>
    <ChoiceRow key={item} selected={item === value} disabled={i === 2} onChoose={() => setValue(item)}>{item}</ChoiceRow>)}</>;
}

export const Facts = { name: 'Группа сведений', render: () =>
  <InfoGroup title="Параметры варианта" rows={[{label:'Банк получения',value:'Bank of Georgia / SOLO'},{label:'Срок',value:null}]} /> };
export function Navigation() {
  const [last, setLast] = useState('');
  return <><Header title="Банк получения" onBack={() => setLast('Назад')} /><Header title="Параметры" close onBack={() => setLast('Закрыть')} /><Header title="Сравнение" /><output>{last}</output></>;
}

Buttons.storyName = 'Действия и фокус';
AmountPresets.storyName = 'Бюджет · быстрые суммы';
BankField.storyName = 'Поле выбора банка';
Choices.storyName = 'Выбор одного пункта';
Navigation.storyName = 'Заголовок и возврат';
