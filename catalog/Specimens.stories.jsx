import React from 'react';
import { comparisonParametersDescription } from '../shared/comparison-copy.mjs';
import '../ui/type.css';
import '../ui/styles.css';

export default { id: 'specimens', title: 'Основания/Композиция' };

export function Spacing() {
  return <main lang="ru" className="tm"><div className="page sections">
    <header className="comparison-heading"><h1 className="heading">Параметры сравнения</h1>
      <p className="description">{comparisonParametersDescription}</p></header>
    <section className="panel stack">
      <h2 className="subhead">Общий бюджет</h2>
      <div className="pair"><span className="amount">150 000,00</span><span>RUB</span></div>
      <p className="caption">Введите сумму в рублях, включая все расходы на перевод.</p>
    </section>
    <section className="panel stack">
      <h2 className="subhead">Учебный вариант A</h2>
      <div className="pair"><span>К получению</span><span className="amount">4 410,00 GEL</span></div>
      <div className="pair"><span>Комиссия до обмена</span><strong>3 000,00 RUB</strong></div>
    </section>
  </div></main>;
}

Spacing.storyName = 'Вертикальный ритм';
