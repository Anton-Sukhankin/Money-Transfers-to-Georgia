import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { paperPaletteCheck } from './check-paper-palette.mjs';

const catalog = process.env.CATALOG_URL || 'http://127.0.0.1:6417';
const require = createRequire(import.meta.url);
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const response = await fetch(catalog + '/index.json');
  assert.ok(response.ok, 'Storybook index');
  const { entries } = await response.json();
  const stories = Object.values(entries).filter(entry => entry.type === 'story');
  const register = await readFile('docs/paper-components.md', 'utf8');
  const methodFrames = await readFile('prototype/paper-details-handoff.md', 'utf8');
  const publicIndex = await readFile('ui/paper/index.js', 'utf8');
  const exports = [];
  for (const module of publicIndex.matchAll(/export \* from '\.\/(\w+\.jsx)'/g)) {
    const source = await readFile('ui/paper/' + module[1], 'utf8');
    for (const match of source.matchAll(/export function (\w+)/g)) {
      const line = register.split('\n').find(row => row.startsWith('| `' + match[1] + '`'));
      assert.ok(line, 'Нет записи для ' + match[1]);
      const story = line.match(/path=\/story\/([a-z\d-]+)/)?.[1];
      assert.ok(entries[story], 'Отсутствует превью ' + match[1]);
      exports.push(match[1]);
    }
  }
  const documented = Array.from(register.matchAll(/^\| `(\w+)` \|/gm), match => match[1]);
  assert.deepEqual([...exports].sort(), documented.sort(), 'Реестр и публичные экспорты должны совпадать');
  for (const link of methodFrames.matchAll(/path=\/story\/(paper-detail--[a-z-]+)/g)) {
    assert.equal(entries[link[1]]?.type, 'story', 'История экрана или окна отсутствует: ' + link[1]);
  }
  const problems = [];
  const audits = [];
  const measurements = [];
  const palette = paperPaletteCheck();
  const detailExamples = {
    crown:'4 570,44', agent:'4 579,90', interbank:'4 631,94', iban:'4 488,61',
    'current-card':'4 471,25', 'current-usdt':'4 628,17', 'current-crown':'4 552,76',
  };
  const checkedDialogs = [];
  const offerDialogs = {
    'paper-detail--usdt-terms': 'Условия объявления',
    'paper-detail--usdt-calculation': 'Расчёт суммы',
    'paper-detail--usdt-receipt': 'Как получить деньги',
    'paper-detail--usdt-preparation': 'Что подготовить',
  };
  async function checkHeaders(page, name) {
    await page.evaluate(() => Promise.allSettled(document.getAnimations()
      .filter(animation => animation.id.startsWith('paper-')).map(animation => animation.finished)));
    const headers = page.locator('.paper-header, .pd-dialog-head');
    const fullScreenLayouts = await page.locator('.paper-picker-dialog[open], .paper-amount-editor[data-picker]')
      .evaluateAll(nodes => nodes.map(dialog => {
        const header = dialog.querySelector('.paper-header').getBoundingClientRect();
        const content = dialog.querySelector('.pe-bank-search, .pe-currency-row, iframe').getBoundingClientRect();
        const shell = dialog.getBoundingClientRect();
        return [header.top - shell.top, content.top - header.bottom, header.left - shell.left, content.left - shell.left]
          .map(Math.round);
      }));
    for (const layout of fullScreenLayouts) {
      assert.deepEqual(layout, [12, 32, 16, 16], name + ' — отступы полноэкранного окна');
    }
    for (const title of await page.locator('.paper-editor-sheet h2:visible, .pr-state-copy h2:visible, .pe-lari h2:visible').all()) {
      assert.equal(await title.evaluate(el => getComputedStyle(el).fontSize), '20px', name + ' — размер заголовка состояния или редактора');
    }
    for (const header of await headers.all()) {
      const geometry = await header.evaluate(el => {
        const rect = element => element.getBoundingClientRect();
        const bounds = rect(el);
        const title = rect(el.querySelector('h1, h2'));
        const button = el.querySelector('.paper-back');
        const control = button && rect(button);
        const icon = button && rect(button.querySelector('svg'));
        const dialog = el.classList.contains('pd-dialog-head');
        const description = el.querySelector('p');
        const context = dialog && el.hasAttribute('data-context');
        const detailPanel = /^(Расчёт суммы|Как получить деньги|Что подготовить)$/.test(el.querySelector('h2')?.textContent);
        return {
          correctOrder: !button || (dialog ? el.lastElementChild : el.firstElementChild) === button,
          dialogEdges: !dialog || Boolean(control && Math.abs(title.left - bounds.left) < 0.1 && Math.abs(control.right - bounds.right) < 0.1),
          buttonSize: control && [control.width, control.height],
          iconBox: icon && [icon.width, icon.height, icon.left - control.left, icon.top - control.top],
          size: getComputedStyle(el.querySelector('h1, h2')).fontSize,
          gap: control ? (dialog ? control.left - title.right : title.left - control.right) : title.left - bounds.left,
          expectedGap: button ? 12 : 0,
          titleFits: title.right <= bounds.right + 0.1,
          descriptionGap: description && rect(description).top - title.bottom,
          expectedDescriptionGap: context && !detailPanel ? 3 : 5,
          contextSize: context ? getComputedStyle(description).fontSize : null,
          expectedContextSize: detailPanel ? '15px' : '13px',
        };
      });
      assert.ok(geometry.correctOrder && geometry.titleFits && geometry.dialogEdges, name + ' — порядок и выравнивание заголовка и кнопки');
      if (geometry.buttonSize) assert.deepEqual(geometry.buttonSize, [50, 50], name + ' — размер кнопки навигации');
      if (geometry.iconBox) assert.deepEqual(geometry.iconBox, [20, 20, 15, 15], name + ' — пиктограмма по центру');
      assert.equal(geometry.size, '20px', name + ' — размер заголовка');
      assert.ok(Math.abs(geometry.gap - geometry.expectedGap) < 0.1, name + ' — отступ кнопки от текста');
      if (geometry.descriptionGap !== null) assert.ok(Math.abs(geometry.descriptionGap - geometry.expectedDescriptionGap) < 0.1, name + ' — отступ описания');
      if (geometry.contextSize !== null) assert.equal(geometry.contextSize, geometry.expectedContextSize, name + ' — кегль описания');
    }
  }
  async function checkSummaryGap(page, name) {
    const gap = await page.locator('.paper-bank-pair').evaluate(card => {
      const header = card.closest('.paper-screen').querySelector('.paper-header');
      const body = card.closest('.paper-scroll-body');
      const scrollTop = body && !body.contains(header) ? body.scrollTop : 0;
      return card.getBoundingClientRect().top + scrollTop - header.getBoundingClientRect().bottom;
    });
    assert.ok(Math.abs(gap - 16) < 0.1, name + ' — отступ перед карточкой банка: ' + gap);
  }
  async function checkBankSelection(page) {
    const group = page.getByRole('group', { name: 'Банк получения' });
    const choices = await group.getByRole('button').all();
    assert.equal(choices.length, 5);
    for (const choice of choices) {
      await choice.click();
      assert.equal(await page.getByRole('status').innerText(), await choice.innerText());
      assert.equal(await choice.evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
      const logo = choice.locator('.paper-bank-mark');
      assert.deepEqual(await logo.evaluate(node => [getComputedStyle(node).backgroundColor, node.offsetWidth]), ['rgba(0, 0, 0, 0)', 32]);
    }
  }
  async function checkDetails(page, example) {
    const summary = page.locator('.paper-bank-pair');
    assert.deepEqual(await summary.locator('button').evaluateAll(rows => rows.map(row => row.dataset.field)),
      ['sender', 'budget', 'bank']);
    assert.equal(await summary.locator('.pd-amount :is(button, input, [role="button"])').count(), 0,
      example + ' — рассчитанная сумма доступна только для просмотра');
    const budgetEdit = summary.locator('[data-field="budget"] .paper-edit');
    assert.ok(await budgetEdit.isVisible(), example + ' — видно действие изменения исходной суммы');
    assert.equal(await budgetEdit.innerText(), 'Изменить');
    const [sending, receiving] = await summary.locator('.paper-transfer-stage').all();
    const [sender, budget, bank, amount] = await Promise.all([
      sending.locator('[data-field="sender"]').boundingBox(), sending.locator('[data-field="budget"]').boundingBox(),
      receiving.locator('[data-field="bank"]').boundingBox(), receiving.locator('.pd-amount').boundingBox(),
    ]);
    const gap = (upper, lower) => Math.round(lower.y - upper.y - upper.height);
    assert.deepEqual([gap(sender, budget), gap(bank, amount)], [4, 4], example + ' — расстояние внутри этапов');
    if (example === 'crown') {
      const control = await summary.getByRole('group', { name: 'Способ получения' }).boundingBox();
      assert.deepEqual([gap(budget, control), control.height, gap(control, bank)], [16, 48, 16],
        'Корона — выбор формы между бюджетом и получателем');
    } else {
      assert.equal(gap(budget, bank), 8, example + ' — расстояние между этапами');
    }
    assert.ok((await page.locator('.pd-money').innerText()).includes(detailExamples[example]), example);
    const divider = page.locator('.pd-amount > .pd-quote + .pd-metrics');
    assert.equal(await divider.count(), 1, example + ' — две секции в одной карточке');
    assert.equal(await divider.evaluate(el => getComputedStyle(el).borderTop), '1px solid rgb(207, 205, 186)');
    const columns = divider.locator('.pd-metric');
    const widths = await columns.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
    assert.ok(Math.abs(widths[0] - widths[1]) <= 1, example + ' — равные ячейки показателей');
    assert.deepEqual(await columns.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).borderInlineStartWidth)), ['0px', '1px']);
    assert.equal(await columns.last().evaluate(node => getComputedStyle(node).borderInlineStart), '1px solid rgb(207, 205, 186)');
    const footer = page.getByRole('button',{name:'Перейти к обмену'});
    assert.equal(await footer.count(), Number(['agent','current-usdt'].includes(example)));
    if (await footer.count()) {
      const panel = page.locator('.pd-provider');
      assert.equal((await panel.innerText()).trim(), 'Перейти к обмену');
      const buttonBox = await footer.boundingBox();
      const panelBox = await panel.boundingBox();
      assert.equal(panelBox.y + panelBox.height - buttonBox.y - buttonBox.height, 16);
    }
    for (const name of ['Расчёт суммы','Как получить деньги','Что подготовить']) {
      const opener = page.getByRole('button',{name});
      const caption = opener.locator('.pd-action-description');
      assert.ok(await caption.isVisible(), example + ' — ' + name);
      const [rowBox, copyBox, titleBox, captionBox, chevronBox] = await Promise.all([
        opener.boundingBox(), opener.locator('.pd-action-copy').boundingBox(),
        opener.locator('.pd-action-copy > span').first().boundingBox(), caption.boundingBox(),
        opener.locator(':scope > svg').boundingBox(),
      ]);
      const center = box => box.y + box.height / 2;
      assert.equal(captionBox.y - titleBox.y - titleBox.height, 5, example + ' — отступ у ' + name);
      assert.equal(center(copyBox), center(rowBox), example + ' — центрирование текста у ' + name);
      assert.equal(center(chevronBox), center(rowBox), example + ' — центрирование шеврона у ' + name);
      const copy = await caption.innerText();
      assert.ok(copy.trim().length > 0);
      assert.equal(await page.getByRole('button', { name: name + ' ' + copy, exact: true }).count(), 1);
      if (name === 'Расчёт суммы') assert.equal(copy.includes('комиссия'), example === 'current-card');
      await opener.click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      await checkHeaders(page, example + ' · ' + name);
      await checkSummaryGap(page, example + ' · ' + name);
      await palette.check(page, example + ' · ' + name);
      if (name === 'Расчёт суммы') {
        const fee = dialog.getByText('Комиссия банка РФ');
        assert.equal(await fee.count(), Number(example === 'current-card'));
        if (example === 'current-card') assert.ok(await dialog.getByText('1 300 RUB').isVisible());
      }
      if (name === 'Как получить деньги') {
        const branches = ['iban', 'current-card'].includes(example);
        const list = dialog.getByRole('list', { name: branches ? 'Варианты получения' : 'Порядок получения' });
        const expectedSteps = example === 'current-usdt' ? 3 : 2;
        assert.equal(await list.getByRole('listitem').count(), expectedSteps);
        for (const step of await list.getByRole('listitem').all()) {
          const route = await step.evaluate(el => {
            const mark = el.querySelector('.pd-route-mark');
            const ring = getComputedStyle(mark);
            const dot = getComputedStyle(mark, '::after');
            const line = getComputedStyle(el, '::before');
            const heading = el.querySelector('h3');
            const headingStyle = getComputedStyle(heading);
            const markerBox = mark.getBoundingClientRect();
            const row = el.getBoundingClientRect();
            const nextMark = el.nextElementSibling?.querySelector('.pd-route-mark').getBoundingClientRect();
            return {
              appearance: [ring.width, ring.height, ring.backgroundColor, ring.borderTop, dot.width, dot.backgroundColor],
              type: [headingStyle.fontSize, getComputedStyle(el.querySelector('p')).fontSize],
              center: markerBox.top + markerBox.height / 2 - heading.getBoundingClientRect().top,
              halfLine: parseFloat(headingStyle.lineHeight) / 2,
              line: nextMark ? [line.borderInlineStart, row.top + parseFloat(line.top) - markerBox.bottom,
                nextMark.top - (row.bottom - parseFloat(line.bottom))] : [line.content],
            };
          });
          assert.deepEqual(route.appearance, ['11px', '11px', 'rgb(255, 255, 255)', '1px solid rgb(17, 17, 17)',
            '3px', 'rgb(34, 34, 34)'], example + ' — указатель маршрута');
          assert.deepEqual(route.type, ['15px', '13px'], example + ' — шрифт заголовка и текста этапа');
          assert.equal(route.center, route.halfLine, example + ' — маркер на уровне первой строки заголовка');
          assert.deepEqual(route.line, await step.evaluate(el => el.nextElementSibling !== null)
            ? ['1px dashed rgb(102, 102, 102)', 4, 4] : ['none'], example + ' — линия с зазорами между маркерами');
        }
        if (branches) {
          assert.deepEqual(await list.getByRole('heading').allTextContents(), ['По номеру карты', 'По IBAN']);
          assert.equal(await list.getByText('или', { exact: true }).count(), 1);
          assert.equal(await list.getByText('Конвертация').count(), 0);
          assert.match(await dialog.locator('.pd-receipt > section').innerText(), /Конвертация/);
        }
        if (['crown', 'current-crown'].includes(example)) {
          assert.equal(await list.getByRole('heading').first().innerText(), 'Перед отправкой');
        }
        if (example === 'agent') assert.equal(await list.getByRole('heading').first().innerText(), 'Отправка рублей в России');
      }
      if (name === 'Что подготовить' && ['iban', 'current-card'].includes(example)) assert.match(await dialog.innerText(), /возврат/i);
      if (name === 'Что подготовить') {
        const notice = dialog.locator('.pd-notice');
        assert.equal(await notice.count(), 1, example);
        if (await notice.count()) {
          const geometry = await notice.evaluate(node => {
            const mark = node.firstElementChild;
            const icon = mark.getBoundingClientRect();
            const copy = node.lastElementChild.getBoundingClientRect();
            return [icon.width, icon.height, copy.left - icon.right, copy.top - icon.top,
              getComputedStyle(mark).backgroundColor, getComputedStyle(mark).color];
          });
          assert.deepEqual(geometry, [26, 26, 12, 0, 'rgba(0, 0, 0, 0)', 'rgb(241, 164, 88)'], example);
          assert.equal(await notice.locator('circle').first().evaluate(el => getComputedStyle(el).fill), 'rgb(241, 164, 88)');
        }
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await opener.evaluate(el => document.activeElement === el));
      checkedDialogs.push([example,name]);
    }
  }
  const paperReference = {
    'paper-entry--parameters': [['.pe-input-box',368,70], ['.pe-bank-field button',368,70],
      ['.pe-footer button[type="submit"]',368,47], ['.pe-reset',368,47]],
    'paper-results--found': [['.paper-back',50,50], ['[data-stage="sender"]',368,167], ['[data-stage="bank"]',368,68], ['.pr-row-icon',48,48]],
    'paper-detail--crown': [['[data-stage="sender"]',368,167], ['.paper-summary-amount',368,96], ['.pd-amount',368,220], ['.pd-action',368,80]],
  };
  const queue = [...stories];
  async function inspect() {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on('pageerror', error => problems.push(error.message));
    while (queue.length) {
      const { id } = queue.shift();
      await page.goto(catalog + '/iframe.html?viewMode=story&id=' + id);
      if (id === 'paper-flow--launch') {
        const splash = page.getByRole('status', { name: 'Запускаем приложение' });
        await splash.waitFor();
        const logo = splash.locator('.app-launch-logo img');
        assert.equal(await splash.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(120, 207, 108)');
        assert.deepEqual(await logo.evaluateAll(images => Promise.all(images.map(async image => {
          await image.decode();
          const style = getComputedStyle(image);
          return [image.naturalWidth, image.naturalHeight, style.animationName, style.animationDuration];
        }))), Array(2).fill([128, 26, 'launch-unfold', '0.93s']));
        assert.equal(await page.locator('main[inert]').count(), 1);
        await splash.waitFor({ state: 'detached' });
        await page.getByRole('heading', { name: 'Параметры перевода' }).waitFor();
      }
      await page.locator('#storybook-root .paper-ui').first().waitFor();
      if (/^paper-entry--(sender-bank|recipient-bank|currencies)/.test(id)) await page.getByRole('dialog').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await checkHeaders(page, id);
      if (id === 'paper-entry--edit' || id === 'paper-base--screen') {
        assert.equal(await page.locator('.paper-header p').innerText(), 'Измените сумму, банк или условия перевода');
      }
      if (id === 'paper-entry--edit') {
        const close = page.getByRole('button', { name: 'Закрыть', exact: true });
        assert.ok(await close.isVisible());
        assert.equal(await close.locator('path').getAttribute('d'), 'M6 6l12 12M18 6 6 18');
      }
      await palette.check(page, id);
      if (id === 'paper-amount-editor--rubles') {
        const viewport = page.viewportSize();
        await page.setViewportSize({ ...viewport, width: 320 });
        const editor = page.getByRole('dialog', { name: 'Изменить сумму' });
        const chips = editor.getByRole('group', { name: 'Быстрые суммы' }).getByRole('button');
        await chips.first().waitFor();
        assert.deepEqual((await chips.allTextContents()).map(text => text.replace(/\s/g, '')),
          ['15000₽', '30000₽', '50000₽']);
        const positions = await chips.evaluateAll(buttons => buttons.map(button => button.offsetTop));
        assert.deepEqual(positions, Array(3).fill(positions[0]), 'Три суммы в одном ряду при 320 px');
        const preset = chips.nth(1);
        const amount = editor.getByRole('textbox', { name: 'Сумма перевода' });
        await preset.click();
        assert.match(await amount.inputValue(), /^30\s000$/);
        assert.equal(await preset.getAttribute('aria-pressed'), 'true');
        await preset.evaluate(async button => {
          await new Promise(resolve => requestAnimationFrame(resolve));
          await Promise.allSettled(button.getAnimations({ subtree: true }).map(animation => animation.finished));
        });
        await palette.check(page, id + ' · выбранная быстрая сумма');
        await preset.click();
        assert.equal(await amount.inputValue(), '');
        await page.setViewportSize(viewport);
      }
      const amountCaptions = await page.locator('.paper-amount-heading > :first-child, .pd-amount-label')
        .evaluateAll(nodes => nodes.map(node => {
          const { fontSize, lineHeight, fontWeight } = getComputedStyle(node);
          return { label: node.textContent, fontSize, lineHeight, fontWeight };
        }));
      if (id === 'paper-results--found' || id === 'paper-detail--crown') {
        const labels = id === 'paper-results--found' ? ['Сумма перевода'] : ['Сумма перевода', 'Расчёт «Золотой Короны»'];
        assert.deepEqual(amountCaptions.map(caption => caption.label), labels, id);
      }
      for (const { label, fontSize, lineHeight, fontWeight } of amountCaptions) {
        assert.deepEqual([fontSize, lineHeight, fontWeight], ['13px', '18px', '400'], id + ' — ' + label);
      }
      const amounts = await page.locator('.paper-budget-value > :first-child, .pd-money').evaluateAll(nodes =>
        nodes.map(node => {
          const { fontWeight, fontSize, lineHeight } = getComputedStyle(node);
          return {
            receiving: node.matches('.pd-money'),
            hasResultCard: Boolean(node.closest('.pd-screen')?.querySelector('.pd-amount')),
            fontWeight, fontSize, lineHeight,
          };
        }));
      for (const { receiving, hasResultCard, fontWeight, fontSize, lineHeight } of amounts) {
        const expected = receiving ? ['500', '40px', '43px'] : [hasResultCard ? '400' : '500', '32px', '38px'];
        assert.deepEqual([fontWeight, fontSize, lineHeight], expected,
          id + (receiving ? ' — сумма к получению' : ' — сумма до получения'));
      }
      const [contentTop, compactTop, fullscreenLoading] = await page.locator('#storybook-root .paper-ui').first()
        .evaluate(screen => [screen.firstElementChild.getBoundingClientRect().top + window.scrollY,
          screen.matches('.paper-screen') && Boolean(screen.querySelector('.paper-header')),
          screen.firstElementChild.matches('[data-transfer-loading]')]);
      assert.equal(contentTop, fullscreenLoading ? 0 : compactTop ? 12 : 16, id + ' — верхний край первого блока');
      if (fullscreenLoading) {
        const loading = await page.locator('[data-transfer-loading]').evaluate(node => {
          const bounds = node.getBoundingClientRect();
          const cards = Array.from(node.querySelectorAll('.transfer-loading-card'), card =>
            card.querySelector('stop').getAttribute('stop-color'));
          return [bounds.width, bounds.height, getComputedStyle(node).backgroundColor, cards];
        });
        assert.deepEqual(loading, [page.viewportSize().width, page.viewportSize().height, 'rgb(255, 255, 255)', ['#a9eb86', '#80db9b', '#ceef93']], id + ' — экран загрузки');
      }
      if (id === 'paper-entry--subscription') {
        const toggle = page.getByRole('switch', { name: 'Есть подписка в банке отправителя' });
        assert.deepEqual(await toggle.evaluate(input => {
          const row = input.closest('label');
          const [copy] = row.children;
          const [title, description] = Array.from(copy.children, node => {
            const type = getComputedStyle(node);
            return [type.fontSize, type.lineHeight, type.fontWeight];
          });
          return [title, description, getComputedStyle(copy).gap, getComputedStyle(row).alignItems];
        }), [['15px', '20px', '500'], ['13px', '16px', '400'], '5px', 'center']);
        await toggle.check();
        assert.ok(await toggle.isChecked());
      }
      if (id === 'paper-entry--presets') {
        const quick = page.getByRole('group', { name: 'Быстрые суммы' });
        assert.equal(await quick.evaluate(group => getComputedStyle(group).paddingInline), '0px');
        const preset = quick.getByRole('button', { name: /30\s000/ });
        const amount = page.getByRole('textbox', { name: 'Сумма перевода' });
        await preset.click();
        assert.match(await amount.inputValue(), /30\s000/);
        await preset.click();
        assert.equal(await amount.inputValue(), '');
      }
      if (id === 'paper-amount-editor--lari-target') {
        const dialog = page.getByRole('dialog', { name: 'Изменить сумму' });
        await dialog.getByRole('textbox', { name: 'Сумма к получению' }).fill('4200');
        await dialog.getByRole('button', { name: 'Применить' }).click();
        await dialog.waitFor({ state: 'hidden' });
        const budget = page.locator('button[data-field="budget"]');
        assert.match(await budget.innerText(), /4\s200\s+GEL/);
        await budget.click();
        assert.match(await dialog.getByRole('textbox', { name: 'Сумма к получению' }).inputValue(), /4\s200/);
      }
      if (['paper-entry--parameters', 'paper-entry--both-banks', 'paper-entry--edit'].includes(id)) {
        const layout = await page.locator('.pe-entry').evaluate(screen => {
          const header = screen.querySelector('.paper-header');
          const body = screen.querySelector('.paper-scroll-body');
          const form = body.querySelector('.pe-form');
          return [header.closest('.paper-pinned-header')?.nextElementSibling === body,
            form.getBoundingClientRect().top - header.getBoundingClientRect().bottom,
            header.querySelector('h1')?.textContent, header.querySelector('p')?.textContent];
        });
        const edit = id === 'paper-entry--edit';
        assert.deepEqual(layout, [true, 16,
          edit ? 'Параметры сравнения' : 'Параметры перевода',
          edit ? 'Измените сумму, банк или условия перевода' : 'Укажите банки и сумму, чтобы сравнить способы перевода в Грузию.'],
          id + ' — шапка и область формы');
        if (!edit) {
          const spacing = await page.locator('.pe-entry-underline').evaluate(screen => {
            const box = selector => screen.querySelector(selector).getBoundingClientRect();
            const fields = box('.pe-entry-fields'), switches = box('.pe-conditions');
            const form = box('.pe-form'), bounds = screen.getBoundingClientRect();
            const gap = switches.top - fields.bottom;
            const idealTop = bounds.top + (bounds.height - fields.height) / 2;
            const fittedTop = Math.min(idealTop, form.bottom - switches.height - fields.height - 32);
            const target = Math.max(form.top, fittedTop - 32);
            return [Math.abs(gap - (form.bottom - switches.bottom)), Math.abs(fields.top - target),
              Math.abs(fields.left + fields.right - bounds.left - bounds.right), gap];
          });
          assert.ok(spacing.slice(0, 3).every(delta => delta <= 1) && spacing[3] >= 15.99,
            id + ' — подъём полей на 32 px и равные промежутки вокруг переключателей: ' + spacing.join(', '));
          const switchOffsets = await page.locator('.pe-conditions').evaluate(group => {
            const bounds = group.getBoundingClientRect();
            const field = group.closest('form').querySelector('.pe-bank-field button').getBoundingClientRect();
            const rows = Array.from(group.querySelectorAll('.pe-condition'));
            return [
              rows[0].getBoundingClientRect().top - bounds.top,
              bounds.bottom - rows.at(-1).getBoundingClientRect().bottom,
              ...rows.flatMap(row => [
                row.querySelector('.pe-condition-copy').getBoundingClientRect().left - field.left,
                field.right - row.querySelector('input').getBoundingClientRect().right,
              ]),
            ];
          });
          assert.deepEqual(switchOffsets, [0, 0, 0, 0, 0, 0], id + ' — переключатели выровнены по краям полей');
        }
      }
      if (['paper-results--found', 'paper-results--single'].includes(id)) {
        const listSpacing = await page.locator('.pr-list').evaluate(list => {
          const rect = selector => list.querySelector(selector).getBoundingClientRect();
          const row = rect('.pr-row'), icon = rect('.pr-row-icon'), name = rect('.pr-row-name');
          const figure = rect('.pr-row-figures'), legend = rect('.pr-legend');
          return [row.top - legend.bottom, icon.width, name.left - icon.right, figure.left - name.right];
        });
        assert.deepEqual(listSpacing, [8, 48, 12, 8], id + ' — общая сетка списка');
        const rowColumns = await page.locator('.pr-row').evaluateAll(rows => {
          const rect = node => node.getBoundingClientRect();
          const center = box => box.top + box.height / 2;
          return rows.flatMap(row => ['.pr-row-name', '.pr-row-figures'].map(selector => {
            const column = row.querySelector(selector);
            const [first, second] = column.children;
            return [center(rect(column)) - center(rect(row)), second ? rect(second).top - rect(first).bottom : null];
          }));
        });
        for (const [offset, gap] of rowColumns) {
          assert.ok(Math.abs(offset) <= 0.5, id + ' — центрирование колонки');
          if (gap !== null) assert.equal(gap, 5, id + ' — отступ внутри колонки');
        }
      }
      const fills = await page.evaluate(() => {
        const color = element => getComputedStyle(element).backgroundColor;
        const colorsOf = selector => Array.from(document.querySelectorAll(selector), color);
        return {
          pages: [document.body, ...document.querySelectorAll('.paper-screen')].map(color),
          budgets: [...document.querySelectorAll('.pe-input-box:not([data-disabled]):not([data-error])')].map(box =>
            ({ color: color(box), primary: Boolean(box.closest('.pe-primary-fields, .pe-budget[data-layout="entry"]')) })),
          primaryBankFields: colorsOf('.pe-primary-fields .pe-bank-field button'),
          budgetErrors: colorsOf('.pe-input-box[data-error]'),
          disabledBudgets: colorsOf('.pe-input-box[data-disabled]'),
          icons: colorsOf('.pr-row-icon .paper-method-mark, .pd-action-mark, .pe-currency-symbol'),
          cards: colorsOf('.pd-amount'),
        };
      });
      for (const color of fills.pages) assert.equal(color, 'rgb(255, 255, 255)', id + ' — фон экрана');
      for (const { color, primary } of fills.budgets) {
        assert.equal(color, primary ? 'rgba(0, 0, 0, 0)' : 'rgb(250, 250, 248)', id + ' — поле бюджета');
      }
      for (const color of fills.primaryBankFields) {
        assert.equal(color, 'rgba(0, 0, 0, 0)', id + ' — поле банка');
      }
      for (const color of fills.budgetErrors) assert.equal(color, 'rgb(255, 255, 255)', id + ' — поле с ошибкой');
      for (const color of fills.disabledBudgets) assert.equal(color, 'rgb(242, 243, 241)', id + ' — отключённое поле');
      for (const color of fills.icons) assert.equal(color, 'rgb(240, 240, 238)', id + ' — подложка пиктограммы');
      for (const color of fills.cards) assert.equal(color, 'rgb(214, 237, 193)', id + ' — фон суммы к получению и показателей');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id);
      const example = id.replace('paper-detail--','');
      if (Object.hasOwn(detailExamples,example) || ['paper-results--found','paper-results--single'].includes(id)) {
        await checkSummaryGap(page, id);
        const rows = page.locator(Object.hasOwn(detailExamples,example) ? '.pd-action' : '.pr-row');
        const borders = await rows.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).borderBottom));
        assert.ok(borders.length > 0, id);
        for (const border of borders) assert.equal(border, '1px solid rgb(211, 212, 208)', id + ' — нижняя линия строки');
      }
      if (Object.hasOwn(detailExamples,example)) await checkDetails(page,example);
      if (Object.hasOwn(offerDialogs, id)) {
        const dialog = page.getByRole('dialog', { name: offerDialogs[id] });
        assert.ok(await dialog.getByText('Bybit · Atlas Desk', { exact: true }).isVisible(), id);
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
      }
      if (id === 'paper-detail--usdt' || Object.hasOwn(offerDialogs, id)) {
        const destination = page.locator('.usdt-destination');
        assert.match(await page.locator('.usdt-chosen').innerText(), /Atlas Desk/);
        assert.match(await destination.locator('.pd-money').innerText(), /10\s840,99/);
        assert.equal(await destination.locator('.pd-amount').getByRole('button').count(), 0);
        const account = page.getByRole('radio', { name: 'На счёт' });
        await account.check();
        assert.match(await destination.locator('.pd-money').innerText(), /10\s771,21/);
      }
      if (id === 'paper-detail--usdt-offers') {
        await page.getByRole('button', { name: /Atlas Desk/ }).click();
        await page.locator('.usdt-chosen').getByText('Atlas Desk', { exact: true }).waitFor();
        await page.getByRole('button', { name: 'Назад', exact: true }).click();
        await page.getByRole('heading', { name: 'Выбор объявления' }).waitFor();
      }
      if (['paper-entry--sender-bank', 'paper-entry--recipient-bank'].includes(id)) {
        const rows = await page.locator('.pe-bank').evaluateAll(nodes => nodes.map(node => {
          const style = getComputedStyle(node);
          return [node.getBoundingClientRect().height, style.borderBottomWidth, style.borderBottomColor];
        }));
        assert.equal(rows.length, id === 'paper-entry--sender-bank' ? 10 : 5);
        rows.forEach(([height, width, color], index) => {
          assert.equal(height, 72, id);
          assert.equal(width, index === rows.length - 1 ? '0px' : '1px', id);
          if (index < rows.length - 1) assert.equal(color, 'rgb(211, 212, 208)', id);
        });
      }
      if (id === 'paper-entry--bank-choices') {
        await checkBankSelection(page);
        assert.equal(await page.locator('.pe-choice-indicator:visible').count(), 0, 'Вне модального окна отметки скрыты');
      }
      if (['paper-entry--parameters','paper-results--found','paper-detail--crown'].includes(id)) {
        await page.setViewportSize({ width:400, height:780 });
        if (id === 'paper-entry--parameters') {
          const buttons = await page.getByRole('group', { name: 'Быстрые суммы' }).getByRole('button').all();
          const boxes = await Promise.all(buttons.map(button => button.boundingBox()));
          assert.deepEqual(boxes.map(({ x, width, height }) => [Math.round(x), Math.round(width), Math.round(height)]),
            [[16, 117, 36], [141, 117, 36], [267, 117, 36]], 'Ряд быстрых сумм при ширине 400 px');
          assert.deepEqual(boxes.map(box => box.y - boxes[0].y), [0, 0, 0]);
          const fieldInsets = await page.locator('.pe-entry-underline').evaluate(screen => {
            const { left, right } = screen.getBoundingClientRect();
            const labels = Array.from(screen.querySelectorAll('.pe-float-label'));
            const amount = screen.querySelector('.pe-budget input');
            const rightControls = Array.from(screen.querySelectorAll('.pe-field-chevron, .pe-currency-toggle'));
            return [labels.map(label => Math.round(label.getBoundingClientRect().left - left)),
              Math.round(amount.getBoundingClientRect().left - left),
              rightControls.map(control => Math.round(right - control.getBoundingClientRect().right))];
          });
          assert.deepEqual(fieldInsets, [[16, 16, 16], 16, [16, 16, 16, 16]], 'Края плейсхолдеров, поля суммы и шевронов');
          const currencyAppearance = await page.locator('.pe-currency-toggle').evaluate(button => {
            const style = getComputedStyle(button);
            const flag = getComputedStyle(button.querySelector('.pe-flag'));
            return [style.backgroundColor, style.paddingInlineStart, style.fontSize, style.fontWeight,
              flag.width, flag.height, flag.borderTopWidth, flag.borderTopColor, flag.borderRadius];
          });
          assert.deepEqual(currencyAppearance,
            ['rgba(0, 0, 0, 0)', '8px', '16px', '500', '19px', '20px', '2px', 'rgb(96, 96, 96)', '4px']);
          const fieldGaps = await page.locator('.pe-entry-underline').evaluate(screen => {
            const bounds = selector => screen.querySelector(selector).getBoundingClientRect();
            const sender = bounds('[data-block="parameters.senderBank"]');
            const amount = bounds('.pe-field-group');
            const recipient = bounds('[data-block="parameters.bank"]');
            return [amount.top - sender.bottom, recipient.top - amount.bottom];
          });
          assert.deepEqual(fieldGaps, [32, 32], 'Отступы по обе стороны блока суммы');
        }
        for (const [selector,width,height] of paperReference[id]) {
          const bounds = await page.locator(selector).first().boundingBox();
          assert.ok(bounds && Math.abs(bounds.width-width)<=1 && Math.abs(bounds.height-height)<=2,
            id + ' ' + selector + ' ' + JSON.stringify(bounds));
          if (width === 368) {
            const viewport = page.viewportSize().width;
            assert.deepEqual([bounds.x, viewport - bounds.x - bounds.width], [16, 16], id + ' ' + selector);
          }
          measurements.push({ story:id, selector, paper:[width,height], browser:[bounds.width,bounds.height] });
        }
        await page.screenshot({path:'prototype/evidence/' + id + '.png',fullPage:true});
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const issues = await page.evaluate(async () => (await window.axe.run('.paper-ui', {
          runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] },
        })).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
        audits.push({ story: id, issues });
        await page.setViewportSize({ width:390, height:844 });
      }
    }
    await page.close();
  }
  await Promise.all([inspect(), inspect(), inspect()]);
  const metricPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const [args, count] of [['reliability:!null', 1], ['lossAmount:!null;lossPercent:!null', 1],
    ['lossAmount:!null;lossPercent:!null;reliability:!null', 0]]) {
    const url = new URL('/iframe.html', catalog);
    url.search = new URLSearchParams({ viewMode: 'story', id: 'paper-detail--amount', args });
    await metricPage.goto(url.href);
    await metricPage.locator('.pd-quote').waitFor();
    const metrics = metricPage.locator('.pd-amount > .pd-metrics');
    assert.equal(await metrics.count(), count, args);
    if (count) {
      const cells = metrics.locator('.pd-metric');
      assert.equal(await cells.count(), 1, args);
      assert.equal(await cells.evaluate(el => getComputedStyle(el).borderInlineStartWidth), '0px');
    }
  }
  await metricPage.setViewportSize({ width: 320, height: 568 });
  for (const method of ['korona', 'usdt', 'interbank', 'agent', 'iban']) {
    const url = new URL('/iframe.html', catalog);
    url.search = new URLSearchParams({ viewMode: 'story', id: 'paper-detail--transfer-stages', args: 'method:' + method });
    await metricPage.goto(url.href);
    const destination = metricPage.locator('.pd-screen[data-method="' + method + '"] [data-stage="bank"]');
    await destination.waitFor();
    await metricPage.evaluate(() => document.fonts.ready);
    const cells = destination.locator('.pd-metric');
    if (method === 'usdt') {
      assert.equal(await cells.count(), 0, 'USDT — карточка выбранного объявления');
      assert.ok(await metricPage.locator('.usdt-chosen').isVisible());
      assert.ok(await destination.locator('.pd-money').isVisible());
      assert.ok(await metricPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), method);
      continue;
    }
    assert.equal(await cells.count(), 2, method);
    const [left, right] = await cells.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
    assert.ok(Math.abs(left - right) <= 1, method + ' — равные колонки при ширине 320 px');
    assert.ok(await metricPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), method);
  }
  await metricPage.close();
  assert.deepEqual(problems, []);
  assert.equal(checkedDialogs.length,Object.keys(detailExamples).length * 3);
  assert.ok(audits.every(a => !a.issues.length), JSON.stringify(audits));
  const report = { browser: await browser.version(), colorChecks: palette.verifyCoverage(), components: exports, stories: stories.map(s => s.id).sort(),
    accessibility: audits.sort((a, b) => a.story.localeCompare(b.story)),
    geometry: measurements.sort((a,b) => (a.story+a.selector).localeCompare(b.story+b.selector)) };
  await writeFile('prototype/evidence/paper-catalog.json', JSON.stringify(report, null, 2) + '\n');
  await writeFile('prototype/evidence/paper-detail.json', JSON.stringify({ dialogs:checkedDialogs.sort() }, null, 2) + '\n');
  console.log('PASS', exports.length, 'public components,', stories.length, 'rendered stories,', audits.length, 'axe audits');
} finally {
  await browser.close();
}
