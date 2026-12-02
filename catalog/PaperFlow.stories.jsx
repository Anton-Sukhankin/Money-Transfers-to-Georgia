import React from 'react';
import { PaperFlow } from '../app/PaperFlow.jsx';

export default { title: 'Основной путь/Переводы в Грузию', id: 'paper-flow', parameters: { layout: 'fullscreen' } };

export const Main = { name: 'От бюджета до получения', render: () => <PaperFlow reference /> };
export const Retry = { name: 'Повторить расчёт', render: () => <PaperFlow fail="first" /> };
