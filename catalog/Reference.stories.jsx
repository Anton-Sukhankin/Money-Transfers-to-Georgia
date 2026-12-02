import React from 'react';
import '../ui/styles.css';

export default { id: 'references', title: 'Основания/Эталоны адаптации' };

export function Result() {
  return <main lang="ru" className="tm"><div className="page">
    <article className="panel card">
      <h2 className="subhead">Учебный вариант A</h2>
      <div className="pair"><span className="caption">К получению</span><strong className="amount">4 410,00 GEL</strong></div>
      <p>Срок не определён для учебного примера.</p>
      <button type="button" className="action text">Подробнее</button>
    </article>
  </div></main>;
}

export function Costs() {
  return <main lang="ru" className="tm"><div className="page">
    <section className="panel stack"><h2 className="subhead">Расходы</h2>
      <dl>{[['Общий бюджет','150 000,00 RUB'],['Комиссия до обмена','3 000,00 RUB'],['Сумма для обмена','147 000,00 RUB'],['Условный курс','0,030000 GEL/RUB'],['К получению','4 410,00 GEL']].map(([label, value]) =>
        <div key={label} className="pair cost-row"><dt className="description">{label}</dt><dd className="number">{value}</dd></div>)}</dl>
    </section>
  </div></main>;
}

Result.storyName = 'Эталон карточки';
Costs.storyName = 'Эталон расходов';
