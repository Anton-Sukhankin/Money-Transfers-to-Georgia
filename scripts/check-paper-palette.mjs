import assert from 'node:assert/strict';

// Эталонные роли светлого пути. Значения независимы от CSS библиотеки.
const reference = [
  ['.paper-bank-row, .paper-summary-amount', 'borderStyle', 'none'],
  ['[data-stage="sender"] > .paper-bank-row', 'backgroundColor', '#F2F2F2'],
  ['[data-stage="bank"] > .paper-bank-row', 'backgroundColor', '#D6EDC1'],
  ['.paper-bank-direction', 'backgroundColor', '#EDEDED'],
  ['.paper-bank-direction', 'color', '#7E7E7E'],
  ['.paper-summary-amount', 'backgroundColor', '#F2F2F2'],
  ['.paper-budget-value strong, .paper-bank-copy strong', 'color', '#2F4C41'],
  ['.paper-bank-copy > span', 'color', '#4F6457'],
  ['.paper-edit:not(.usdt-chosen .paper-edit)', 'color', '#4F6457'],
  ['.usdt-chosen .paper-edit', 'color', '#6F7973'],
  ['.paper-back', 'backgroundColor', 'rgba(0, 0, 0, 0)'],
  ['.paper-back:not(:focus-visible)', 'outlineColor', '#D5D5D5'],
  ['.paper-back svg path', 'stroke', '#2F4C41'],
  ['.pe-footer button:enabled', 'color', '#25332A'],
  ['.pe-footer button:disabled', 'color', '#626D63'],
  ['.pe-reset', 'backgroundColor', 'rgba(0, 0, 0, 0)'],
  ['.pe-budget[data-layout="entry"] .pe-input-box[data-error]', 'backgroundColor', '#922F33', '::after'],
  ['.pe-field-error', 'color', '#922F33'],
  ['.pe-input-box[data-disabled]', 'backgroundColor', '#F2F3F1'],
  ['.pe-input-box[data-disabled]', 'borderTopColor', '#D9DDD7'],
  ['.pe-input-box input:disabled', 'color', '#BFBFBF'],
  ['.pe-input-box[data-disabled] .pe-currency-code', 'color', '#626D63'],
  ['.pe-presets button:disabled', 'backgroundColor', '#E9ECE8'],
  ['.pe-presets button:disabled', 'color', '#626D63'],
  ['.pe-presets:not([data-layout="entry"]) button:enabled[aria-pressed="false"]', 'backgroundColor', '#E1F3E5'],
  ['.pe-presets:not([data-layout="entry"]) button:enabled[aria-pressed="true"]', 'backgroundColor', '#D2F2BD'],
  ['.pe-presets[data-layout="entry"] button[aria-pressed="false"]', 'backgroundColor', '#F0F0EE'],
  ['.pe-presets[data-layout="entry"] button[aria-pressed="false"]', 'borderTopStyle', 'none'],
  ['.pe-presets[data-layout="entry"] button[aria-pressed="true"]', 'backgroundColor', '#5A5A5A'],
  ['.pe-presets[data-layout="entry"] button[aria-pressed="true"]', 'borderTopColor', '#000000'],
  ['.pe-presets[data-layout="entry"] button[aria-pressed="true"]', 'color', '#FFFFFF'],
  ['.pe-banks[data-country="sender"] .pe-bank:not(:last-child)', 'borderBottomColor', '#D3D4D0'],
  ['.pe-bank .paper-bank-mark', 'backgroundColor', 'rgba(0, 0, 0, 0)'],
  ['.pe-currency-copy small, .pe-alert-icon', 'color', '#626D63'],
  ['[aria-pressed="false"] > .pe-choice-indicator', 'color', '#626D63'],
  ['[aria-pressed="true"] > .pe-choice-indicator', 'color', '#2F4C41'],
  ['.pr-sort-segments input:checked + span', 'color', '#193A2E'],
  ['.pr-state-edit', 'color', '#162F26'],
  ['.pr-state-retry', 'color', '#FFFEFA'],
  ['.pr-row:not(:hover):not(:active) .pr-loss', 'color', '#D52D71'],
  ['.pd-loss', 'color', '#BD2563'],
  ['.pd-rating', 'color', '#227543'],
  ['.pd-time', 'color', '#5F6963'],
  ['.pd-screen .paper-header p, .pd-rows dt:not(.pd-cash-calculation dt), .pd-cost-note', 'color', '#515D56'],
  ['.pd-cash-calculation .pd-rows dt', 'color', '#505F56'],
  ['.pd-other-banks strong, .pd-dialog h2, .pd-rows dd', 'color', '#2F4C41'],
  ['.pd-receipt p, .pd-preparation li', 'color', '#515D56'],
  ['.pd-receipt a', 'color', '#162F26'],
  ['.pd-notice', 'color', '#46534B'],
  ['.pd-provider button span', 'color', '#25332A'],
];

export function paperPaletteCheck() {
  const seen = new Set();
  async function check(page, story) {
    const results = await page.evaluate(rules => rules.map(([selector, property, _target, pseudo]) =>
      [...document.querySelectorAll(selector)].map(node => getComputedStyle(node, pseudo)[property])
    ), reference);
    for (const [index, values] of results.entries()) {
      const [selector, property, target] = reference[index];
      const expected = !target.startsWith('#') ? target : 'rgb(' +
        target.slice(1).match(/../g).map(pair => parseInt(pair, 16)).join(', ') + ')';
      for (const value of values) {
        assert.equal(value, expected, [story, selector, property].join(' · '));
        seen.add(index);
      }
    }
  }
  return { check, verifyCoverage() {
    assert.deepEqual(reference.filter((_, index) => !seen.has(index)), [], 'Цветовые роли без примеров');
    return seen.size;
  } };
}
