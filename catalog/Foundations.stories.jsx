import React, { useState } from 'react';
import { BudgetField, FieldMessage, Money } from 'transfer-monitor-ui/legacy';
import 'transfer-monitor-ui/legacy/styles';

export default { id: 'foundations', title: 'Основания/Образцы' };

export const Typography = {
  name: 'Типографика',
  render: function TypographySamples() {
    const [budget, setBudget] = useState('150 000');
    return <main className="tm" lang="ru"><div className="page sections">
    <h1 className="heading">Типографика</h1>
    <dl className="sections">
      <div className="stack">
        <dt className="caption">Денежный итог · 32 px · Medium</dt>
        <dd data-type="amount"><Money value="123 456 789,01" currency="GEL" prominent /></dd>
      </div>
      <div className="stack">
        <dt className="caption">Заголовок экрана · 24 px · Medium</dt>
        <dd className="heading" data-type="heading">Варианты перевода</dd>
      </div>
      <div className="stack">
        <dt className="caption">Заголовок блока и подпись поля · 18 px · Medium</dt>
        <dd className="subhead" data-type="subhead">Расходы по варианту</dd>
      </div>
      <div className="stack">
        <dt className="caption">Редактируемая сумма · 24 px · Medium. Валюта · 20 px · Medium</dt>
        <dd data-type="budget"><BudgetField value={budget} onChange={setBudget} /></dd>
      </div>
      <div className="stack">
        <dt className="caption">Основной текст · 16 px · Regular · #18271E</dt>
        <dd data-type="body">Нужен собственный счёт в банке получения.</dd>
      </div>
      <div className="stack">
        <dt className="caption">Описание (Description) · 16 px · Regular · #4B5B50</dt>
        <dd className="description" data-type="description">Перед выбором сверьте банк и валюту счёта в заявке.</dd>
      </div>
      <div className="stack">
        <dt className="caption">Короткая подпись и подсказка · 14 px · Regular · #4B5B50</dt>
        <dd className="caption" data-type="caption">К получению · Учебные данные</dd>
      </div>
      <div className="stack">
        <dt className="caption">Ошибка поля · 14 px · Regular · #9B3031</dt>
        <dd data-type="error"><FieldMessage error>Введите общий бюджет в рублях.</FieldMessage></dd>
      </div>
      <div className="stack">
        <dt className="caption">Предупреждение · 16 px · Medium · #794C14</dt>
        <dd data-type="warning"><strong className="warning">Данные устарели</strong></dd>
      </div>
      <div className="stack">
        <dt className="caption">Действия · 16 px · Medium</dt>
        <dd className="stack" data-type="action">
          <div><span className="action primary">Сравнить варианты</span></div>
          <div><span className="action text">Подробнее</span></div>
        </dd>
      </div>
      <div className="stack">
        <dt className="caption">Валютные знаки, разделители и минус</dt>
        <dd data-type="symbols">₽ ₾ − 1 234,56</dd>
      </div>
    </dl>
  </div></main>;
  },
};
