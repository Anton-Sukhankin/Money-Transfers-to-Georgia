import assert from 'node:assert/strict';
import { checkLocationMap } from './check-location-map.mjs';

const examples = [
  ['Bybit', 'Atlas Desk', '4 242,42', '82,50'],
  ['Кошелёк.ру', 'Mira Trade', '4 216,86', '83,00'],
  ['Bybit', 'Vela P2P', '4 166,66', '84,00'],
  ['MEXC', 'Terra Desk', '4 154,30', '84,25'],
  ['HTX', 'Delta Trade', '4 142,01', '84,50'],
  ['KuCoin', 'Vega Desk', '4 117,64', '85,00'],
  ['BingX', 'Nord Trade', '4 105,57', '85,25'],
  ['BIT.TEAM', 'Luna Desk', '4 081,63', '85,75'],
];

const normalize = text => text.replace(/\s+/gu, ' ').trim();

export async function checkPayoutArt(card, method) {
  const icon = card.locator('img.pd-method-mark');
  const geometry = await icon.evaluate(async image => {
    await image.decode();
    const slot = image.getBoundingClientRect();
    const block = image.closest('.pd-quote').getBoundingClientRect();
    return [slot.width, slot.height, block.right - slot.right, slot.top - block.top]
      .map(value => Math.round(value * 100) / 100);
  });
  assert.deepEqual(geometry, [40, 40, 20, 20]);
  assert.equal(await icon.getAttribute('alt'), '');
  assert.match(await icon.getAttribute('srcset'), new RegExp('/' + method + '@3x(?:-[\\w-]{8})?\\.png 3x$'));
}

async function checkStageGap(stage) {
  const gap = await stage.evaluate(el =>
    el.children[1].getBoundingClientRect().top - el.children[0].getBoundingClientRect().bottom);
  assert.equal(gap, 4, 'Между строкой этапа и суммой 4 px');
}

export async function checkReceiptSpacing(phone) {
  const gaps = await phone.locator('.pd-receipt-forms').evaluate(control => {
    const { top, bottom } = control.getBoundingClientRect();
    return [
      top - control.previousElementSibling.getBoundingClientRect().bottom,
      control.nextElementSibling.getBoundingClientRect().top - bottom,
    ];
  });
  assert.deepEqual(gaps, [16, 16], 'От переключателя до соседних блоков по 16 px');
}

export async function checkPickupMark(trigger) {
  const icon = trigger.locator('.paper-bank-mark svg');
  assert.equal(await icon.getAttribute('viewBox'), '0 0 24 24');
  assert.equal(await icon.locator('path').getAttribute('fill'), '#CAE1B5');
  assert.equal(await icon.locator('circle').getAttribute('r'), '4.363');
}

export async function checkDialogContext(dialog, name, { compact = false } = {}) {
  const header = dialog.locator('.pd-dialog-head');
  const caption = header.getByText(name, { exact: true });
  await caption.waitFor();
  assert.equal(await caption.count(), 1);
  const [indent, gap, size] = await header.evaluate(el => {
    const title = el.querySelector('h2').getBoundingClientRect();
    const description = el.querySelector('p');
    const caption = description.getBoundingClientRect();
    return [caption.left - title.left, caption.top - title.bottom, getComputedStyle(description).fontSize];
  });
  assert.ok(Math.abs(indent) < 1, 'Название и описание выровнены слева');
  assert.equal(gap, compact ? 3 : 5, 'Отступ от заголовка до описания');
  assert.equal(size, compact ? '13px' : '15px', 'Размер описания');
}

