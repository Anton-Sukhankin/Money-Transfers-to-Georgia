import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 540 }, isMobile: true, hasTouch: true });
  await page.addInitScript(() => {
    const callbacks = new Set();
    window.Telegram = { WebApp: { BackButton: {
      isVisible: false,
      onClick(callback) { callbacks.add(callback); }, offClick(callback) { callbacks.delete(callback); },
      show() { this.isVisible = true; }, hide() { this.isVisible = false; },
      testBack() { for (const callback of callbacks) callback(); },
    } } };
  });
  const client = await page.context().newCDPSession(page);
  const dialog = page.getByRole('dialog');
  const button = name => page.getByRole('button', { name, exact: true });
  const touch = (type, x, y) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints: x == null ? [] : [{ x, y, id: 1 }],
  });
  async function pull(start, distance, onMove, interrupt = false) {
    const box = await start.boundingBox();
    const x = box.x + Math.min(box.width / 2, 28);
    const y = box.y + Math.min(box.height / 2, 14);
    await touch('touchStart', x, y);
    for (let step = 1; step <= 5; step++) await touch('touchMove', x, y + distance * step / 5);
    await onMove();
    await touch(interrupt ? 'touchCancel' : 'touchEnd');
  }
  const motion = surface => surface.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
  const settled = () => page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.pd-dialog'))
    .getPropertyValue('--paper-modal-progress')) === 1);
  await page.goto(new URL('?scenario=diagnostic', process.env.PROTOTYPE_URL || 'http://127.0.0.1:6419').href);
  await page.getByRole('button', { name: /^Банк в Грузии/ }).tap();
  await button('TBC Bank').tap();
  await button('Сравнить варианты').tap();
  const budget = page.locator('[data-field="budget"]');
  await budget.tap();
  const input = dialog.locator('input[inputmode]');
  const sheet = dialog.locator('.paper-editor-sheet');
  await input.fill('98765');
  await dialog.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
  await pull(dialog.getByRole('heading'), 98, async () => assert.ok(await motion(sheet) > 60));
  await button('Продолжить ввод').tap();
  assert.equal((await input.inputValue()).replace(/\s/g, ''), '98765');
  await page.evaluate(() => window.Telegram.WebApp.BackButton.testBack());
  await button('Продолжить ввод').tap();
  // A host that has exhausted its cancelable close requests can close the
  // native layer directly. The dirty editor must remain recoverable.
  await dialog.evaluate(node => node.close());
  await button('Продолжить ввод').tap();
  assert.equal((await input.inputValue()).replace(/\s/g, ''), '98765');
  await page.touchscreen.tap(12, 20);
  await button('Сбросить изменения').tap();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.Telegram.WebApp.BackButton.isVisible), false);
  assert.match(await budget.innerText(), /150\s000/);
  await budget.tap();
  await input.fill('150000,00');
  await button('Закрыть').tap();
  await dialog.waitFor({ state: 'hidden' });
  await page.locator('.pr-row[data-method="korona"]').tap();
  await page.getByRole('button', { name: /^Что подготовить/ }).tap();
  const heading = dialog.getByRole('heading').first();
  await dialog.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
  await pull(heading, 24, async () => assert.ok(await motion(dialog) > 12));
  await settled();
  await pull(heading, 80, async () => assert.ok(await motion(dialog) > 40), true);
  await settled();
  await page.setViewportSize({ width: 390, height: 225 });
  const body = dialog.locator('[data-screen-scroll]');
  await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
  assert.ok(await body.evaluate(el => el.scrollTop > 0));
  await pull(body, 12, async () => assert.equal(await motion(dialog), 0));
  await page.setViewportSize({ width: 390, height: 540 });
  await body.evaluate(el => { el.scrollTop = 0; });
  const pose = () => dialog.evaluate(el => [el.getBoundingClientRect().top, getComputedStyle(el, '::backdrop').backgroundColor]);
  let released;
  await pull(heading, 106, async () => {
    assert.ok(await motion(dialog) > 75);
    released = await pose();
    await dialog.evaluate(el => {
      const animate = el.animate;
      el.animate = function (...args) {
        const track = animate.apply(this, args);
        if (track.id === 'paper-sheet-close') { track.pause(); track.currentTime = 0; }
        return track;
      };
    });
  });
  const closing = await pose();
  assert.ok(Math.abs(closing[0] - released[0]) <= 1);
  assert.equal(closing[1], released[1]);
  await dialog.evaluate(el => el.getAnimations().find(a => a.id === 'paper-sheet-close').finish());
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await page.evaluate(() => document.activeElement.matches('.pd-action')));
  console.log('PASS · касание фона и свайп с черновиком, равнозначная сумма, следование за пальцем, отмена короткого и прерванного жеста, прокрутка, закрытие и возврат фокуса');
} finally {
  await browser.close();
}
