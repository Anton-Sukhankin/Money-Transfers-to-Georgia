import './budget-variants.css';

const variants = new Set(['divider', 'segment', 'button']);

// This experiment decorates the existing controls; amount and currency stay in
// the playground's own form and retain their existing validation and picker.
export function mountBudgetVariants(form, requestedVariant) {
  if (!variants.has(requestedVariant)) return;
  const field = form.querySelector('.draft-money');
  const input = field.querySelector('input');
  const trigger = field.querySelector('.currency-trigger');

  function selectVariant(variant) {
    if (!variants.has(variant)) return;
    field.dataset.currencyVariant = variant;
    const url = new URL(location.href);
    url.searchParams.set('currency-variant', variant);
    history.replaceState(history.state, '', url);
  }

  field.addEventListener('click', event => {
    if (!input.disabled && !trigger.contains(event.target) && event.target !== input) input.focus();
  });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === 'budget-variant') selectVariant(event.data.variant);
  });
  selectVariant(requestedVariant);
  if (window.parent !== window) window.parent.postMessage({ type: 'budget-variants-ready' }, location.origin);
}
