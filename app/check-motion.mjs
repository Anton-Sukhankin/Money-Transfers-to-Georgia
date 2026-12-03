import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { checkCoveredStep } from './check-covered-step.mjs';

const browser = await chromium.launch({ channel: 'msedge' });
const base = process.env.PROTOTYPE_URL || 'http://127.0.0.1:6419';
const click = locator => locator.evaluate(button => button.click());

async function checkLaunchMotion(page, preference) {
  const logo = page.locator('[data-transfer-loading="launch"] .app-launch-logo');
  const state = await logo.evaluate(node => {
    const animations = node.getAnimations();
    const animation = animations[0];
    const sample = () => {
      const style = getComputedStyle(node);
      return [Number(style.opacity), new DOMMatrix(style.transform).a];
    };
    if (!animation) return { count: 0, end: sample() };
    const { duration, iterations } = animation.effect.getTiming();
    animation.pause();
    animation.currentTime = 0;
    const start = sample();
    animation.currentTime = duration / 2;
    const middle = sample();
    animation.finish();
    return { count: animations.length, duration, iterations, start, middle, end: sample() };
  });
  assert.deepEqual(state.end, [1, 1]);
  if (preference === 'reduce') {
    assert.equal(state.count, 0);
    return;
  }
  assert.deepEqual([state.count, state.duration, state.iterations], [1, 1040, 1]);
  assert.deepEqual(state.start, [0, .86]);
  assert.ok(state.middle[0] > 0 && state.middle[0] < 1 && state.middle[1] > .86 && state.middle[1] < 1);
}

async function checkLaunchReveal(page, preference) {
  const middle = await page.waitForFunction(() => {
    const splash = document.querySelector('[data-transfer-loading="launch"][data-leaving]');
    if (!splash) return false;
    const opacity = Number(getComputedStyle(splash).opacity);
    if (opacity <= 0 || opacity >= 1) return false;
    const root = document.getElementById('root');
    return [splash.getAnimations()[0].effect.getTiming().duration, root.inert, root.querySelector('h1')?.textContent];
  });
  assert.deepEqual(await middle.jsonValue(), [preference === 'reduce' ? 100 : 420, true, 'Параметры перевода']);
  await page.locator('[data-transfer-loading="launch"]').waitFor({ state: 'detached' });
  assert.equal(await page.locator('#root').evaluate(root => root.inert), false);
  await page.getByRole('heading', { name: 'Параметры перевода', exact: true }).waitFor();
}

