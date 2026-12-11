import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { checkLocationMap } from './check-location-map.mjs';
import { parseBudget } from './model.mjs';
import { checkDialogContext, checkPickupMark, checkPayoutArt, checkReceiptSpacing, checkUsdtFlow } from './check-usdt-flow.mjs';

const base = process.env.PROTOTYPE_URL || 'http://127.0.0.1:6419';
const diagnostic = new URL('?scenario=diagnostic', base).href;
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'ru-RU' });
const errors = [];
const checks = [];
page.on('pageerror', error => errors.push(error.message));
const field = page.getByRole('textbox', { name: 'Сумма перевода' });
const rows = page.locator('.pr-row');
const button = name => page.getByRole('button', { name, exact: true });
const choose = async bank => {
  const picker = page.getByRole('dialog');
  await picker.getByRole('button', { name: bank, exact: true }).click();
  await picker.waitFor({ state: 'hidden' });
};
const entryBank = kind => page.getByRole('button', { name: kind === 'sender' ? /^Банк отправителя(?: |$)/ : /^Банк в Грузии(?: |$)/ });
const editBank = kind => page.locator('.paper-bank-row[data-field="' + kind + '"]');
const editAmount = page.getByRole('button', { name: /^Сумма перевода (?:Изменить )?.+ RUB$/ });
const amountDialog = page.getByRole('dialog', { name: 'Изменить сумму' });
const editorAmount = amountDialog.locator('input[inputmode]');
async function selectRecipient(bank = 'TBC Bank') {
  await entryBank('bank').click();
  await choose(bank);
}
const start = () => button('Сравнить варианты').click();
const edit = async () => {
  await editAmount.click();
  await amountDialog.waitFor();
};
const apply = async () => {
  await button('Применить').click();
  await amountDialog.waitFor({ state: 'hidden' });
};
const back = () => button('Назад').click();
const closeAmount = async () => {
  await amountDialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Сбросить изменения суммы?' });
  await confirm.getByRole('button', { name: 'Сбросить изменения', exact: true }).click();
  await confirm.waitFor({ state: 'hidden' });
};
const focused = element => element.evaluate(node => node === document.activeElement);
async function checkPickupDirectory(surface, preview) {
  const trigger = surface.getByRole('button', { name: /^Пункт выдачи Тбилиси Выбрать$/ });
  await checkPickupMark(trigger);
  await trigger.click();
  const dialog = surface.getByRole('dialog', { name: 'Пункты выдачи в Тбилиси' });
  assert.ok(await focused(dialog.getByRole('heading')));
  await dialog.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(animation => animation.finished)));
  await dialog.getByText('Выберите пункт, чтобы открыть карту', { exact: true }).waitFor();
  const offices = dialog.locator('.pe-banks').getByRole('button');
  assert.deepEqual(await offices.locator('.pd-pickup-copy > span').allTextContents(), [
    'TBC Bank · Центральное отделение', 'TBC Bank · Марджанишвили', 'TBC Bank · Дидубе',
    'TBC Bank · Мтацминда', 'TBC Bank · Ортачала',
  ]);
  assert.ok(await offices.evaluateAll(elements => elements.every(el =>
    el.getBoundingClientRect().height === 72 && getComputedStyle(el).borderBottomWidth === '1px')));
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  const search = dialog.getByRole('searchbox', { name: 'Поиск по названию или адресу' });
  await search.fill('ДИДУБЕ');
  assert.equal(await offices.count(), 1);
  await offices.getByText('проспект Акакия Церетели, 117', { exact: true }).waitFor();
  await search.fill('нет такого адреса');
  assert.equal(await offices.count(), 0);
  await dialog.getByRole('status').getByText('Пункт выдачи не найден').waitFor();
  for (const [street, coordinates] of [
    ['чавчавадзе', '41.709057,44.773011'], ['агмашенебели', '41.706944,44.799864'],
    ['церетели', '41.746028,44.778311'], ['руставели', '41.69905,44.798285'], ['горгасали', '41.681291,44.823787'],
  ]) {
    await search.fill(street);
    await checkLocationMap(page, surface, dialog, offices, coordinates);
  }
  await dialog.getByRole('button', { name: 'Закрыть' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await focused(trigger));
  await trigger.click();
  assert.equal(await offices.count(), 5);
  const viewport = page.viewportSize();
  const originalHeight = await preview?.evaluate(el => el.style.height);
  try {
    if (preview) await preview.evaluate(el => { el.style.height = '320px'; });
    else await page.setViewportSize({ ...viewport, height: 320 });
    await offices.last().scrollIntoViewIfNeeded();
    assert.ok(await dialog.locator('[data-screen-scroll]').evaluate(el => el.scrollTop > 0 && el.scrollWidth <= el.clientWidth));
    assert.ok(await offices.last().evaluate(el => el.getBoundingClientRect().bottom <= window.innerHeight + 1));
    await checkLocationMap(page, surface, dialog, offices.last(), '41.681291,44.823787', { escape: true });
  } finally {
    if (preview) await preview.evaluate((el, height) => { el.style.height = height; }, originalHeight);
    else await page.setViewportSize(viewport);
  }
  await dialog.getByRole('heading').press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await focused(trigger));
}

