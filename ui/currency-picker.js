import './currency-picker.css';

const modes = [
  { code: 'RUB', symbol: '₽', title: 'Отправить рубли' },
  { code: 'GEL', symbol: '₾', title: 'Получить лари' },
];

let lastVisit;
window.addEventListener('popstate', event => {
  if (lastVisit && event.state?.currencyPicker === lastVisit.key && lastVisit.trigger.isConnected) {
    showPicker(lastVisit);
  }
});

export function openCurrencyPicker(trigger, current, onSelect, fieldTrigger) {
  lastVisit = { key: crypto.randomUUID(), trigger, current, onSelect, fieldTrigger };
  history.pushState({ ...history.state, currencyPicker: lastVisit.key }, '');
  showPicker(lastVisit);
}

function showPicker(visit) {
  const { trigger, onSelect, fieldTrigger } = visit;
  const current = (fieldTrigger || trigger).dataset.currency || visit.current;
  const dialog = document.createElement('dialog');
  dialog.className = 'currency-page';
  dialog.setAttribute('aria-labelledby', 'currency-page-title');
  dialog.innerHTML = `<div class="currency-page-body">
    <button class="currency-close" type="button" aria-label="Закрыть выбор валюты" autofocus>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
    </button>
    <h1 id="currency-page-title">Выберите валюту</h1>
    <div class="currency-options"></div>
  </div>`;
  let selected;
  function finish() {
    window.removeEventListener('popstate', finish);
    dialog.close();
    dialog.remove();
    if (selected && selected !== current) onSelect(selected);
    const returnTarget = trigger.getClientRects().length ? trigger : fieldTrigger;
    returnTarget?.focus({ preventScroll: true });
  }
  function returnToForm() {
    if (history.state?.currencyPicker) history.back();
    else finish();
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    returnToForm();
  });
  dialog.querySelector('.currency-close').onclick = returnToForm;
  for (const { code, symbol, title } of modes) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'currency-option';
    const showUnavailableIcon = fieldTrigger && code === 'GEL';
    if (code === current) row.setAttribute('aria-current', 'true');
    const note = [code === current && !showUnavailableIcon && 'Выбрано', code === 'GEL' && 'Расчёт пока недоступен'].filter(Boolean).join(' · ');
    const icon = showUnavailableIcon
      ? '<g stroke="#626d63"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.75v5.25"/><circle cx="12" cy="16.25" r=".85" fill="#626d63" stroke="none"/></g>'
      : '<path d="m9 6 6 6-6 6"/>';
    row.innerHTML = `<span class="currency-symbol" aria-hidden="true"><span>${symbol}</span></span>
      <span class="currency-option-label">${title}${note ? `<small>${note}</small>` : ''}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
    row.onclick = () => { selected = code; returnToForm(); };
    dialog.querySelector('.currency-options').append(row);
  }
  document.body.append(dialog);
  window.addEventListener('popstate', finish);
  dialog.showModal();
}
