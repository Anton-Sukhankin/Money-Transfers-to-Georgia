import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const catalog = process.env.CATALOG_URL || 'http://127.0.0.1:6417';
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const iframe = page.locator('#storybook-preview-iframe');
  const story = page.frameLocator('#storybook-preview-iframe');
  const status = page.locator('.device-screen > .phone-status');
  const chooser = page.getByRole('button', { name: /Выбрать устройство для просмотра/ });
  async function checkDeviceBackdrop(open) {
    await page.waitForFunction(open => {
      const bar = document.querySelector('.device-screen > .phone-status');
      const frame = bar?.parentElement.querySelector('iframe');
      if (!frame?.contentDocument) return false;
      const statusShade = getComputedStyle(bar, '::before');
      const displayShade = getComputedStyle(bar.parentElement, '::before');
      const layers = [statusShade, displayShade];
      const dialog = frame.contentDocument.querySelector('dialog:modal');
      if (!open) return !dialog && layers.every(layer =>
        layer.backgroundColor === 'rgba(0, 0, 0, 0)' && layer.backgroundImage === 'none');
      if (!dialog) return false;
      const backdrop = frame.contentWindow.getComputedStyle(dialog, '::backdrop');
      return backdrop.position === 'fixed' && backdrop.inset === '0px'
        && layers.every(layer => layer.backgroundColor === backdrop.backgroundColor && layer.inset === '0px')
        && Number(statusShade.zIndex) > 0 && bar.getBoundingClientRect().height > 0;
    }, open);
  }
  async function checkHiddenScrollbar(element) {
    assert.equal(await element.evaluate(el => getComputedStyle(el).scrollbarWidth), 'none',
      'Мобильная область скрывает вертикальную полосу прокрутки');
  }
  async function checkDock(scope, label, mustScroll) {
    const footer = scope.locator('.paper-screen > footer');
    await footer.getByRole('button', { name:label, exact:true }).waitFor();
    await checkHiddenScrollbar(scope.locator('[data-screen-scroll]'));
    const samples = await footer.evaluate(el => {
      const pane = el.parentElement.querySelector('[data-screen-scroll]');
      const buttons = Array.from(el.querySelectorAll('button'));
      const max = pane.scrollHeight - pane.clientHeight;
      const original = pane.scrollTop;
      const readings = [0, max / 2, max].map(offset => {
        pane.scrollTop = offset;
        const bar = el.getBoundingClientRect();
        const clickable = buttons.every(button => {
          const action = button.getBoundingClientRect();
          const hit = document.elementFromPoint(action.x + action.width / 2, action.y + action.height / 2);
          return button.contains(hit);
        });
        return { bottom: innerHeight - bar.bottom, buttonInset: bar.bottom - buttons.at(-1).getBoundingClientRect().bottom,
          overlap: pane.getBoundingClientRect().bottom - bar.top, clickable, scrolled: pane.scrollTop };
      });
      const last = pane.lastElementChild;
      const lastFits = !last || last.getBoundingClientRect().bottom <= el.getBoundingClientRect().top + 1;
      pane.scrollTop = original;
      return { max, readings, lastFits };
    });
    if (mustScroll !== undefined) {
      assert.equal(samples.max > 0, mustScroll, label + ' — длина содержимого');
    }
    for (const sample of samples.readings) {
      assert.ok(Math.abs(sample.bottom) <= 1 && Math.abs(sample.overlap) <= 1 && sample.clickable,
        label + ' — видимость футера: ' + JSON.stringify(sample));
      if (label === 'Сравнить варианты') assert.equal(sample.buttonInset, 16);
    }
    assert.ok(samples.lastFits, label + ' — последний блок помещается над футером');
    assert.equal(samples.readings.at(-1).scrolled, samples.max);
  }
  async function device(name) {
    await chooser.click();
    await page.getByRole('option', { name: new RegExp(name) }).click();
    await page.waitForFunction(expected => document.querySelector('[data-framed]')?.dataset.framed === expected,
      String(name !== 'Без рамки'));
  }
  async function checkSize(width, height) {
    await page.waitForFunction(([w,h]) => {
      const view = document.querySelector('#storybook-preview-iframe')?.contentWindow;
      return view?.innerWidth === w && view?.innerHeight === h;
    }, [width,height]);
    // The iframe viewport can stay constant while ResizeObserver refits the outer device.
    await page.waitForFunction(() => {
      const stage = document.querySelector('.phone-stage');
      const bounds = stage.getBoundingClientRect();
      const phone = stage.querySelector('.device').getBoundingClientRect();
      return phone.height > 0 && phone.width > 0 && phone.width <= bounds.width + 1 && phone.height <= bounds.height + 1;
    });
    const bounds = await iframe.evaluate(frame => {
      const screen = frame.closest('.device-screen');
      return { bottom: frame.getBoundingClientRect().bottom, displayBottom: screen.getBoundingClientRect().bottom,
        displayScroll: screen.scrollTop, displayHeight: screen.clientHeight, contentScroll: screen.scrollHeight };
    });
    assert.ok(Math.abs(bounds.bottom - bounds.displayBottom) < 1, 'Нижний край превью ' + JSON.stringify(bounds));
    assert.equal(await status.innerText(), '9:41');
    const statusPadding = await status.evaluate(bar => {
      const style = getComputedStyle(bar);
      return [style.paddingLeft, style.paddingRight];
    });
    const expectedStatusPadding = width === 390 ? '28px' : '16px';
    assert.deepEqual(statusPadding, [expectedStatusPadding, expectedStatusPadding], 'Боковые отступы системной строки');
    assert.ok(await status.evaluate(async bar => {
      const indicators = getComputedStyle(bar, '::after');
      const image = new Image();
      image.src = JSON.parse(indicators.backgroundImage.slice(4, -1));
      await image.decode();
      const bounds = bar.getBoundingClientRect();
      const background = getComputedStyle(bar.parentElement).backgroundColor;
      const content = bar.parentElement.querySelector('iframe').getBoundingClientRect();
      return background === 'rgb(255, 255, 255)' && bounds.height > 0
        && Math.abs(bounds.bottom - content.top) <= 1 && image.naturalWidth === 66;
    }), 'Время и индикаторы занимают отдельную область над приложением');
    const [contentTop, hasHeader] = await story.locator('#storybook-root .paper-ui').first()
      .evaluate(screen => [screen.firstElementChild.getBoundingClientRect().top + window.scrollY,
        screen.matches('.paper-screen') && Boolean(screen.querySelector('.paper-header'))]);
    assert.equal(contentTop, hasHeader ? 12 : 16, 'Начало контента под системной строкой');
  }
  await page.goto(catalog + '/?path=/story/paper-flow--main');
  const amount = story.getByRole('textbox', { name:'Сумма перевода' });
  await story.getByRole('button', { name: 'Выбрать валюту, сейчас RUB' }).click();
  assert.equal(await story.locator('.pe-picker').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
  await story.getByRole('button', { name: 'Закрыть' }).click();
  await checkDeviceBackdrop(false);
  await amount.fill('96000');
  const formattedAmount = '96\u00a0000';
  await checkSize(390,800);
  await checkDock(story, 'Сравнить варианты');
  const loadedAt = await iframe.evaluate(frame => frame.contentWindow.performance.timeOrigin);
  for (const [name,width,height] of [['Galaxy S8',360,714],['Pixel 6 Pro',412,862]]) {
    await device(name);
    await checkSize(width,height);
    await checkDock(story, 'Сравнить варианты');
    assert.equal(await amount.inputValue(), formattedAmount);
  }
  await device('Без рамки');
  assert.ok(await status.isHidden());
  assert.ok(await iframe.evaluate(frame => frame.contentWindow.innerWidth > 412));
  assert.equal(await amount.inputValue(), formattedAmount);
  await device('iPhone 14');
  await checkSize(390,800);
  await amount.fill('150000');
  for (const [field, choice] of [[/Банк отправителя/, 'Альфа-Банк'], [/Банк в Грузии/, 'TBC Bank']]) {
    await story.getByRole('button', {name:field}).click();
    await story.getByRole('button', {name:choice}).click();
  }
  await story.getByRole('button',{name:'Сравнить варианты'}).click();
  await story.getByRole('button',{name:/Банк получения.*TBC Bank.*Изменить/i}).click();
  assert.equal(await story.getByRole('button', { name: 'Выбрать', exact: true }).count(), 0);
  await story.getByRole('button', {name:'TBC Bank', exact:true}).click();
  await story.getByRole('button',{name:/USDT через P2P/}).click();
  await story.getByRole('button',{name:/^Bybit Atlas Desk /}).click();
  await checkDock(story, 'Перейти к обмену', true);
  await checkDeviceBackdrop(false);
  await story.getByRole('button',{name:/^Расчёт суммы/}).click();
  await story.getByRole('dialog',{name:'Расчёт суммы'}).waitFor();
  await checkDeviceBackdrop(true);
  await story.getByRole('button',{name:'Закрыть'}).click();
  await checkDeviceBackdrop(false);
  await story.getByRole('button',{name:'Назад'}).click();
  await story.getByRole('button',{name:'Назад'}).click();
  await story.getByRole('button',{name:/Золотая Корона/}).click();
  assert.equal(await story.locator('.paper-screen > footer').count(), 0);
  await story.getByRole('button',{name:'Расчёт суммы'}).click();
  await device('Pixel 6 Pro');
  await checkDeviceBackdrop(true);
  await device('Galaxy S8');
  await checkSize(360,714);
  assert.ok(await story.getByRole('dialog',{name:'Расчёт суммы'}).isVisible());
  await checkDeviceBackdrop(true);
  assert.equal(await iframe.evaluate(frame => frame.contentWindow.performance.timeOrigin), loadedAt);
  await page.reload();
  await checkSize(360,714);
  await checkDeviceBackdrop(false);
  await page.getByRole('button',{name:'Основы',exact:true}).click();
  await page.getByRole('link',{name:'Логотипы банков и пиктограммы способов'}).click();
  await story.locator('.paper-bank-mark img').first().waitFor();
  await checkSize(360,714);
  await page.setViewportSize({width:430,height:780});
  await checkSize(360,714);
  const large = await browser.newPage({viewport:{width:400,height:1400}});
  await large.goto(catalog + '/iframe.html?viewMode=story&id=paper-detail--agent');
  await checkDock(large, 'Перейти к обмену', false);
  await large.setViewportSize({width:320,height:480});
  await checkDock(large, 'Перейти к обмену', true);
  await large.goto(catalog + '/iframe.html?viewMode=story&id=paper-detail--crown');
  await large.getByRole('heading', { name: 'Золотая Корона' }).waitFor();
  const detailPane = large.locator('.pd-screen > .paper-scroll-body');
  const detailHeader = large.locator('.pd-screen > .paper-pinned-header');
  await checkHiddenScrollbar(detailPane);
  assert.equal(await detailHeader.evaluate(el => getComputedStyle(el).boxShadow), 'none');
  const detailTop = await detailHeader.evaluate(el => el.getBoundingClientRect().top);
  await large.mouse.move(160, 220);
  await large.mouse.wheel(0, 350);
  await detailPane.and(large.locator('[data-scrolled]')).waitFor();
  assert.equal(await detailHeader.evaluate(el => el.getBoundingClientRect().top), detailTop);
  assert.notEqual(await detailHeader.evaluate(el => getComputedStyle(el).boxShadow), 'none');
  await large.getByRole('button', { name: 'Расчёт суммы' }).click();
  await large.setViewportSize({width:320,height:220});
  const dialog = large.getByRole('dialog', { name:'Расчёт суммы' });
  const dialogPane = dialog.locator('.paper-scroll-body');
  const dialogHeader = dialog.locator('.paper-pinned-header');
  await checkHiddenScrollbar(dialogPane);
  await large.waitForFunction(() => {
    const panel = document.querySelector('dialog:modal');
    const pane = panel?.querySelector('.paper-scroll-body');
    return pane && pane.scrollHeight > pane.clientHeight && panel.getBoundingClientRect().bottom <= innerHeight;
  });
  await dialog.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  const pageOffset = await detailPane.evaluate(el => el.scrollTop);
  const dialogTop = await dialogHeader.evaluate(el => el.getBoundingClientRect().top);
  await dialogPane.focus();
  await large.keyboard.press('PageDown');
  await dialogPane.and(large.locator('[data-scrolled]')).waitFor();
  assert.equal(await dialogHeader.evaluate(el => el.getBoundingClientRect().top), dialogTop);
  assert.notEqual(await dialogHeader.evaluate(el => getComputedStyle(el).boxShadow), 'none');
  assert.equal(await detailPane.evaluate(el => el.scrollTop), pageOffset);
  await large.keyboard.press('Home');
  await dialogPane.and(large.locator('[data-scrolled]')).waitFor({ state: 'detached' });
  assert.equal(await dialogHeader.evaluate(el => getComputedStyle(el).boxShadow), 'none');
  assert.ok(await dialog.evaluate(el => [0, innerHeight - 1].every(y =>
    document.elementFromPoint(innerWidth / 2, y) === el
  )), 'Затемнение перекрывает первый и последний пиксель после прокрутки и изменения высоты');
  await large.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: три устройства, свободная ширина, состояние формы и диалога, переход между историями и узкая панель.');
} finally {
  await browser.close();
}