async function checkKoronaGuides(phone, form, verified = false) {
  const cash = form === 'cash';
  const receiptTrigger = phone.getByRole('button', { name: /^Как получить деньги/ });
  const receipt = phone.getByRole('dialog', { name: 'Как получить деньги' });
  await receiptTrigger.click();
  const guide = await receipt.innerText();
  await checkDialogContext(receipt, 'Золотая Корона');
  if (cash) {
    assert.match(guide, /готовность перевода/iu);
    assert.match(guide, /номер[ау]? перевода/iu);
    assert.match(guide, /приложении Korona/iu);
    assert.match(guide, /предъявите удостоверение личности/iu);
    if (verified) assert.doesNotMatch(guide, /4\s?500|4\s?636/);
    else assert.match(guide, /К выдаче наличными\s+4\s?500\s*GEL/iu);
    assert.doesNotMatch(guide, /Mobilebank|сняти|зачислен/iu);
  } else {
    assert.match(guide, /Когда перевод появится в TBC Mobilebank, откройте его и выберите свой счёт в подходящей валюте/);
    assert.doesNotMatch(guide, /пункт выдачи/iu);
  }
  const link = receipt.getByRole('link');
  assert.equal(await link.getAttribute('href'), cash ? 'https://koronapay.com/transfers/locations/?country=GE'
    : 'https://tbcbank.ge/en/other-products/money-transfers');
  await link.scrollIntoViewIfNeeded();
  assert.ok(await receipt.evaluate(el => el.scrollWidth <= el.clientWidth));
  await link.press('Escape');
  await receipt.waitFor({ state: 'hidden' });
  assert.ok(await focused(receiptTrigger));
  const prepTrigger = phone.getByRole('button', { name: /^Что подготовить/ });
  const prep = phone.getByRole('dialog', { name: 'Что подготовить' });
  await prepTrigger.click();
  const checklist = await prep.innerText();
  await checkDialogContext(prep, 'Золотая Корона');
  if (cash) {
    assert.match(checklist, /номер перевода/iu);
    assert.match(checklist, /удостоверение личности/iu);
    assert.match(checklist, /перечень.*в отделении/iu);
    assert.doesNotMatch(checklist, /Mobilebank|счёт/iu);
  } else {
    assert.match(checklist, /номер перевода, имя и фамилию отправителя/);
    assert.match(checklist, /сумму, валюту и страну отправления/);
    assert.match(checklist, /доступно ли зачисление этого перевода/);
  }
  assert.doesNotMatch(checklist, /4\s?500|4\s?570|4\s?636/);
  assert.doesNotMatch(guide + checklist, /учебн|данные условные/iu);
  assert.ok(await prep.evaluate(el => el.scrollWidth <= el.clientWidth));
  await prep.getByRole('button', { name: 'Закрыть' }).click();
  await prep.waitFor({ state: 'hidden' });
  assert.ok(await focused(prepTrigger));
}
async function checkBudgetFocus() {
  const box = page.locator('.pe-input-box');
  const currency = box.getByRole('button');
  const lineStyle = (pseudo = '::after') => box.evaluate((node, pseudo) => {
    const line = getComputedStyle(node, pseudo);
    return [node.getBoundingClientRect().height, parseFloat(line.blockSize), line.backgroundColor];
  }, pseudo);
  const [height] = await lineStyle();
  // The space near the field edge should accept a click just like the digits.
  await box.click({ position: { x: 6, y: 6 } });
  assert.ok(await focused(field));
  const [activeHeight, lineHeight, lineColor] = await lineStyle('::before');
  assert.equal(activeHeight, height);
  assert.ok(Math.abs(lineHeight - 1.7) < 0.05);
  assert.equal(lineColor, 'rgb(48, 48, 48)');
  assert.equal(await box.evaluate(node => getComputedStyle(node).outlineStyle), 'none');
  assert.equal(await field.evaluate(node => getComputedStyle(node).outlineStyle), 'none');
  await page.keyboard.press('Tab');
  assert.ok(await focused(currency));
  assert.equal(await currency.evaluate(node => getComputedStyle(node).outlineStyle), 'none');
  assert.deepEqual(await lineStyle(), [height, 1, 'rgb(143, 149, 143)']);
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'Выберите валюту' }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.ok(await focused(currency));
  await page.keyboard.press('Shift+Tab');
  assert.ok(await focused(field));
  assert.equal((await lineStyle('::before'))[2], 'rgb(48, 48, 48)');
}
const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
async function checkLaunchLogo() {
  const splash = page.getByRole('status', { name: 'Запускаем приложение' });
  const appearance = await splash.evaluate(async node => {
    const logo = node.querySelector('.app-launch-logo');
    await logo.decode();
    await Promise.all(logo.getAnimations().map(animation => animation.finished));
    const frame = node.getBoundingClientRect();
    const mark = logo.getBoundingClientRect();
    return {
      fillsViewport: frame.width === innerWidth && frame.height === innerHeight,
      background: getComputedStyle(node).backgroundColor,
      centered: Math.abs(mark.left + mark.width / 2 - innerWidth / 2) < 0.02
        && Math.abs(mark.top + mark.height / 2 - innerHeight / 2) < 0.02,
      logoSize: [mark.width, mark.height],
      dots: node.querySelectorAll('.transfer-loading-dot').length,
    };
  });
  assert.deepEqual(appearance, { fillsViewport: true, background: 'rgb(120, 207, 108)', centered: true, logoSize: [128, 26], dots: 0 });
  await splash.waitFor({ state: 'hidden' });
}
async function checkTransferLoading(kind) {
  const selector = `[data-transfer-loading="${kind}"]`;
  await page.waitForFunction(selector =>
    document.querySelector(selector)?.getAnimations({ subtree: true }).length === 3, selector);
  const appearance = await page.locator(selector).evaluate(node => {
    const { width, height } = node.getBoundingClientRect();
    return {
      fillsViewport: width === innerWidth && height === innerHeight,
      background: getComputedStyle(node).backgroundColor,
      dotColors: Array.from(node.querySelectorAll('.transfer-loading-dot'), dot => getComputedStyle(dot).backgroundColor),
      logos: node.querySelectorAll('.app-launch-logo').length,
      text: node.textContent.trim(),
      durations: node.getAnimations({ subtree: true }).map(animation => animation.effect.getTiming().duration),
    };
  });
  assert.deepEqual(appearance, {
    fillsViewport: true, background: 'rgb(255, 255, 255)', dotColors: Array(3).fill('rgb(120, 207, 108)'),
    logos: 0, text: '', durations: [2500, 2500, 2500],
  });
}
async function check(name, test) {
  await test();
  checks.push(name);
  console.log('PASS', name);
}

