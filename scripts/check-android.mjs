import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const adb = process.env.QA_ADB;
const serial = process.env.QA_SERIAL;
if (!adb || !serial) throw new Error('Укажите QA_ADB и QA_SERIAL тестового эмулятора');
function device(...args) {
  return execFileSync(adb, ['-P',process.env.QA_ADB_PORT || '5041','-s',serial,...args],{windowsHide:true,maxBuffer:16*1024*1024});
}
const browser = await chromium.connectOverCDP('http://127.0.0.1:9439');
const context = browser.contexts()[0];
const page = context.pages().find(p => p.url().includes('127.0.0.1:6418')) || await context.newPage();
const base = 'http://127.0.0.1:6418/iframe.html?viewMode=story&id=';
try {
  await page.bringToFront();
  await page.goto(base+'surfaces--editor');
  const input = page.getByRole('textbox',{name:'Общий бюджет'});
  await input.waitFor();
  const cdp = await context.newCDPSession(page);
  async function touchInput() {
    const rect = await input.boundingBox();
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  const initialHeight = await page.evaluate(() => visualViewport.height);
  // The submit moves focus back to the invalid input. Then reopen the software keyboard.
  await input.fill('');
  await page.getByRole('button',{name:'Применить'}).click();
  await page.getByText(/Введите общий бюджет, чтобы применить/).waitFor();
  await touchInput();
  await page.waitForFunction(before => visualViewport.height < before-75, initialHeight, {timeout:20000});
  let shown = false;
  for (let attempt=0; attempt<8 && !shown; attempt++) {
    const ime=device('shell','dumpsys','input_method').toString();
    shown=/mInputShown=true|isInputViewShown=true/.test(ime);
    if (!shown) await new Promise(resolve=>setTimeout(resolve,350));
  }
  await writeFile('.qa-temp/android-current.png',device('exec-out','screencap','-p'));
  assert.ok(shown,'Android не подтвердил открытие системной клавиатуры');
  const keyboardHeight = await page.evaluate(()=>visualViewport.height);
  await writeFile('docs/design-evidence/android-keyboard.png',device('exec-out','screencap','-p'));
  device('shell','input','text','90000');
  await page.waitForFunction(() => document.querySelector('input').value==='90000');
  const submit = page.getByRole('button',{name:'Применить'});
  await submit.evaluate(el=>el.scrollIntoView({block:'center'}));
  await page.waitForFunction(()=>{const el=[...document.querySelectorAll('button')].find(b=>b.textContent==='Применить');const r=el.getBoundingClientRect();return r.top>=visualViewport.offsetTop && r.bottom<=visualViewport.offsetTop+visualViewport.height+1;});
  await writeFile('docs/design-evidence/android-action.png',device('exec-out','screencap','-p'));
  await submit.click();
  assert.match(await page.locator('output').innerText(),/90\s?000 RUB/);
  await page.getByRole('button',{name:'Открыть редактор'}).click();
  assert.equal(await input.inputValue(),'90000');
  await page.getByRole('button',{name:'Отменить'}).click();
  const report = { android:device('shell','getprop','ro.build.version.release').toString().trim(), browser:await browser.version(),
    ime:device('shell','settings','get','secure','default_input_method').toString().trim(), initialHeight, keyboardHeight,
    checks:['Открытие десятичной клавиатуры','Многострочная ошибка','Исправление суммы через Android','Доступность применения при клавиатуре','Повторное открытие и отмена'] };
  await writeFile('docs/design-evidence/android-checks.json',JSON.stringify(report,null,2)+'\n');
  console.log('PASS',report);
} finally { await browser.close(); }
