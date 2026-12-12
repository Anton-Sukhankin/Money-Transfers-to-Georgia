import assert from 'node:assert/strict';
import { checkCoveredStep } from './check-covered-step.mjs';

export async function checkLocationMap(page, phone, directory, row, coordinates, { escape = false } = {}) {
  const name = await row.locator('.pd-pickup-copy > span').innerText();
  const address = await row.locator('small').innerText();
  const dialog = phone.getByRole('dialog', { name: 'Карта · ' + name, exact: true });
  const maps = dialog.locator('iframe');
  const browserUrl = page.url();
  const phoneUrl = await directory.evaluate(() => location.href);
  const search = await directory.getByRole('searchbox').inputValue();
  await row.scrollIntoViewIfNeeded();
  const listPane = directory.locator('[data-screen-scroll]');
  const scroll = await listPane.evaluate(el => el.scrollTop);
  const context = page.context();
  const tabs = context.pages().length;
  const match = url => url.origin === 'https://www.google.com' && url.pathname === '/maps'
    && url.searchParams.get('q') === coordinates && url.searchParams.get('output') === 'embed';
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const respond = async route => {
    await pending;
    await route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<main>Карта отделения</main>' });
  };
  await context.route(match, respond);
  try {
    await row.click();
    await dialog.getByRole('heading', { name, exact: true }).waitFor();
    assert.equal(await phone.locator('dialog[open]').count(), 1, 'Список и карта используют одно модальное окно');
    await dialog.locator('.pd-location-map').getByText(address, { exact: true }).waitFor();
    assert.ok(match(new URL(await maps.getAttribute('src'))), 'Запрошена карта с координатами выбранного адреса');
    const loader = dialog.getByRole('status', { name: 'Загружаем карту' });
    await loader.waitFor();
    assert.equal(await loader.locator('svg > g:first-of-type > g').count(), 3);
    assert.ok(await dialog.getByRole('button', { name: 'Назад', exact: true }).isEnabled());
    release();
    await maps.contentFrame().getByText('Карта отделения', { exact: true }).waitFor();
    await loader.waitFor({ state: 'detached', timeout: 1500 });
    await dialog.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(animation => animation.finished)));
    if (escape) await checkCoveredStep(page, dialog.locator('.pd-pickup-picker > .paper-pinned-header'));
    assert.ok(await maps.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.top >= 0
        && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1;
    }), 'Карта помещается внутри телефона');
    const spacing = await maps.evaluate(el => {
      const map = el.getBoundingClientRect();
      const shell = el.closest('dialog');
      const dialog = shell.getBoundingClientRect();
      const header = el.closest('.pd-location-map').querySelector('.paper-header').getBoundingClientRect();
      return [header.top - dialog.top, map.top - header.bottom, map.left - dialog.left,
        dialog.right - map.right, dialog.bottom - map.bottom].map(Math.round);
    });
    assert.deepEqual(spacing, [12, 32, 0, 0, 8], 'Карта доходит до боковых краёв полноэкранного окна');
    assert.equal(context.pages().length, tabs);
    assert.equal(page.url(), browserUrl);
    assert.equal(await dialog.evaluate(() => location.href), phoneUrl);
    if (escape) await dialog.getByRole('heading').press('Escape');
    else await dialog.getByRole('button', { name: 'Назад', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await row.evaluate(el => document.activeElement === el));
    assert.equal(await directory.getByRole('searchbox').inputValue(), search);
    assert.equal(await listPane.evaluate(el => el.scrollTop), scroll);
  } finally {
    release();
    await context.unroute(match, respond);
  }
}
