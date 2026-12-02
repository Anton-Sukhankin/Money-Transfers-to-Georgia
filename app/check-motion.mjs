import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'msedge' });
const base = process.env.PROTOTYPE_URL || 'http://127.0.0.1:6419';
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
    const click = locator => locator.evaluate(button => button.click());
    const button = name => page.getByRole('button', { name, exact: true });
    const dialog = page.getByRole('dialog');
    await page.goto(new URL('?scenario=diagnostic', base).href);
    await page.getByRole('heading', { name: 'Переводы в Грузию' }).waitFor();
    assert.equal(await page.evaluate(() => window.samples.length), 0);
    await click(page.getByRole('button', { name: /^Банк получения в Грузии/ }));
    await page.getByRole('button', { name: 'TBC Bank', exact: true }).click();
    await click(button('Сравнить варианты'));
    const row = page.locator('.pr-row').last();
    await row.waitFor();
    await row.scrollIntoViewIfNeeded();
    const offset = await page.evaluate(() => scrollY);
    assert.ok(offset > 0);
    await click(row); // A pointer on a touch browser need not first move keyboard focus to the row.
    await click(page.getByRole('button', { name: /^Расчёт суммы/ }));
    await dialog.waitFor();
    const interrupted = await dialog.evaluate(el => {
      const enter = el.getAnimations().find(animation => animation.id === 'paper-sheet-open');
      enter.pause();
      enter.currentTime = enter.effect.getTiming().duration / 2;
      const visible = Number(getComputedStyle(el).opacity);
      el.querySelector('.paper-back').click();
      el.querySelector('.paper-back').click();
      const exit = el.getAnimations().filter(animation => animation.id === 'paper-sheet-close');
      return { visible, start: Number(exit[0].effect.getKeyframes()[0].opacity), exits: exit.length };
    });
    assert.ok(interrupted.visible > 0 && interrupted.visible < 1);
    assert.ok(Math.abs(interrupted.start - interrupted.visible) < 0.01);
    assert.equal(interrupted.exits, 1);
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await page.evaluate(() => document.activeElement.matches('.pd-action')));
    await click(button('Назад'));
    await row.waitFor();
    assert.ok(await row.evaluate(el => el === document.activeElement));
    assert.equal(await page.evaluate(() => scrollY), offset);
    await click(page.locator('[data-field="bank"]'));
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => scrollY), offset);
    await click(page.locator('[data-field="budget"]'));
    const amount = dialog.locator('input[inputmode]');
    const beforeTyping = await page.evaluate(() => window.samples.length);
    await amount.fill('75555');
    assert.equal(await page.evaluate(() => window.samples.length), beforeTyping);
    await click(dialog.getByRole('button', { name: /Выбрать валюту, сейчас RUB/ }));
    await dialog.getByRole('heading', { name: 'Выберите валюту' }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await amount.inputValue(), '75555');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.match(await page.locator('.paper-budget-value').innerText(), /150\s000/);
    const samples = await page.evaluate(() => window.samples.map(animation => ({
      id: animation.id, duration: animation.effect.getTiming().duration,
      travel: animation.effect.getKeyframes().some(frame => frame.transform != null),
    })));
    const timings = { 'paper-sheet-open': 350, 'paper-sheet-close': 150, 'paper-page-forward': 220,
      'paper-page-back': 160, 'paper-page-refresh': 100 };
    assert.deepEqual(new Set(samples.map(sample => sample.id)), new Set(Object.keys(timings)));
    for (const sample of samples) {
      assert.equal(sample.duration, preference === 'reduce' ? 100 : timings[sample.id], sample.id);
      assert.equal(sample.travel, preference !== 'reduce' && sample.id !== 'paper-page-refresh', sample.id);
    }
    console.log('PASS', preference, '· 320 px · переходы при 0.1×, отмена посередине и возврат к строке');
    await page.close();
  }
} finally {
  await browser.close();
}