async function checkEntryMotion(page, preference) {
  const reduced = preference === 'reduce';
  const field = page.getByRole('textbox', { name: 'Сумма перевода' });
  const box = page.locator('.pe-input-box');
  const line = await box.evaluate((node, reduced) => {
    const style = getComputedStyle(node, '::before');
    const idle = style.opacity;
    const input = node.querySelector('input');
    input.focus();
    const label = node.querySelector('.pe-float-label');
    const labelDuration = getComputedStyle(label).transitionDuration;
    const property = reduced ? 'opacity' : 'transform';
    style.getPropertyValue(property); // Flush the focus change before collecting CSS transitions.
    const transition = node.getAnimations({ subtree: true }).find(item => item.transitionProperty === property);
    const duration = transition.effect.getTiming().duration;
    transition.playbackRate = 0.1;
    transition.pause();
    transition.currentTime = duration / 2;
    const midpoint = reduced ? Number(style.opacity) : new DOMMatrix(style.transform).a;
    const { transform, transformOrigin } = style;
    input.blur();
    const reversed = node.getAnimations({ subtree: true })
      .some(item => item !== transition && item.transitionProperty === property);
    return { idle, duration, midpoint, transform, transformOrigin, reversed, labelDuration };
  }, reduced);
  assert.equal(line.idle, '0');
  assert.equal(line.labelDuration, reduced ? '0s' : '0.18s');
  assert.equal(line.duration, reduced ? 100 : 220);
  assert.ok(line.midpoint > 0 && line.midpoint < 1);
  assert.ok(line.reversed);
  if (reduced) assert.equal(line.transform, 'none');
  else assert.equal(line.transformOrigin.split(' ')[0], '0px');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.pe-input-box'), '::before').opacity === '0');

  const chips = page.getByRole('group', { name: 'Быстрые суммы' });
  const first = chips.getByRole('button', { name: /^30\s000/ });
  const second = chips.getByRole('button', { name: /^50\s000/ });
  const currencyOffsets = () => box.evaluate(node => {
    const fieldTop = node.getBoundingClientRect().top;
    return [...node.querySelectorAll('.pe-currency-toggle, .pe-flag, .pe-currency-code, .pe-field-chevron')]
      .map(part => part.getBoundingClientRect().top - fieldTop);
  });
  const emptyOffsets = await currencyOffsets();
  const colorDuration = await first.evaluate(async node => {
    getComputedStyle(node).backgroundColor;
    node.click();
    await new Promise(requestAnimationFrame);
    const { backgroundColor } = getComputedStyle(node);
    const transition = node.getAnimations().find(item => item.transitionProperty === 'background-color');
    if (!transition) throw new Error('Preset background should transition from ' + backgroundColor);
    return transition.effect.getTiming().duration;
  });
  assert.match(await field.inputValue(), /^30\s000$/);
  assert.equal(await first.getAttribute('aria-pressed'), 'true');
  assert.equal(colorDuration, 150);
  assert.deepEqual(await currencyOffsets(), emptyOffsets);

  await click(second);
  assert.match(await field.inputValue(), /^50\s000$/);
  assert.equal(await first.getAttribute('aria-pressed'), 'false');
  assert.equal(await second.getAttribute('aria-pressed'), 'true');
  const activePresets = () => field.evaluate(input => input.getAnimations().filter(item => item.id === 'paper-preset-amount').length);
  assert.equal(await activePresets(), 1);
  await field.focus();
  assert.deepEqual(await currencyOffsets(), emptyOffsets);
  await click(second);
  assert.equal(await field.inputValue(), '');
  assert.equal(await second.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await currencyOffsets(), emptyOffsets);
  assert.ok(await second.evaluate(button => button === document.activeElement));
  assert.equal(await activePresets(), 0);
  assert.equal(await page.evaluate(() => window.samples.filter(item => item.id === 'paper-preset-amount').length), 2);
  const placeholder = await field.evaluate(async input => {
    const label = input.labels[0];
    await Promise.all(label.getAnimations().map(animation => animation.finished));
    const style = getComputedStyle(label);
    const center = node => { const box = node.getBoundingClientRect(); return box.top + box.height / 2; };
    return [style.fontSize, style.fontWeight, style.lineHeight, style.fontFamily === getComputedStyle(input).fontFamily,
      new DOMMatrix(style.transform).a, center(label) - center(input),
      label.getBoundingClientRect().left - input.parentElement.getBoundingClientRect().left];
  });
  assert.deepEqual(placeholder, ['15px', '400', '22px', true, 1, 0, 0]);
  await click(second);
  assert.match(await field.inputValue(), /^50\s000$/);
  await field.fill('150000');
  assert.equal(await field.inputValue(), '150\u00a0000');
  assert.equal(await activePresets(), 0);
}

