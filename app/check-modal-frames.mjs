import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

// Pause the application's own animation clock. Layout, paints, focus and input remain real.
function installFrameCapture() {
  const animate = Element.prototype.animate;
  window.frameTest = { armed: false, tracks: [] };
  Element.prototype.animate = function (...args) {
    const animation = animate.apply(this, args);
    if (window.frameTest.armed && this.closest('dialog')) {
      animation.pause();
      animation.currentTime = 0;
      window.frameTest.tracks.push(animation);
    }
    return animation;
  };
}

const base = process.env.PROTOTYPE_URL || 'http://127.0.0.1:6419';
const output = path.resolve(process.env.MODAL_FRAMES_DIR || '.qa-temp/modal-motion-frames');
const browser = await chromium.launch({ channel: 'msedge' });
const report = [];
async function inspect(width, height, reduced) {
  const page = await browser.newPage({ viewport: { width, height }, locale: 'ru-RU', hasTouch: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const directory = path.join(output, width + (reduced ? '-reduced' : '-normal'));
  await mkdir(directory, { recursive: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(installFrameCapture);
  await page.route('https://www.google.com/maps?**', route => route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: '<style>body{margin:0;height:100vh;display:grid;place-content:center;background:#e9eee9;color:#435047;font:14px system-ui}</style><main>Карта тестового пункта</main>',
  }));
  const dialog = page.locator('dialog[open]');
  const exact = (scope, name) => scope.getByRole('button', { name, exact: true });
  const escape = () => page.keyboard.press('Escape');
  const frame = progress => page.evaluate(async fraction => {
    for (const track of window.frameTest.tracks) {
      track.currentTime = fraction * track.effect.getTiming().duration;
    }
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, progress);
  async function start(action) {
    await page.evaluate(() => { window.frameTest = { armed: true, tracks: [] }; });
    await action();
    await page.waitForFunction(() => window.frameTest.tracks.length > 0, null, { timeout: 3500 });
  }
  async function finish() {
    await page.evaluate(async () => {
      window.frameTest.armed = false;
      for (const track of window.frameTest.tracks) track.finish();
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
  }
  async function record(name, kind, closing, surface, action) {
    await start(action);
    const timing = await page.evaluate(() => window.frameTest.tracks.map(a => ({
      id: a.id, duration: a.effect.getTiming().duration, easing: a.effect.getTiming().easing,
    })));
    const expectedDuration = kind === 'inside' ? (closing ? 160 : 220) : (closing ? 200 : 350);
    assert.ok(timing.every(a => reduced ? a.duration <= 100 : a.duration === expectedDuration),
      name + ' длительность ' + JSON.stringify(timing));
    if (!reduced) {
      const expectedEase = closing ? 'cubic-bezier(0.4, 0, 1, 1)' : 'cubic-bezier(0.2, 0, 0, 1)';
      assert.ok(timing.every(a => a.easing === expectedEase), name + ' кривая ' + JSON.stringify(timing));
    }
    const samples = [];
    for (const progress of [0, .5, 1]) {
      await frame(progress);
      const box = await surface.evaluate(el => {
        const r = el.getBoundingClientRect();
        const modal = el.closest('dialog');
        const backdrop = getComputedStyle(modal, '::backdrop');
        let opacity = 1;
        for (let node = el; node; node = node.parentElement) {
          opacity *= Number(getComputedStyle(node).opacity);
          if (node === modal) break;
        }
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.fillStyle = backdrop.backgroundColor;
        ctx.globalAlpha = Number(backdrop.opacity);
        ctx.fillRect(0, 0, 1, 1);
        const scrim = ctx.getImageData(0, 0, 1, 1).data[3] / 255;
        return { x: r.x, y: r.y, w: r.width, h: r.height, scrim, opacity, modal: modal.matches(':modal') };
      });
      const filename = name + '-' + (closing ? 'out' : 'in') + '-' + progress * 100 + '.png';
      const screenshot = await page.screenshot({ path: path.join(directory, filename) });
      // Inert UI cannot win a hit test, but its pinned header can still paint above the map.
      if (name === 'map-step' && progress === (closing ? 0 : 1)) {
        const pixel = await page.evaluate(async encoded => {
          const search = document.querySelector('.pd-pickup-picker input').getBoundingClientRect();
          const map = document.querySelector('.pd-location-map iframe').getBoundingClientRect();
          const top = Math.max(map.top, search.top);
          const bottom = Math.min(map.bottom, search.bottom);
          if (bottom <= top + 2) throw Error('Отсутствует область пересечения карты и поиска для проверки');
          const image = new Image();
          image.src = 'data:image/png;base64,' + encoded;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(image, 0, 0);
          return [...ctx.getImageData(Math.round(map.left + 30), Math.floor((top + bottom) / 2), 1, 1).data];
        }, screenshot.toString('base64'));
        assert.deepEqual(pixel, [233, 238, 233, 255], 'Поле поиска за картой видно на снимке ' + filename);
      }
      samples.push(box);
    }
    const [hidden, mid, shown] = closing ? [...samples].reverse() : samples;
    const axis = kind === 'inside' ? 'x' : 'y';
    assert.ok(samples.every(box => box.modal && box.w > 0 && box.h > 0), name + ' модальность до последнего кадра');
    if (kind === 'sheet') {
      assert.ok(hidden.scrim <= .01 && Math.abs(shown.scrim - 115 / 255) <= .01, name + ' крайние состояния затемнения ' + JSON.stringify(samples));
      assert.ok(mid.scrim > hidden.scrim && mid.scrim < shown.scrim, name + ' плавное затемнение');
    }
    if (reduced) {
      for (const box of samples) {
        assert.ok(Math.abs(box.x - shown.x) <= 1 && Math.abs(box.y - shown.y) <= 1, name + ' reduced position');
      }
      assert.ok(hidden.opacity <= .01 && mid.opacity > 0 && mid.opacity < 1 && shown.opacity >= .99,
        name + ' проявление без движения ' + JSON.stringify(samples));
    } else {
      assert.ok(samples.every(box => box.opacity >= .99), name + ' непрозрачная движущаяся поверхность');
      const edge = kind === 'inside' ? width : height;
      assert.ok(hidden[axis] >= edge - 1, name + ' начальная/конечная граница ' + JSON.stringify(samples));
      assert.ok(mid[axis] < hidden[axis] && mid[axis] > shown[axis], name + ' промежуточное положение');
      assert.ok(shown[axis] < edge && shown[axis] >= -1, name + ' поверхность в области экрана');
      if (kind === 'fullscreen') assert.ok(Math.abs(shown.y) <= 1, name + ' шапка доходит до верха');
    }
    report.push({ width, reduced, name, direction: closing ? 'out' : 'in', timing, frames: samples });
    await finish();
  }
  async function shell(name, kind, selector, open, close = escape) {
    const surface = page.locator(selector).first();
    await record(name, kind, false, surface, open);
    await record(name, kind, true, surface, close);
    await dialog.waitFor({ state: 'hidden' });
  }
  async function interrupt(name, selector, open) {
    const surface = page.locator(selector).first();
    const pose = () => surface.evaluate(el => {
      const modal = el.closest('dialog');
      return [el.getBoundingClientRect().top, getComputedStyle(modal, '::backdrop').backgroundColor];
    });
    await start(open);
    await frame(.5);
    const before = await pose();
    await start(escape);
    await frame(0);
    const after = await pose();
    assert.ok(Math.abs(before[0] - after[0]) <= 1 && before[1] === after[1], name + ' скачок при прерывании');
    const count = await page.evaluate(() => window.frameTest.tracks.length);
    await escape();
    assert.equal(await page.evaluate(() => window.frameTest.tracks.length), count, name + ' повторное закрытие');
    await finish();
    await dialog.waitFor({ state: 'hidden' });
  }
  try {
    await page.goto(new URL('/?scenario=route-data&view=methods&data=complete', base).href);
    const sender = page.getByRole('button', { name: /^Банк отправителя/ });
    await sender.waitFor();
    await page.locator('[data-transfer-loading="launch"]').waitFor({ state: 'detached' });
    await page.evaluate(() => document.fonts.ready);
    const full = 'dialog[open] .paper-screen';
    await interrupt('bank', full, () => sender.click());
    await shell('bank-entry', 'fullscreen', full, () => sender.click(), () => exact(dialog, 'Альфа-Банк').click());
    await shell('currency-entry', 'fullscreen', full, () => page.locator('.pe-currency-toggle').click());
    await page.getByRole('button', { name: /^Банк в Грузии/ }).click();
    await exact(dialog, 'TBC Bank').click();
    await dialog.waitFor({ state: 'hidden' });
    await page.getByRole('textbox', { name: 'Сумма перевода' }).fill('150000');
    await exact(page, 'Сравнить варианты').click();
    const crown = page.locator('.pr-row[data-method="korona"]');
    await crown.waitFor();
    await shell('bank-results', 'fullscreen', full, () => page.locator('button[data-field="bank"]').click());
    await crown.click();
    const budget = page.locator('button[data-field="budget"]');
    const sheet = page.locator('.paper-editor-sheet');
    await interrupt('amount', '.paper-editor-sheet', () => budget.click());
    await record('amount', 'sheet', false, sheet, () => budget.click());
    const input = dialog.locator('input[inputmode]');
    await input.fill('156789');
    const currency = page.locator('.paper-editor-picker');
    await record('currency-step', 'inside', false, currency, () => sheet.locator('.pe-currency-toggle').click());
    await record('currency-step', 'inside', true, currency, escape);
    assert.equal((await input.inputValue()).replace(/\s/g, ''), '156789');
    await input.fill('150000');
    await record('amount', 'sheet', true, sheet, escape);
    await dialog.waitFor({ state: 'hidden' });
    await page.getByRole('radio', { name: 'Наличными' }).check();
    for (const [name, title] of [['calculation', 'Расчёт суммы'], ['receipt', 'Как получить деньги'], ['preparation', 'Что подготовить']]) {
      const trigger = page.getByRole('button', { name: new RegExp('^' + title) });
      await shell(name, 'sheet', '.pd-dialog', () => trigger.click());
      assert.ok(await trigger.evaluate(el => el === document.activeElement));
    }
    const officeButton = page.getByRole('button', { name: /^Пункт выдачи/ });
    const list = page.locator('.pd-pickup-picker');
    await record('locations', 'fullscreen', false, list, () => officeButton.click());
    await dialog.getByRole('searchbox').fill('TBC');
    const point = list.locator('.pd-pickup-link').last();
    await point.scrollIntoViewIfNeeded();
    const scroll = await list.locator('[data-screen-scroll]').evaluate(el => el.scrollTop);
    const map = page.locator('.pd-location-map');
    await record('map-step', 'inside', false, map, async () => {
      await point.click();
      await map.locator('iframe').contentFrame().getByText('Карта тестового пункта').waitFor({ state: 'attached' });
    });
    assert.equal(await dialog.count(), 1);
    await record('map-step', 'inside', true, map, escape);
    assert.equal(await dialog.getByRole('searchbox').inputValue(), 'TBC');
    assert.equal(await list.locator('[data-screen-scroll]').evaluate(el => el.scrollTop), scroll);
    assert.ok(await point.evaluate(el => el === document.activeElement));
    await record('locations', 'fullscreen', true, list, escape);
    assert.deepEqual(errors, []);
    console.log('PASS', width, reduced ? 'reduce' : 'normal', '— снимки входа и выхода');
  } finally { await page.close(); }
}

try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const reduced of [false, true]) await inspect(width, height, reduced);
  }
  await writeFile(path.join(output, 'geometry.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(report.length * 3, 'кадров в', output);
} finally { await browser.close(); }