async function closeDialog(dialog, trigger) {
  await dialog.getByRole('button', { name: 'Закрыть' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await trigger.evaluate(el => el === document.activeElement), 'Закрытие возвращает фокус к действию');
}

async function checkOffices(page, phone) {
  const trigger = phone.getByRole('button', { name: /Офис обменника.*Выбрать/iu });
  await checkPickupMark(trigger);
  await trigger.click();
  const dialog = phone.getByRole('dialog', { name: 'Офисы Gaus в Тбилиси' });
  const search = dialog.getByRole('searchbox');
  const offices = dialog.locator('.pe-banks').getByRole('button');
  assert.equal(await offices.count(), 2);
  await search.fill('нет такого офиса');
  assert.equal(await offices.count(), 0);
  for (const [house, coordinates] of [['33E', '41.7108721,44.7623019'], ['86/1', '41.7087781,44.7977256']]) {
    await search.fill(house);
    assert.equal(await offices.count(), 1);
    await checkLocationMap(page, phone, dialog, offices, coordinates, { escape: house === '86/1' });
  }
  await closeDialog(dialog, trigger);
}

export async function checkUsdtFlow(page, base) {
  async function openOffers(path, surface) {
    await page.goto(new URL(path, base).href);
    await surface.getByRole('button', { name: /^Банк отправителя(?: |$)/ }).click();
    await surface.getByRole('button', { name: 'Альфа-Банк', exact: true }).click();
    await surface.getByRole('button', { name: /^Банк в Грузии(?: |$)/ }).click();
    await surface.getByRole('button', { name: 'TBC Bank', exact: true }).click();
    await surface.getByRole('dialog').waitFor({ state: 'hidden' });
    await surface.getByRole('textbox', { name: 'Сумма перевода' }).fill('350000');
    await surface.getByRole('button', { name: 'Сравнить варианты', exact: true }).click();
    await surface.locator('.pr-row[data-method="usdt"]').click();
    await surface.getByRole('heading', { name: 'Выбор объявления' }).waitFor();
  }

  const phone = page.frameLocator('iframe[title="React-прототип"]');
  await openOffers('phone/?device=iphone-14', phone);
  const button = name => phone.getByRole('button', { name, exact: typeof name === 'string' });
  const route = phone.locator('.pr-row[data-method="usdt"]');
  const offers = phone.getByRole('heading', { name: 'Выбор объявления' });
  const sellerButton = seller => button(new RegExp(seller));
  const list = phone.getByRole('region', { name: 'Подходящие объявления' });
  await checkStageGap(phone.locator('.usdt-sender-group'));
  assert.equal(await list.getByRole('button').count(), 20);
  await list.getByText('20 объявлений', { exact: true }).waitFor();
  const spacing = await list.evaluate(el => {
    const row = el.querySelector('.usdt-list-row');
    const icon = row.querySelector('.usdt-mark').getBoundingClientRect();
    const offer = row.querySelector('.usdt-offer-column');
    const name = offer.getBoundingClientRect();
    const quote = row.querySelector('.usdt-offer-price').getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const { paddingBottom } = getComputedStyle(el.querySelector('.usdt-list-head'));
    const [platform, seller] = offer.children;
    const copyGap = seller.getBoundingClientRect().top - platform.getBoundingClientRect().bottom;
    return [icon.left - rowBox.left, icon.top - rowBox.top, icon.width, name.left - icon.right,
      quote.left - name.right, parseFloat(paddingBottom), copyGap].map(Math.round);
  });
  assert.deepEqual(spacing, [0, 16, 48, 12, 8, 8, 5], 'Список объявлений выровнен по сетке выдачи');
  for (const [platform, seller, volume, price] of examples) {
    const row = sellerButton(seller);
    const shown = normalize(await row.innerText());
    for (const value of [platform, seller, volume, price + ' RUB за 1 USDT']) assert.ok(shown.includes(value), shown);
  }
  assert.equal(await phone.getByRole('radio', { name: 'Наличными' }).count(), 0);
  await sellerButton('Tilia Desk').click();
  await button(/^Условия объявления/).click();
  const terms = phone.getByRole('dialog', { name: 'Условия объявления' });
  await checkDialogContext(terms, 'BIT.TEAM · Tilia Desk', { compact: true });
  assert.equal(await terms.getByText('BIT.TEAM · Tilia Desk', { exact: true }).count(), 1);
  const termsText = normalize(await terms.innerText());
  for (const value of ['BIT.TEAM · Tilia Desk', '4 088,78', '85,60 RUB', '220 000–450 000 RUB', '5 200', '30 минут']) {
    assert.ok(termsText.includes(value), termsText);
  }
  await closeDialog(terms, button(/^Условия объявления/));
  await button('Назад').click();
  await offers.waitFor();
  assert.ok(await sellerButton('Tilia Desk').evaluate(el => document.activeElement === el));
  await sellerButton('Atlas Desk').click();
  const selected = phone.locator('[data-block="detail.selectedOffer"]');
  assert.match(normalize(await selected.innerText()), /82,50 RUB за 1 USDT/u);
  assert.equal(await phone.locator('[data-field="budget"] .paper-budget-value small').innerText(), 'RUB');
  assert.equal(await selected.locator('.paper-bank-direction').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(237, 237, 237)');
  assert.deepEqual(await selected.locator('.usdt-chosen-copy > *').allTextContents(), ['Bybit', 'Atlas Desk']);
  const coin = selected.locator('img.usdt-coin');
  assert.match(await coin.getAttribute('srcset'), /\/usdt-coin@3x(?:-[\w-]{8})?\.png 3x$/);
  assert.equal(await coin.getAttribute('alt'), '');
  assert.deepEqual(await coin.evaluate(async image => {
    await image.decode();
    const icon = image.getBoundingClientRect();
    const text = image.nextElementSibling.getBoundingClientRect();
    const rowStyle = getComputedStyle(image.parentElement);
    return [icon.width, icon.height, parseFloat(rowStyle.columnGap), text.left - icon.right]
      .map(value => Math.round(value * 100) / 100);
  }), [38, 38, 12, 12]);
  const geometry = await selected.evaluate(ad => {
    const group = ad.closest('.usdt-purchase');
    const bank = group.querySelector('[data-field="sender"]');
    const budget = group.querySelector('[data-field="budget"]');
    const terms = group.querySelector('.usdt-open-terms');
    const header = ad.querySelector('.usdt-chosen-head');
    const quote = ad.querySelector('.usdt-chosen-quote');
    const gap = (a, b) => Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
    return [gap(bank, budget), gap(budget, ad), gap(header, quote), gap(ad, terms), getComputedStyle(budget).borderRadius,
      getComputedStyle(ad).borderRadius, getComputedStyle(terms).borderRadius];
  });
  assert.deepEqual(geometry, [4, 8, 12, 4, '0px 0px 14px 14px', '14px 14px 0px 0px', '0px 0px 14px 14px']);
  const cash = phone.getByRole('radio', { name: 'Наличными' });
  assert.equal(await button(/^Условия объявления/).evaluate(el => getComputedStyle(el).fontWeight), '400');
  await checkReceiptSpacing(phone);
  await cash.check();
  await checkPayoutArt(phone.locator('.usdt-destination'), 'usdt');
  await checkReceiptSpacing(phone);
  await checkStageGap(phone.locator('.usdt-destination'));
  const labels = ['Расчёт суммы', 'Как получить деньги', 'Что подготовить'];
  for (const title of ['Условия объявления', ...labels]) {
    const trigger = button(new RegExp('^' + title));
    await trigger.click();
    const dialog = phone.getByRole('dialog', { name: title });
    await checkDialogContext(dialog, 'Bybit · Atlas Desk', { compact: title === 'Условия объявления' });
    const shown = normalize(await dialog.innerText());
    assert.doesNotMatch(shown, /учебн|данные условные/iu);
    if (title === 'Условия объявления') {
      for (const value of ['Atlas Desk', '82,50', '4 242,42', '8 000', 'СБП']) assert.ok(shown.includes(value), shown);
    } else {
      if (title === 'Расчёт суммы') {
        for (const value of ['350 000', '4 242,42', '7,66', '4 234,76', '2,56', '10 840,99']) assert.ok(shown.includes(value), shown);
      } else if (title === 'Как получить деньги') {
        assert.match(shown, /Gaus/);
        assert.match(shown, /10 840,99/);
      } else {
        assert.match(shown, /кошел[её]к/iu);
        assert.match(shown, /удостоверение личности/iu);
      }
    }
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
    await closeDialog(dialog, trigger);
  }
  await checkOffices(page, phone);
  await phone.getByRole('radio', { name: 'На счёт' }).check();
  await checkPayoutArt(phone.locator('.usdt-destination'), 'usdt');
  const payout = phone.locator('.usdt-destination .pd-quote');
  assert.equal(await payout.getByRole('button').count(), 0);
  await payout.locator('.pd-amount-label').click();
  assert.equal(await phone.getByRole('dialog').count(), 0, 'Нажатие на результат USDT сохраняет карточку');
  await checkStageGap(phone.locator('.usdt-destination'));
  assert.equal(await button(/Офис обменника.*Выбрать/iu).count(), 0);
  assert.match(normalize(await phone.locator('.usdt-destination').innerText()), /10 771,21/);
  for (const title of labels) {
    const trigger = button(new RegExp('^' + title));
    await trigger.click();
    const dialog = phone.getByRole('dialog', { name: title });
    await checkDialogContext(dialog, 'Bybit · Atlas Desk');
    const shown = normalize(await dialog.innerText());
    assert.doesNotMatch(shown, /10 840,99|33E|наличные в кассе|сумма пока неизвестна/iu);
    if (title === 'Расчёт суммы') {
      for (const value of ['4 241,42', '2,54', '10 773,21', '10 771,21', 'TBC Bank']) assert.ok(shown.includes(value), shown);
    } else if (title === 'Как получить деньги') {
      assert.match(shown, /10 771,21/);
      assert.match(shown, /1 рабочего дня/);
    } else {
      assert.match(shown, /IBAN/);
    }
    await closeDialog(dialog, trigger);
  }
  await button(/Atlas Desk.*Изменить|Изменить.*Atlas Desk/iu).click();
  await offers.waitFor();
  await sellerButton('Mira Trade').click();
  const calculation = button(/^Расчёт суммы/);
  await calculation.click();
  const dialog = phone.getByRole('dialog', { name: 'Расчёт суммы' });
  await checkDialogContext(dialog, 'Кошелёк.ру · Mira Trade');
  assert.match(normalize(await dialog.innerText()), /10 706,28/);
  assert.doesNotMatch(normalize(await dialog.innerText()), /Atlas Desk|4 242,42|10 840,99/);
  await closeDialog(dialog, calculation);
  await phone.getByRole('radio', { name: 'Наличными' }).check();
  assert.match(normalize(await phone.locator('.pd-money').innerText()), /10 775,55 GEL/);
  await calculation.click();
  assert.match(normalize(await dialog.innerText()), /10 775,55 GEL/);
  await closeDialog(dialog, calculation);
  await phone.getByRole('radio', { name: 'На счёт' }).check();
  await button('Назад').click();
  await offers.waitFor();
  assert.ok(await sellerButton('Mira Trade').evaluate(el => document.activeElement === el));
  await button('Назад').click();
  await route.waitFor();
  assert.ok(await route.evaluate(el => document.activeElement === el));
  assert.match(normalize(await route.innerText()), /10 706,28/);
  assert.equal(await route.locator('[data-amount-status="unknown"]').count(), 0);
  await route.click();
  await sellerButton('Mira Trade').click();
  assert.ok(await phone.getByRole('radio', { name: 'На счёт' }).isChecked());
  const budget = phone.locator('[data-field="budget"]');
  async function changeBudget(value) {
    await budget.click();
    const editor = phone.getByRole('dialog', { name: 'Изменить сумму' });
    await editor.locator('input[inputmode]').fill(value);
    await editor.getByRole('button', { name: 'Применить' }).click();
    await editor.waitFor({ state: 'hidden' });
  }
  await changeBudget('100000');
  await offers.waitFor();
  await list.getByText('7 объявлений', { exact: true }).waitFor();
  assert.equal(await sellerButton('Mira Trade').count(), 0);
  await sellerButton('Atlas Desk').click();
  await phone.getByRole('radio', { name: 'Наличными' }).check();
  await changeBudget('150000');
  await button(/Atlas Desk.*Изменить|Изменить.*Atlas Desk/iu).waitFor();
  assert.ok(normalize(await budget.innerText()).includes('150 000'));
  assert.ok(normalize(await phone.locator('[data-block="detail.selectedOffer"]').innerText()).includes('1 818,18'));
  await phone.locator('[data-field="sender"]').click();
  await button('Т-Банк').click();
  await offers.waitFor();
  await phone.getByText(/Подходящих объявлений нет/).waitFor();
  assert.equal(await sellerButton('Atlas Desk').count(), 0);
  await phone.locator('[data-field="sender"]').click();
  await button('Альфа-Банк').click();
  await offers.waitFor();
  await changeBudget('350000');
  await sellerButton('Mira Trade').waitFor();
  await openOffers('?scenario=route-data&view=methods&data=partial', page);
  await page.getByRole('button', { name: /Atlas Desk/ }).click();
  await page.getByRole('radio', { name: 'Наличными' }).check();
  const partialTrigger = page.getByRole('button', { name: /^Расчёт суммы/ });
  const partialDialog = page.getByRole('dialog', { name: 'Расчёт суммы' });
  await partialTrigger.click();
  const incomplete = normalize(await partialDialog.innerText());
  assert.match(incomplete, /4 242,42/);
  assert.match(incomplete, /Сумма пока неизвестна/);
  assert.doesNotMatch(incomplete, /10 840,99/);
  await closeDialog(partialDialog, partialTrigger);
  await page.getByRole('radio', { name: 'На счёт' }).check();
  await partialTrigger.click();
  const incompleteAccount = normalize(await partialDialog.innerText());
  assert.match(incompleteAccount, /котировка GeCrypto/i);
  assert.match(incompleteAccount, /Сумма пока неизвестна/);
  assert.doesNotMatch(incompleteAccount, /10 771,21/);
  await closeDialog(partialDialog, partialTrigger);
  await openOffers('?scenario=route-data&view=methods&data=verified', page);
  assert.equal(await page.getByRole('button', { name: /Atlas Desk/ }).count(), 0);
  assert.match(normalize(await page.getByRole('status').innerText()), /подключённого источника/iu);
}