try {
  for (const preference of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: preference });
    // Slow only our transitions. Keep the browser clock, input, native dialogs and scroll real.
    await page.addInitScript(() => {
      const animate = Element.prototype.animate;
      window.samples = [];
      Element.prototype.animate = function (frames, options) {
        const animation = animate.call(this, frames, options);
        if (animation.id.startsWith('paper-')) {
          animation.playbackRate = 0.1;
          window.samples.push(animation);
        }
        return animation;
      };
    });
    const button = name => page.getByRole('button', { name, exact: true });
    const dialog = page.getByRole('dialog');
    await page.goto(new URL('?scenario=diagnostic', base).href, { waitUntil: 'domcontentloaded' });
    await checkLaunchMotion(page, preference);
    await checkLaunchReveal(page, preference);
    assert.equal(await page.evaluate(() => window.samples.length), 0);
    await checkEntryMotion(page, preference);
    await click(page.getByRole('button', { name: /^Банк в Грузии/ }));
    await page.getByRole('button', { name: 'TBC Bank', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await click(button('Сравнить варианты'));
    const row = page.locator('.pr-row').last();
    await row.waitFor();
    await row.scrollIntoViewIfNeeded();
    const resultScroll = () => page.locator('.pr-screen > [data-screen-scroll]').evaluate(node => node.scrollTop);
    const offset = await resultScroll();
    assert.ok(offset > 0);
    await click(row); // A pointer on a touch browser need not first move keyboard focus to the row.
    await click(page.getByRole('button', { name: /^Расчёт суммы/ }));
    await dialog.waitFor();
    const interrupted = await dialog.evaluate(el => {
      const enter = el.getAnimations().find(animation => animation.id === 'paper-sheet-open');
      enter.pause();
      enter.currentTime = enter.effect.getTiming().duration / 2;
      const key = '--paper-modal-progress';
      const visible = Number(getComputedStyle(el).getPropertyValue(key));
      el.querySelector('.paper-back').click();
      el.querySelector('.paper-back').click();
      const exit = el.getAnimations().filter(animation => animation.id === 'paper-sheet-close');
      return { visible, start: Number(exit[0].effect.getKeyframes()[0][key]), exits: exit.length };
    });
    assert.ok(interrupted.visible > 0 && interrupted.visible < 1);
    assert.ok(Math.abs(interrupted.start - interrupted.visible) < 0.01);
    assert.equal(interrupted.exits, 1);
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await page.evaluate(() => document.activeElement.matches('.pd-action')));
    await click(button('Назад'));
    await row.waitFor();
    assert.ok(await row.evaluate(el => el === document.activeElement));
    assert.equal(await resultScroll(), offset);
    await click(page.locator('[data-field="bank"]'));
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await resultScroll(), offset);
    await click(page.locator('[data-field="budget"]'));
    const amount = dialog.locator('input[inputmode]');
    await click(dialog.getByRole('button', { name: /^30\s000/ }));
    assert.match(await amount.inputValue(), /^30\s000$/);
    const beforeTyping = await page.evaluate(() => window.samples.length);
    await amount.fill('75555');
    assert.equal(await page.evaluate(() => window.samples.length), beforeTyping);
    await click(dialog.getByRole('button', { name: /Выбрать валюту, сейчас RUB/ }));
    await dialog.getByRole('heading', { name: 'Выберите валюту' }).waitFor();
    await dialog.evaluate(el => Promise.allSettled(el.getAnimations({ subtree: true }).map(a => a.finished)));
    await checkCoveredStep(page, dialog.locator('.paper-editor-sheet > .paper-pinned-header'));
    await page.keyboard.press('Escape');
    await dialog.getByRole('heading', { name: 'Изменить сумму' }).waitFor();
    assert.equal(await amount.inputValue(), '75\u00a0555');
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Продолжить ввод' }).click();
    assert.equal(await amount.inputValue(), '75\u00a0555');
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Сбросить изменения' }).click();
    await dialog.waitFor({ state: 'hidden' });
    assert.match(await page.locator('.paper-budget-value').innerText(), /150\s000/);
    const samples = await page.evaluate(() => window.samples.map(animation => ({
      id: animation.id, duration: animation.effect.getTiming().duration,
      travel: animation.effect.getKeyframes().some(frame => frame.transform != null),
    })));
    const timings = { 'paper-sheet-open': 350, 'paper-sheet-close': 200, 'paper-page-forward': 220,
      'paper-page-back': 160, 'paper-page-refresh': 100, 'paper-preset-amount': 150, 'paper-picker-open': 350,
      'paper-picker-close': 200, 'paper-step-forward': 220, 'paper-step-back': 160 };
    assert.deepEqual(new Set(samples.map(sample => sample.id)), new Set(Object.keys(timings)));
    for (const sample of samples) {
      assert.equal(sample.duration, preference === 'reduce' ? 100 : timings[sample.id], sample.id);
      // Modal geometry and its backdrop interpolate the same registered CSS property.
      if (!/^paper-(sheet|picker)-/.test(sample.id)) {
        assert.equal(sample.travel, preference !== 'reduce' && sample.id !== 'paper-page-refresh', sample.id);
      }
    }
    console.log('PASS', preference, '· 320 px · линия фокуса, чипы, ввод и переходы при 0.1×');
    await page.close();
  }
} finally {
  await browser.close();
}