try {
  await check('Эталонный путь от пустой формы до получения', async () => {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await checkLaunchLogo();
    assert.equal(await entryBank('sender').innerText(), 'Банк отправителя');
    assert.equal(await entryBank('recipient').innerText(), 'Банк в Грузии');
    assert.equal(await field.inputValue(), '');
    assert.equal(await field.getAttribute('placeholder'), 'Сумма перевода');
    const presets = page.getByRole('group', { name: 'Быстрые суммы' }).getByRole('button');
    assert.deepEqual((await presets.allTextContents()).map(value => value.replace(/\s/g, '')),
      ['15000₽', '30000₽', '50000₽']);
    assert.equal(await page.locator('.pe-presets [aria-pressed="true"]').count(), 0);
    assert.ok(await button('Сравнить варианты').isDisabled());
    await field.click();
    assert.equal(await field.evaluate(input => getComputedStyle(input, '::placeholder').color), 'rgba(0, 0, 0, 0)');
    const amountLabelScale = () => field.evaluate(async input => {
      const label = input.labels[0];
      await Promise.all(label.getAnimations().map(animation => animation.finished));
      return new DOMMatrix(getComputedStyle(label).transform).a;
    });
    assert.ok(await amountLabelScale() < 0.9);
    await field.press('Tab');
    assert.equal(await amountLabelScale(), 1);
    await field.pressSequentially('30000');
    assert.equal(await field.inputValue(), '30\u00a0000');
    assert.equal(await page.getByRole('button', { name: /30\s000\s₽/ }).getAttribute('aria-pressed'), 'true');
    await field.fill('1234567,89');
    assert.equal(await field.inputValue(), '1\u00a0234\u00a0567,89');
    await field.evaluate(input => input.setSelectionRange(3, 3));
    await field.press('9');
    assert.equal(await field.inputValue(), '12\u00a0934\u00a0567,89');
    assert.equal(await field.evaluate(input => input.selectionStart), 4);
    await field.fill('30000');
    await field.evaluate(input => input.setSelectionRange(2, 2));
    await field.press('Delete');
    assert.equal(await field.inputValue(), '3\u00a0000');
    await field.fill('');
    const preset = page.getByRole('button', { name: /50\s000\s₽/ });
    await preset.click();
    assert.ok(await amountLabelScale() < 0.9);
    assert.match(await field.inputValue(), /^50\s000$/);
    assert.equal(await field.evaluate(input => getComputedStyle(input).fontWeight), '500');
    assert.equal(await page.locator('.pe-presets [aria-pressed="true"]').count(), 1);
    assert.ok(await button('Сравнить варианты').isDisabled());
    await entryBank('sender').click();
    assert.equal(await page.getByRole('dialog').getByRole('button', { pressed: true }).count(), 0);
    await choose('Альфа-Банк');
    assert.ok(await button('Сравнить варианты').isDisabled());
    await selectRecipient();
    for (const bank of ['sender', 'recipient']) {
      const { alignment, labelClearance, insets } = await entryBank(bank).evaluate(async control => {
        const label = control.querySelector('.pe-float-label');
        await Promise.all(label.getAnimations().map(animation => animation.finished));
        const choice = control.querySelector('.pe-bank-choice').getBoundingClientRect();
        const logo = control.querySelector('.paper-bank-mark').getBoundingClientRect();
        const arrow = control.querySelector('.pe-field-chevron').getBoundingClientRect();
        const center = rect => rect.top + rect.height / 2;
        const labelBounds = label.getBoundingClientRect();
        const controlBounds = control.getBoundingClientRect();
        const ruleTop = controlBounds.bottom - parseFloat(getComputedStyle(control, '::after').blockSize);
        return {
          alignment: [center(choice) - center(arrow), center(logo) - center(choice),
            choice.top - labelBounds.bottom, ruleTop - choice.bottom],
          labelClearance: labelBounds.top - control.closest('.paper-scroll-body').getBoundingClientRect().top,
          insets: [labelBounds.left - controlBounds.left, logo.left - controlBounds.left, controlBounds.right - arrow.right],
        };
      });
      assert.deepEqual(alignment, [0, 0, 16, 16], 'Банк и шеврон на общей оси, зазоры вокруг значения равны');
      assert.ok(labelClearance >= 0, 'Подпись выбранного банка целиком видна под шапкой');
      assert.deepEqual(insets, [0, 0, 0], 'Подпись, логотип и шеврон выровнены по краям поля');
    }
    const amountAlignment = await field.evaluate(input => {
      const box = input.parentElement;
      const value = input.getBoundingClientRect();
      const code = box.querySelector('.pe-currency-code').getBoundingClientRect();
      const arrow = box.querySelector('.pe-field-chevron').getBoundingClientRect();
      const label = input.labels[0].getBoundingClientRect();
      const style = getComputedStyle(input);
      const center = rect => rect.top + rect.height / 2;
      const halfLine = parseFloat(style.lineHeight) / 2;
      const boxBounds = box.getBoundingClientRect();
      const ruleTop = boxBounds.bottom - parseFloat(getComputedStyle(box, '::after').blockSize);
      return [center(value) - center(code), style.paddingBlockStart, center(value) - halfLine - label.bottom,
        ruleTop - center(value) - halfLine, label.left - boxBounds.left, value.left - boxBounds.left,
        boxBounds.right - arrow.right];
    });
    assert.deepEqual(amountAlignment, [0, '0px', 12, 12, 0, 0, 0], 'Сумма, подпись и шеврон выровнены по краям поля');
    assert.ok(await button('Сравнить варианты').isEnabled());
    await preset.click();
    assert.equal(await field.inputValue(), '');
    assert.equal(await preset.getAttribute('aria-pressed'), 'false');
    assert.equal(await amountLabelScale(), 1);
    assert.ok(await button('Сравнить варианты').isDisabled());
    await preset.press('Space');
    assert.ok(await button('Сравнить варианты').isEnabled());
    await button('Выбрать валюту, сейчас RUB').click();
    assert.ok(await button('Получить лари').isVisible());
    await button('Закрыть').click();
    await page.getByRole('switch', { name: /Перевод ночью/ }).check();
    await field.fill('');
    assert.ok(await button('Сравнить варианты').isDisabled());
    assert.equal(await page.getByRole('alert').count(), 0);
    await field.fill('100000');
    await button('Сравнить варианты').press('Enter');
    await checkTransferLoading('comparison');
    const resultsHeading = page.getByRole('heading', { name: 'Варианты перевода', exact: true });
    await resultsHeading.waitFor();
    assert.ok(await focused(resultsHeading));
    assert.equal(await resultsHeading.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.activeElement.matches('button:focus-visible') &&
      getComputedStyle(document.activeElement).outlineStyle === 'none'));
    const senderRow = page.locator('.paper-bank-row[data-field="sender"]');
    await senderRow.press('Enter');
    await page.getByRole('dialog').getByRole('heading').press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.dataset.field === 'sender');
    assert.ok(await focused(senderRow));
    assert.equal(await senderRow.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    const crown = rows.filter({ hasText: 'Золотая Корона' });
    await crown.waitFor();
    assert.equal(await rows.count(), 5);
    assert.match(await crown.locator('.pr-amount').innerText(), /3\s046,96/);
    await page.locator('[data-field="bank"]').click();
    await choose('Liberty Bank');
    await crown.waitFor();
    const methods = await rows.evaluateAll(items => items.map(item => item.dataset.method));
    assert.equal(methods.length, 5);
    for (const method of methods) {
      const row = page.locator('.pr-row[data-method="' + method + '"]');
      if (method === 'usdt') {
        await row.click();
        await page.getByRole('heading', { name: 'Выбор объявления' }).waitFor();
        assert.match(await page.locator('[data-block="offers.context"]').innerText(), /100\s000/);
        await back();
        continue;
      }
      const quoted = (await row.locator('.pr-amount').innerText()).replace(/К получению|GEL|\s/g, '');
      await row.click();
      const sender = page.locator('[data-stage="sender"]');
      const recipient = page.locator('[data-stage="bank"]');
      await checkPayoutArt(recipient, method);
      assert.match(await sender.innerText(), /Альфа-Банк/);
      assert.match(await sender.locator('[data-field="budget"]').innerText(), /100\s000/);
      assert.match(await recipient.innerText(), /Liberty Bank/);
      assert.equal((await recipient.locator('.pd-money').innerText()).replace(/GEL|\s/g, ''), quoted);
      assert.equal(await recipient.locator('.pd-metric').count(), 2);
      const duration = recipient.locator('.pd-receipt-time');
      assert.match(await duration.innerText(), /\d/);
      assert.equal(await duration.locator('svg[aria-hidden="true"] + span').evaluate(el => getComputedStyle(el).fontWeight), '500');
      if (method === 'iban') {
        const warning = recipient.getByText('Возможны задержки', { exact: true });
        assert.equal(await warning.evaluate(el => getComputedStyle(el).fontWeight), '400');
      }
      assert.doesNotMatch(await recipient.innerText(), /нет данных|неизвестн|не указан/iu);
      await back();
    }
    await crown.click();
    assert.match(await page.locator('.paper-bank-pair').innerText(), /Liberty Bank/);
    assert.match(await page.locator('.pd-money').innerText(), /3\s046,96/);
    await page.getByRole('button', { name: /^Расчёт суммы/ }).click();
    const calculation = page.getByRole('dialog', { name: 'Расчёт суммы' });
    assert.match(await calculation.innerText(), /Расчёт для суммы.*100\s000/);
    await page.keyboard.press('Escape');
    await calculation.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: /^Как получить деньги/ }).click();
    const receipt = page.getByRole('dialog', { name: 'Как получить деньги' });
    assert.match(await receipt.innerText(), /Liberty Bank/);
    assert.doesNotMatch(await receipt.innerText(), /TBC/);
    await page.keyboard.press('Escape');
    await receipt.waitFor({ state: 'hidden' });
    await button('Назад').click();
  });

  await check('Сброс на главной форме очищает банки, сумму и оба условия', async () => {
    await page.setViewportSize({ width: 320, height: 568 });
    try {
      await page.goto(base);
      const footer = page.locator('.pe-footer');
      const compare = footer.getByRole('button', { name: 'Сравнить варианты' });
      const reset = footer.getByRole('button', { name: 'Сбросить' });
      assert.ok(await reset.isDisabled());
      const placeholderPositions = () => page.locator('.pe-entry-underline .pe-float-label').evaluateAll(async labels => {
        await Promise.all(labels.flatMap(label => label.getAnimations().map(animation => animation.finished)));
        return labels.map(label => {
          const bounds = label.getBoundingClientRect();
          const control = label.closest('button, .pe-input-box').getBoundingClientRect();
          return [bounds.left - control.left, bounds.top - control.top];
        });
      });
      const initialPositions = await placeholderPositions();
      const chevronInsets = await page.locator('.pe-entry-underline .pe-field-chevron').evaluateAll(icons =>
        icons.map(icon => icon.closest('.pe-bank-field button, .pe-input-box').getBoundingClientRect().right
          - icon.getBoundingClientRect().right));
      assert.deepEqual(chevronInsets, [0, 0, 0]);
      assert.deepEqual(initialPositions.map(([inset]) => inset), chevronInsets, 'Отступ каждой подсказки зеркален отступу шеврона');
      const chips = await page.getByRole('group', { name: 'Быстрые суммы' }).getByRole('button').evaluateAll(buttons =>
        buttons.map(button => {
          const { left, right, top } = button.getBoundingClientRect();
          return { left, right, top, fits: button.scrollWidth <= button.clientWidth };
        }));
      assert.equal(chips.length, 3);
      assert.equal(chips[0].left, 16);
      assert.equal(Math.round(chips[2].right), 320 - 16);
      assert.ok(chips.every(chip => chip.top === chips[0].top && chip.fits));
      assert.deepEqual(chips.slice(1).map((chip, index) => Math.round(chip.left - chips[index].right)), [8, 8]);
      const night = page.getByRole('switch', { name: 'Перевод ночью или в выходной' });
      const subscription = page.getByRole('switch', { name: 'Есть подписка в банке отправителя' });
      await night.check();
      assert.ok(await reset.isEnabled());
      assert.ok(await compare.isDisabled());
      await entryBank('sender').click();
      await choose('Альфа-Банк');
      await selectRecipient();
      await page.getByRole('button', { name: /^15\s000/ }).click();
      await subscription.check();
      await compare.focus();
      await page.keyboard.press('Tab');
      assert.ok(await focused(reset));
      const layout = await reset.evaluate(node => {
        const bounds = node.getBoundingClientRect();
        const footer = node.closest('footer');
        const { backgroundColor, borderTopWidth } = getComputedStyle(node);
        return {
          backgroundColor, borderTopWidth,
          gap: bounds.top - node.previousElementSibling.getBoundingClientRect().bottom,
          inset: footer.getBoundingClientRect().bottom - bounds.bottom,
          scroll: footer.parentElement.querySelector('[data-screen-scroll]').scrollTop,
        };
      });
      assert.deepEqual([layout.backgroundColor, layout.borderTopWidth, layout.gap, layout.inset],
        ['rgba(0, 0, 0, 0)', '1px', 8, 16]);
      assert.ok(layout.scroll > 0);
      await page.keyboard.press('Space');
      assert.equal(await field.inputValue(), '');
      assert.equal(await entryBank('sender').innerText(), 'Банк отправителя');
      assert.equal(await entryBank('recipient').innerText(), 'Банк в Грузии');
      assert.deepEqual(await placeholderPositions(), initialPositions, 'Сброс возвращает подписи в положение плейсхолдеров');
      assert.ok(await focused(entryBank('sender')));
      assert.equal(await page.locator('[data-screen-scroll]').evaluate(node => node.scrollTop), 0);
      assert.equal(await page.locator('.pe-presets [aria-pressed="true"]').count(), 0);
      assert.equal(await night.isChecked(), false);
      assert.equal(await subscription.isChecked(), false);
      assert.ok(await reset.isDisabled());
      assert.ok(await compare.isDisabled());
    } finally {
      await page.setViewportSize({ width: 390, height: 844 });
    }
  });

  await check('USDT: объявления, обе формы получения, четыре окна, два офиса и проверенный набор', () => checkUsdtFlow(page, base));

  await check('Одна сумма на счёте и неизвестная сумма на руки относятся к разным маршрутам', async () => {
    await page.goto(new URL('?scenario=route-data', base).href);
    await entryBank('sender').click();
    await choose('Альфа-Банк');
    await selectRecipient();
    await field.fill('150000');
    await start();
    const account = rows.filter({ hasText: 'Зачисление на счёт' });
    const cash = rows.filter({ hasText: 'Зачисление и снятие наличных' });
    await account.waitFor();
    assert.equal(await rows.count(), 2);
    const cashRouteId = await cash.getAttribute('data-method');
    assert.notEqual(await account.getAttribute('data-method'), cashRouteId);
    assert.match(await account.locator('.pr-amount').innerText(), /4\s410,00/);
    assert.equal(await cash.getByText('Сумма пока неизвестна').count(), 1);
    assert.equal(await cash.locator('.pr-loss').count(), 0);
    await cash.click();
    assert.match(await page.locator('.pd-amount').innerText(), /На руки после снятия/);
    assert.match(await page.locator('.pd-notice').innerText(), /Комиссия за снятие неизвестна/);
    await page.getByRole('button', { name: /^Расчёт суммы/ }).click();
    const calculation = page.getByRole('dialog', { name: 'Расчёт суммы' });
    assert.match(await calculation.innerText(), /На счёт\s+4\s410,00 GEL/);
    assert.match(await calculation.innerText(), /Комиссия за снятие\s+Неизвестна/);
    await page.keyboard.press('Escape');
    await calculation.waitFor({ state: 'hidden' });
    await back();
    await edit();
    await editorAmount.fill('100000');
    await apply();
    await account.waitFor();
    assert.match(await account.locator('.pr-amount').innerText(), /2\s910,00/);
    assert.equal(await cash.getAttribute('data-method'), cashRouteId);
    assert.equal(await cash.getByText('Сумма пока неизвестна').count(), 1);
  });

  await check('Ветка снятия показывает учебную комиссию или пробел по прямой ссылке', async () => {
    for (const data of ['complete', 'verified']) {
      await page.goto(new URL('?scenario=route-data&view=withdrawal&data=' + data, base).href);
      await entryBank('sender').click();
      await choose('Альфа-Банк');
      await selectRecipient();
      await field.fill('150000');
      await start();
      const cash = rows.filter({ hasText: 'Зачисление и снятие наличных' });
      await cash.waitFor();
      if (data === 'verified') {
        assert.equal(await rows.getByText('Сумма пока неизвестна').count(), 2);
        assert.doesNotMatch(await page.locator('.pr-screen').innerText(), /4\s410|4\s405|4\s636/);
      } else {
        assert.match(await cash.locator('.pr-amount').innerText(), /4\s405,00/);
      }
      await cash.click();
      await page.getByRole('button', { name: /^Расчёт суммы/ }).click();
      const calculation = await page.getByRole('dialog', { name: 'Расчёт суммы' }).innerText();
      if (data === 'verified') {
        assert.match(calculation, /Проверенные сведения.*30\.11\.2026/);
        assert.match(calculation, /Расчёт оператора на 30\.11\.2026\s+4\s636,00 GEL/);
        assert.match(calculation, /На счёт\s+Неизвестна/);
        assert.doesNotMatch(calculation, /4\s410|4\s405|5,00 GEL/);
      } else {
        assert.match(calculation, /Комиссия за снятие\s+5,00 GEL/);
        assert.doesNotMatch(calculation, /учебн|Набор данных/iu);
      }
    }
  });

  await check('В телефонном превью зелёный фон виден до загрузки приложения', async () => {
    const preview = await browser.newPage();
    const green = 'rgb(120, 207, 108)';
    let releaseApp;
    const loadApp = new Promise(resolve => { releaseApp = resolve; });
    const appRequests = [];
    try {
      await preview.route(url => url.pathname === '/', async route => {
        if (route.request().isNavigationRequest()) {
          appRequests.push(Object.fromEntries(new URL(route.request().url()).searchParams));
          await loadApp;
        }
        await route.continue();
      });
      await preview.goto(new URL('phone/?device=galaxy-s8&data=verified', base).href, { waitUntil: 'domcontentloaded' });
      const screen = preview.locator('.device-screen');
      const phone = preview.frameLocator('#page');
      assert.equal(await preview.getByRole('combobox', { name: 'Устройство' }).inputValue(), 'galaxy-s8');
      assert.equal(await screen.evaluate(node => getComputedStyle(node).backgroundColor), green);
      assert.equal(await phone.locator('[data-transfer-loading]').count(), 0);
      releaseApp();
      const splash = phone.locator('[data-transfer-loading="launch"]');
      await splash.waitFor();
      await preview.frame({ url: url => url.pathname === '/' }).waitForLoadState();
      assert.equal(await splash.evaluate(node => getComputedStyle(node).backgroundColor), green);
      await splash.waitFor({ state: 'detached' });
      await phone.getByRole('heading', { name: 'Параметры перевода', exact: true }).waitFor();
      assert.equal(await screen.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(255, 255, 255)');
      assert.deepEqual(appRequests, [{ scenario: 'route-data', view: 'methods', data: 'complete' }]);
    } finally {
      releaseApp();
      await preview.close();
    }
  });

  await check('Тёмное мобильное превью с полным набором сохраняет форму при смене устройства', async () => {
    await page.goto(new URL('phone/?device=iphone-14&scenario=route-data&view=fail-first&data=partial', base).href);
    const iframe = page.locator('iframe[title="React-прототип"]');
    const phone = page.frameLocator('iframe[title="React-прототип"]');
    await page.waitForFunction(() => {
      const frame = document.querySelector('#page');
      const logo = frame?.contentDocument?.querySelector('.app-launch-logo');
      if (!logo) return false;
      const { paddingTop, paddingBottom } = getComputedStyle(frame.parentElement);
      const { top, height } = logo.getBoundingClientRect();
      const displayCenter = (frame.contentWindow.innerHeight + parseFloat(paddingBottom) - parseFloat(paddingTop)) / 2;
      return Math.abs(top + height / 2 - displayCenter) < 0.02;
    });
    await phone.locator('[data-transfer-loading="launch"]').waitFor({ state: 'detached' });
    const phoneButton = name => phone.getByRole('button', { name, exact: true });
    const device = page.getByRole('combobox', { name: 'Устройство' });
    const rows = phone.locator('.pr-row');
    assert.equal(await page.getByRole('combobox').count(), 1);
    assert.equal(await device.inputValue(), 'iphone-14');
    assert.deepEqual(await device.locator('option').evaluateAll(options => options.map(option => option.value)),
      ['iphone-14', 'galaxy-s8', 'google-pixel-6-pro']);
    assert.equal(await page.locator('.preview').evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(21, 27, 34)');
    const frameSrc = await iframe.getAttribute('src');
    const frameUrl = new URL(frameSrc, base);
    assert.equal(frameUrl.pathname, '/');
    assert.deepEqual(Object.fromEntries(frameUrl.searchParams), { scenario: 'route-data', view: 'methods', data: 'complete' });
    const loadedAt = await iframe.evaluate(frame => frame.contentWindow.performance.timeOrigin);
    assert.equal(await phone.getByRole('combobox', { name: 'Набор данных' }).count(), 0);
    const fields = phone.locator('.pe-bank-field[data-layout="entry"] button, .pe-budget[data-layout="entry"] .pe-input-box');
    async function checkRestingLines() {
      const lines = await fields.evaluateAll(nodes => nodes.map(node => {
        const line = getComputedStyle(node, '::after');
        return {
          color: line.backgroundColor, height: parseFloat(line.blockSize), opacity: Number(line.opacity),
          bottom: node.getBoundingClientRect().bottom / node.ownerDocument.defaultView.innerHeight,
        };
      }));
      assert.equal(lines.length, 3);
      for (const { color, height, opacity } of lines) {
        assert.equal(color, 'rgb(143, 149, 143)');
        assert.ok(Math.abs(height * opacity - 1) < 0.02);
      }
      const frame = await iframe.boundingBox();
      const image = (await page.screenshot({ scale: 'css' })).toString('base64');
      const profiles = await page.evaluate(async ({ image, frame, lines }) => {
        const screenshot = new Image();
        screenshot.src = 'data:image/png;base64,' + image;
        await screenshot.decode();
        const canvas = document.createElement('canvas');
        canvas.width = screenshot.width;
        canvas.height = screenshot.height;
        const pixels = canvas.getContext('2d');
        pixels.drawImage(screenshot, 0, 0);
        return lines.map(({ bottom }) => {
          const x = Math.round(frame.x + frame.width * 0.4);
          const y = Math.round(frame.y + frame.height * bottom);
          const sample = pixels.getImageData(x, y - 4, 1, 8).data;
          return Array.from(sample.filter((_, index) => index % 4 === 0)).filter(red => red < 253);
        });
      }, { image, frame, lines });
      for (const profile of profiles) {
        assert.deepEqual(profile, [143], 'Профиль нижней линии в CSS-пикселях');
      }
    }
    await fields.first().waitFor();
    await checkRestingLines();
    // A late text reflow used to leave all preview rules at their initial coordinates until a tap.
    async function resizeFormText(value) {
      await fields.first().evaluate(async (field, size) => {
        const doc = field.ownerDocument;
        doc.documentElement.style.fontSize = size;
        await doc.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, value);
    }
    await resizeFormText('19px');
    await checkRestingLines();
    await resizeFormText('');
    await checkRestingLines();
    await phone.getByRole('button', { name: /^Банк отправителя(?: |$)/ }).click();
    await phone.getByRole('button', { name: 'Альфа-Банк', exact: true }).click();

    await phone.getByRole('button', { name: /^Банк в Грузии(?: |$)/ }).click();
    await phone.getByRole('button', { name: 'TBC Bank', exact: true }).click();
    await phone.getByRole('dialog').waitFor({ state: 'hidden' });
    const amountField = phone.getByRole('textbox', { name: 'Сумма перевода' });
    await amountField.fill('150000');
    await amountField.press('Tab');
    await checkRestingLines();
    const night = phone.getByRole('switch', { name: /Перевод ночью/ });
    await night.check();
    for (const [id, title, width] of [
      ['galaxy-s8', 'Galaxy S8', 360], ['google-pixel-6-pro', 'Pixel 6 Pro', 412], ['iphone-14', 'iPhone 14', 390],
    ]) {
      await device.selectOption(id);
      await page.waitForFunction(expected => document.querySelector('#page').contentWindow.innerWidth === expected, width);
      assert.ok((await page.title()).endsWith(title));
      assert.equal(new URL(page.url()).searchParams.get('device'), id);
      assert.equal(await iframe.getAttribute('src'), frameSrc);
      assert.equal(await iframe.evaluate(frame => frame.contentWindow.performance.timeOrigin), loadedAt);
      assert.match(await phone.getByRole('button', { name: /^Банк отправителя/ }).innerText(), /Альфа-Банк/);
      assert.match(await phone.getByRole('button', { name: /^Банк в Грузии/ }).innerText(), /TBC Bank/);
      assert.match(await amountField.inputValue(), /^150\s000$/);
      assert.ok(await night.isChecked());
    }
    await night.uncheck();
    await phoneButton('Сравнить варианты').click();
    const crown = rows.filter({ hasText: 'Золотая Корона' });
    await phone.getByText('Сравните суммы и сроки', { exact: true }).waitFor();
    const query = new URL(page.url()).searchParams;
    assert.equal(query.has('data'), false);
    assert.equal(query.has('scenario'), false);
    assert.equal(query.has('view'), false);
    for (const [role, expected] of [['sender', /Альфа-Банк/], ['bank', /TBC/], ['budget', /150\s000/]]) {
      assert.match(await phone.locator('[data-field="' + role + '"]').innerText(), expected);
    }
    assert.deepEqual(await rows.evaluateAll(items => items.map(item => item.dataset.method).sort()),
      ['agent', 'iban', 'interbank', 'korona', 'usdt']);
    assert.equal(await rows.getByText('Сумма пока неизвестна').count(), 0);
    assert.doesNotMatch(await phone.locator('.pr-screen').innerText(), /учебн/iu);
    await rows.filter({ hasText: 'Золотая Корона' }).click();
    await phone.getByText('Зачисление на счёт TBC', { exact: true }).waitFor();
    assert.doesNotMatch(await phone.locator('.pd-screen').innerText(), /учебн/iu);
    const cashForm = phone.getByRole('radio', { name: 'Наличными' });
    const accountForm = phone.getByRole('radio', { name: 'На счёт' });
    await checkReceiptSpacing(phone);
    await checkKoronaGuides(phone, 'account');
    assert.equal(await phone.getByRole('button', { name: /^Пункт выдачи/ }).count(), 0);
    await cashForm.check();
    await checkPayoutArt(phone.locator('.pd-amount'), 'korona');
    await checkReceiptSpacing(phone);
    await checkKoronaGuides(phone, 'cash');
    await checkPickupDirectory(phone, iframe);
    assert.match(await phone.locator('.pd-money').innerText(), /4\s500/);
    await phone.getByText('Срок зависит от пункта выдачи', { exact: true }).waitFor();
    for (const [title, expected] of [
      ['Расчёт суммы', /К выдаче наличными\s+4\s500 GEL/],
      ['Как получить деньги', /Выберите пункт в Тбилиси/],
      ['Что подготовить', /Удостоверение личности/],
    ]) {
      await phone.getByRole('button', { name: new RegExp('^' + title) }).click();
      const dialog = phone.getByRole('dialog', { name: title });
      assert.match(await dialog.innerText(), expected);
      assert.doesNotMatch(await dialog.innerText(), /TBC|зачислен|сняти/iu);
      await dialog.getByRole('button', { name: 'Закрыть' }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await cashForm.isChecked());
    }
    await phoneButton('Назад').click();
    assert.match(await crown.locator('.pr-amount').innerText(), /4\s500/);
    await crown.click();
    await cashForm.press('ArrowLeft');
    assert.ok(await accountForm.isChecked());
    assert.match(await phone.locator('.pd-money').innerText(), /4\s570,44/);
  });

  await check('Проверенные сведения о «Золотой Короне» доступны по прямой ссылке', async () => {
    await page.goto(new URL('?scenario=route-data&view=methods&data=verified', base).href);
    await entryBank('sender').click();
    await choose('Альфа-Банк');
    await selectRecipient();
    await field.fill('150000');
    await start();
    const crown = rows.filter({ hasText: 'Золотая Корона' });
    await crown.getByText('Сумма пока неизвестна').waitFor();
    await crown.click();
    await page.getByRole('radio', { name: 'На счёт' }).check();
    await checkKoronaGuides(page, 'account', true);
    await page.getByRole('radio', { name: 'Наличными' }).check();
    await checkKoronaGuides(page, 'cash', true);
    await checkPickupDirectory(page);
    assert.equal(await page.locator('.pd-money').count(), 0);
    await page.getByRole('button', { name: /^Расчёт суммы/ }).click();
    const calculation = page.getByRole('dialog', { name: 'Расчёт суммы' });
    const verifiedCash = await calculation.innerText();
    await checkDialogContext(calculation, 'Золотая Корона');
    assert.match(verifiedCash, /К оплате у оператора\s+149\s995\sRUB/);
    assert.match(verifiedCash, /Расчёт оператора на 30\.11\.2026\s+4\s636 GEL/);
    assert.match(verifiedCash, /Комиссия оператора за отправку\s+0\sRUB/);
    assert.match(verifiedCash, /Получение у оператора\s+Бесплатно/);
    assert.match(verifiedCash, /К выдаче наличными\s+Сумма пока неизвестна/);
    await calculation.getByRole('button', { name: 'Закрыть' }).click();
    await calculation.waitFor({ state: 'hidden' });
  });

  await check('Отдельный выбор банков, поиск, выбор одним нажатием и отмена на экране 01', async () => {
    await page.goto(diagnostic);
    assert.ok(await button('Сравнить варианты').isDisabled());
    await entryBank('sender').click();
    assert.equal(await page.getByRole('dialog').locator('.pe-bank').count(), 10);
    const search = page.getByRole('searchbox', { name: 'Поиск по названию' });
    await search.fill('несуществующий');
    await page.getByText('Банк не найден').waitFor();
    await search.fill('альфа');
    assert.equal(await page.locator('.pe-bank').count(), 1);
    assert.equal(await button('Выбрать').count(), 0);
    await button('Закрыть').click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.equal(await entryBank('sender').innerText(), 'Банк отправителя');
    assert.ok(await focused(entryBank('sender')));
    await entryBank('sender').click();
    await choose('Альфа-Банк');
    await entryBank('sender').click();
    const choices = page.getByRole('dialog');
    assert.equal(await choices.getByRole('button', { pressed: true }).innerText(), 'Альфа-Банк');
    await choose('Альфа-Банк');
    assert.ok(await button('Сравнить варианты').isDisabled());
    await selectRecipient();
    await entryBank('bank').click();
    const current = choices.getByRole('button', { pressed: true });
    assert.equal(await current.innerText(), 'TBC Bank');
    const marker = current.locator('.pe-choice-indicator');
    assert.ok(await marker.isVisible());
    assert.deepEqual(await marker.evaluate(node => {
      const ring = getComputedStyle(node);
      const dot = getComputedStyle(node, '::after');
      return [ring.width, ring.height, ring.placeItems, dot.width, dot.height, dot.backgroundColor === ring.color];
    }), ['20px', '20px', 'center', '12px', '12px', true]);
    await search.fill('Credo');
    assert.equal(await current.count(), 0);
    await search.fill('');
    assert.equal(await current.innerText(), 'TBC Bank');
    await choose('Credo Bank');
    await entryBank('bank').click();
    assert.equal(await current.innerText(), 'Credo Bank');
    await choose('TBC Bank');
    assert.ok(await button('Сравнить варианты').isEnabled());
    assert.ok(await focused(entryBank('bank')));
  });
  await check('Ввод, ошибка, быстрые суммы, GEL и сохранение бюджета при возврате к RUB', async () => {
    await checkBudgetFocus();
    await field.fill('');
    await start();
    assert.equal(await field.getAttribute('aria-invalid'), 'true');
    assert.ok(await focused(field));
    assert.equal(await page.locator('.pe-input-box').evaluate(node => getComputedStyle(node, '::after').backgroundColor), 'rgb(146, 47, 51)');
    await page.getByRole('button', { name: /50\s000\s₽/ }).click();
    assert.match(await field.inputValue(), /50\s000/);
    await page.getByRole('button', { name: /Выбрать валюту, сейчас RUB/ }).click();
    await choose(/Получить лари/);
    assert.ok(await page.getByRole('heading', { name: 'Расчёт в лари пока недоступен' }).isVisible());
    assert.equal(await button('Сравнить варианты').count(), 0);
    await button('Выбрать валюту').click();
    await choose(/Отправить рубли/);
    assert.match(await field.inputValue(), /50\s000/);
  });

  await check('Пять способов, порядок, согласованный итог, четыре состояния футера и возврат фокуса', async () => {
    await field.fill('150000');
    await start();
    await rows.first().waitFor();
    assert.equal(await rows.count(), 5);
    const description = page.locator('.paper-header p');
    await page.setViewportSize({ width: 320, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await description.evaluate(el => {
      const text = document.createRange();
      text.selectNodeContents(el);
      const lines = text.getClientRects();
      const box = el.getBoundingClientRect();
      return lines.length === 1 && lines[0].left >= box.left && lines[0].right <= box.right + 1;
    }), 'Описание выдачи целиком помещается в одну строку при ширине 320 px');
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [sort, firstMethod] of [['Выгоднее', 'usdt'], ['Быстрее', 'korona'], ['Надёжнее', 'usdt'], ['Быстрее', 'korona']]) {
      await page.locator('.pr-sort-segments label').filter({ hasText: sort }).click();
      assert.ok(await page.getByRole('radio', { name: sort, exact: true }).isChecked());
      assert.equal(await rows.first().getAttribute('data-method'), firstMethod);
      assert.equal(await description.innerText(), 'Сравните суммы и сроки');
    }
    for (const [name, provider] of [['Золотая Корона',null],['Платёжный агент','агенту'],['USDT','обменнику'],['По номеру карты',null],['Рублёвый межбанк',null]]) {
      const row = rows.filter({ hasText: name });
      const amount = await row.locator('.pr-amount').innerText();
      await row.click();
      if (name === 'Золотая Корона') await checkTransferLoading('detail');
      const displayed = await page.locator('.pd-money').innerText();
      assert.ok(displayed.replace(/\s/g, '').includes(amount.replace(/К получению|GEL|\s/g, '')));
      assert.equal(await button('Перейти к обмену').count(), Number(!!provider));
      if (provider) {
        assert.equal((await page.locator('.pd-provider').innerText()).trim(), 'Перейти к обмену');
        assert.match(await button('Перейти к обмену').getAttribute('aria-description'), new RegExp(provider));
        await button('Перейти к обмену').click();
        await page.getByText('Адрес исполнителя пока уточняется.').waitFor();
        await page.keyboard.press('Escape');
      }
      for (const title of ['Расчёт суммы','Как получить деньги','Что подготовить']) {
        const action = page.getByRole('button', { name: title });
        await action.click();
        await page.getByRole('dialog', { name: title, exact: true }).waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        assert.ok(await focused(action));
      }
      await edit();
      if (name === 'Золотая Корона') {
        const quickAmounts = amountDialog.getByRole('group', { name: 'Быстрые суммы' });
        const chips = quickAmounts.getByRole('button');
        assert.deepEqual((await chips.allTextContents()).map(value => value.replace(/\s/g, '')),
          ['15000₽', '30000₽', '50000₽']);
        const positions = await chips.evaluateAll(buttons => buttons.map(chip => chip.offsetTop));
        assert.deepEqual(positions, Array(3).fill(positions[0]), 'Три чипа помещаются в ряд при 390 px');
        const preset = quickAmounts.getByRole('button', { name: /^30\s000/ });
        await preset.click();
        assert.equal(await editorAmount.inputValue(), '30\u00a0000');
        assert.equal(await preset.getAttribute('aria-pressed'), 'true');
        await preset.click();
        assert.equal(await editorAmount.inputValue(), '');
      }
      await editorAmount.fill('76543');
      await closeAmount();
      await page.locator('.pd-screen').waitFor();
      await page.waitForFunction(() => document.activeElement?.dataset.field === 'budget');
      assert.equal(await page.locator('.pd-money').innerText(), displayed);
      await back();
      assert.ok(await focused(row));
      assert.ok(await page.getByRole('radio', { name: 'Быстрее' }).isChecked());
    }
  });

  await check('Редактор, отмена, транзитный банк, отсутствие расчёта и пустой список', async () => {
    await edit();
    assert.ok(await focused(editorAmount));
    await editorAmount.fill('75000');
    await amountDialog.getByRole('button', { name: /Выбрать валюту/ }).click();
    await page.getByRole('button', { name: /Получить лари/ }).click();
    await amountDialog.getByText(/Расчёт по сумме получения пока недоступен/).waitFor();
    await amountDialog.getByRole('button', { name: 'Выбрать валюту', exact: true }).click();
    const currencies = page.getByRole('dialog', { name: 'Выберите валюту' });
    await currencies.waitFor();
    assert.equal(await currencies.getByRole('button', { pressed: true }).count(), 1);
    assert.ok(await currencies.getByRole('button', { name: /Получить лари/, pressed: true }).locator('.pe-choice-indicator').isVisible());
    assert.match(await page.getByRole('button', { name: /Получить лари/ }).innerText(), /Выбрано · Расчёт пока недоступен/);
    await page.keyboard.press('Escape');
    await amountDialog.getByRole('button', { name: /Выбрать валюту, сейчас GEL/ }).waitFor();
    assert.ok(await focused(amountDialog.getByRole('button', { name: /Выбрать валюту, сейчас GEL/ })));
    await amountDialog.getByRole('button', { name: 'Выбрать валюту', exact: true }).click();
    await page.getByRole('button', { name: /Отправить рубли/ }).click();
    assert.equal((await editorAmount.inputValue()).replace(/\s/g, ''), '75000');
    await closeAmount();
    await editBank('sender').click();
    await page.getByRole('heading', { name: 'Выбор российского банка' }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'Альфа-Банк', exact: true, pressed: true }).isVisible());
    await page.keyboard.press('Escape');
    await editBank('bank').click();
    await button('Закрыть').click();
    await page.waitForFunction(() => document.activeElement?.dataset.field === 'bank');
    assert.equal(await rows.count(), 5);
    await editBank('bank').click();
    assert.ok(await page.getByRole('button', { name: 'TBC Bank', exact: true, pressed: true }).isVisible());
    await choose('Credo Bank');
    await rows.first().waitFor();
    assert.equal(await rows.count(), 1);
    await rows.first().click();
    assert.equal(await page.locator('.pd-metrics').count(), 0);
    await page.getByRole('button', { name: 'Что подготовить' }).click();
    assert.match(await page.getByRole('dialog').innerText(), /Транзит \[промежуточный банк\]/);
    await page.keyboard.press('Escape');
    await back();
    await editBank('bank').click();
    await choose('Liberty Bank');
    await page.getByRole('heading', { name: 'Нет подходящих способов' }).waitFor();
    await button('Изменить параметры').click();
    await page.getByRole('switch', { name: /Есть подписка/ }).check();
    await apply();
    await page.getByRole('heading', { name: 'Для этих условий пока нет расчёта' }).waitFor();
  });

  await check('Ошибка первоначального и повторного расчёта, сохранение попытки и результата', async () => {
    await page.goto(base + '/?fail=first');
    await selectRecipient();
    await field.fill('75000');
    await start();
    await button('Изменить параметры').click();
    assert.equal(await field.inputValue(), '75\u00a0000');
    await start();
    await rows.first().waitFor();
    await page.goto(base + '/?fail=edit');
    await selectRecipient();
    await start();
    await edit(); await editorAmount.fill('50000'); await apply();
    await button('Изменить параметры').click();
    assert.equal(await field.inputValue(), '50\u00a0000');
    await page.locator('.pe-editor').getByRole('button', { name: 'Закрыть' }).click();
    assert.equal(await rows.count(), 5);
    await edit(); await editorAmount.fill('50000'); await apply();
    await rows.first().waitFor();
    assert.equal(await rows.count(), 2);
    assert.match(await rows.first().innerText(), /1\s430,75/);
    await page.goto(base + '/?fail=first');
    await selectRecipient();
    await start(); await button('Повторить').click(); await rows.first().waitFor();
    assert.equal(await rows.count(), 5);
  });

  await check('Три экрана, редактор и модальное окно на ширинах 320, 390, 430 и 1024 при тексте 200%', async () => {
    for (const width of [320,390,430,1024]) {
      await page.setViewportSize({ width, height: 790 });
      await page.goto(diagnostic); await field.waitFor();
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert.equal(await field.evaluate(el => getComputedStyle(el).fontSize), '48px');
      await noOverflow(); await selectRecipient(); await start(); await rows.first().waitFor(); await noOverflow();
      await rows.last().click(); await page.locator('.pd-screen').waitFor(); await noOverflow();
      await page.getByRole('button', { name: 'Расчёт суммы' }).click(); await noOverflow(); await page.keyboard.press('Escape');
      await edit(); await noOverflow();
    }
  });
  await check('Желаемая сумма в лари, бюджет в рублях и покупка USDT', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base);
    await entryBank('sender').click();
    await choose('Альфа-Банк');
    await selectRecipient();
    await field.fill('150000');
    await button('Выбрать валюту, сейчас RUB').click();
    await choose('Получить лари');
    const target = page.getByRole('textbox', { name: 'Сумма к получению' });
    assert.equal(await target.inputValue(), '');
    await target.fill('3000');
    await button('Выбрать валюту, сейчас GEL').click();
    await choose('Отправить рубли');
    assert.equal(await field.inputValue(), '150\u00a0000');
    await button('Выбрать валюту, сейчас RUB').click();
    await choose('Получить лари');
    assert.equal(await target.inputValue(), '3\u00a0000');
    await start();
    await rows.first().waitFor();
    assert.equal(await rows.count(), 5);
    const budgets = await rows.locator('.pr-amount').allTextContents();
    const minorUnits = budgets.map(text => parseBudget(text.match(/[\d\s\u00a0]+,\d{2}/u)?.[0]));
    assert.ok(minorUnits.every(Number.isSafeInteger));
    assert.deepEqual(minorUnits, [...minorUnits].sort((a, b) => a - b));
    await page.locator('.pr-row[data-method="usdt"]').click();
    await page.getByRole('heading', { name: 'Выбор объявления' }).waitFor();
    assert.equal(await page.locator('.usdt-list-row').count(), 1);
    await page.locator('.usdt-list-row').click();
    await page.getByText(/Нужно отправить ≈/).waitFor();
    await page.locator('button[data-field="budget"]').click();
    const draft = page.getByRole('dialog', { name: 'Изменить сумму' });
    assert.match(await draft.getByRole('textbox', { name: 'Сумма к получению' }).inputValue(), /^3\s000$/);
    await draft.getByRole('textbox', { name: 'Сумма к получению' }).fill('4200');
    await draft.getByRole('button', { name: 'Применить' }).click();
    await draft.waitFor({ state: 'hidden' });
    await page.getByText(/Нужно отправить ≈/).waitFor();
    assert.match(await page.locator('button[data-field="budget"]').innerText(), /4\s200/);
  });

  await check('Отдельные маршруты мобильного просмотра полигонов', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const views = {
      playground: 'playgrounds/',
      flow: 'playgrounds/results/',
      banks: 'playgrounds/banks/',
      currency: 'playgrounds/results/',
      conditions: 'playgrounds/results/',
      budget: 'playgrounds/results/',
      results: 'playgrounds/results-variants/',
      detail: 'playgrounds/detail-variants/',
    };
    const phone = page.frameLocator('#page');
    const device = page.getByRole('combobox', { name: 'Устройство' });
    for (const [view, path] of Object.entries(views)) {
      const url = new URL('/phone/lab.html', base);
      url.searchParams.set('view', view);
      url.searchParams.set('device', 'galaxy-s8');
      await page.goto(url.href);
      await phone.locator('main').first().waitFor();
      assert.equal(await phone.locator('body').evaluate(body => body.ownerDocument.location.pathname), '/' + path);
      assert.equal(await device.inputValue(), 'galaxy-s8');
      assert.equal(await page.getByRole('combobox', { name: 'Набор данных' }).count(), 0);
    }
    const frameUrl = await page.locator('#page').getAttribute('src');
    await device.selectOption('google-pixel-6-pro');
    assert.equal(new URL(page.url()).searchParams.get('view'), 'detail');
    assert.equal(new URL(page.url()).searchParams.get('device'), 'google-pixel-6-pro');
    assert.equal(await page.locator('#page').getAttribute('src'), frameUrl);
  });

  assert.deepEqual(errors, []);
  await writeFile('prototype/evidence/paper-flow.json', JSON.stringify({ browser: await browser.version(), checks }, null, 2) + '\n');
} finally {
  await browser.close();
}
