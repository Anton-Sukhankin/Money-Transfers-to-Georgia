import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';

const adb = process.env.QA_ADB;
const target = ['-P',process.env.QA_ADB_PORT || '5041','-s',process.env.QA_SERIAL];
if (!adb || !target.at(-1)) throw new Error('Нужны QA_ADB и QA_SERIAL для выделенного тестового Android');
const device = (...args) => execFileSync(adb,[...target,'shell',...args],{encoding:'utf8',windowsHide:true}).trim();
const reader = device('pidof','com.android.talkback');
assert.ok(reader && device('settings','get','secure','enabled_accessibility_services').includes('TalkBackService'));
const logger = spawn(adb,[...target,'logcat','--pid='+reader,'-v','threadtime','-T','1'],{windowsHide:true,stdio:['ignore','pipe','ignore']});
const messages = [];
const lines = createInterface({input:logger.stdout});
lines.on('line',line=>{
  const match=line.match(/Speaking fragment text="(.*?)", utteranceId=/);
  if (match) messages.push(match[1]);
});
const browser = await chromium.connectOverCDP('http://127.0.0.1:9439');
const paper = process.env.STORYBOOK_LEGACY !== '1';
const port = paper ? '6419' : '6418';
const page = browser.contexts()[0].pages().find(p=>p.url().includes('127.0.0.1:'+port)) || await browser.contexts()[0].newPage();
assert.ok(page,'Тестовый каталог должен быть открыт на Android');
const results = [];
async function observe(name, pattern, action) {
  const start=messages.length;
  await action();
  const end=Date.now()+22000;
  while (Date.now()<end && !pattern.test(messages.slice(start).join(' '))) await new Promise(r=>setTimeout(r,200));
  const fragments=messages.slice(start);
  assert.match(fragments.join(' '), pattern, name + ': ' + JSON.stringify(fragments));
  results.push({name,fragments});
  console.log('PASS',name,fragments.join(' | '));
}
const url='http://127.0.0.1:6418/iframe.html?viewMode=story&id=';
try {
  await page.bringToFront();
  if (paper) {
    await page.goto('http://127.0.0.1:6419/');
    const amount = page.getByRole('textbox',{name:'Сумма перевода'});
    await amount.waitFor();
    await observe('Название поля бюджета', /Сумма перевода/i, async () => {
      await amount.focus();
      device('input','keyevent','KEYCODE_TAB');
      device('input','keycombination','KEYCODE_SHIFT_LEFT','KEYCODE_TAB');
    });
    await amount.fill('');
    await observe('Сообщение об ошибке', /Введите общий бюджет/i, async () => {
      await page.getByRole('button',{name:'Сравнить варианты'}).focus();
      device('input','keyevent','KEYCODE_ENTER');
      await page.getByRole('alert').waitFor();
    });
    await amount.fill('150000');
    const currency = page.getByRole('button',{name:/Выбрать валюту, сейчас RUB/});
    await observe('Заголовок выбора валюты', /Выберите валюту/i, async () => {
      await currency.focus();
      device('input','keyevent','KEYCODE_ENTER');
      await page.getByRole('heading',{name:'Выберите валюту'}).waitFor();
    });
    await page.getByRole('button',{name:'Закрыть'}).click();
    await page.getByRole('button',{name:'Сравнить варианты'}).click();
    await page.getByRole('button',{name:/Золотая Корона/}).click();
    const trigger = page.getByRole('button',{name:'Расчёт суммы'});
    await observe('Открытие окна расчёта', /Расчёт суммы|Закрыть/i, async () => {
      await trigger.click();
      await page.getByRole('dialog').waitFor();
    });
    await observe('Возврат из окна к строке расчёта', /Расчёт суммы/i, async () => {
      await page.getByRole('button',{name:'Закрыть'}).click();
      assert.ok(await trigger.evaluate(el=>el===document.activeElement));
    });
    await writeFile('prototype/evidence/paper-talkback.json',JSON.stringify({browser:await browser.version(),results},null,2)+'\n');
  } else {
  await page.goto(url+'surfaces--editor');
  const amount=page.getByRole('textbox',{name:'Общий бюджет'});
  await amount.waitFor();
  await observe('Название поля бюджета',/Общий бюджет/i,async()=>{
    await amount.focus();
    device('input','keyevent','KEYCODE_TAB');
    device('input','keycombination','KEYCODE_SHIFT_LEFT','KEYCODE_TAB');
  });
  await amount.fill('');
  const apply=page.getByRole('button',{name:'Применить'});
  await apply.focus();
  await observe('Живое объявление ошибки',/Введите общий бюджет/i,async()=>{
    device('input','keyevent','KEYCODE_ENTER');
    await page.getByRole('alert').waitFor();
  });
  const editorBank = page.getByRole('button',{name:/Банк получения/});
  await observe('Заголовок полноэкранного выбора банка',/Выбор банка/i,async()=>{
    await editorBank.focus();
    device('input','keyevent','KEYCODE_ENTER');
    const heading = page.getByRole('heading',{name:'Выбор банка'});
    await heading.waitFor();
    assert.ok(await heading.evaluate(node=>node===document.activeElement));
  });
  await page.goto(url+'surfaces--sheet');
  const trigger=page.getByRole('button',{name:'Выбрать банк'});
  await trigger.waitFor();
  await trigger.focus();
  device('input','keyevent','KEYCODE_ENTER');
  await page.getByRole('dialog').waitFor();
  const bank=page.getByRole('button',{name:'TBC Bank'});
  await observe('Имя варианта в диалоге',/TBC Bank/i,()=>bank.focus());
  await observe('Возврат фокуса при выборе',/Выбрать банк/i,async()=>{
    device('input','keyevent','KEYCODE_ENTER');
    await page.waitForFunction(()=>!document.querySelector('dialog').open);
  });
  assert.equal(await page.locator('output').innerText(),'TBC Bank');
  assert.ok(await trigger.evaluate(el=>el===document.activeElement));
  await writeFile('docs/design-evidence/talkback-checks.json',JSON.stringify({service:'TalkBack 15.1 (F-Droid)',android:'14',browser:await browser.version(),results},null,2)+'\n');
  }
  console.log('PASS',JSON.stringify(results));
} finally {
  logger.kill(); lines.close(); await browser.close();
}
