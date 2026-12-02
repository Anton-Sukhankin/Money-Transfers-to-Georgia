import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdir, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const {QA_ADB, QA_SERIAL} = process.env;
if (!QA_ADB || !QA_SERIAL) throw Error('Нужны QA_ADB и QA_SERIAL тестового устройства');
const adb = (...args) => execFileSync(QA_ADB,['-P',process.env.QA_ADB_PORT || '5041','-s',QA_SERIAL,...args],{windowsHide:true,maxBuffer:16*1024*1024});
const base = 'http://127.0.0.1:6419/';
const browser = await chromium.connectOverCDP('http://127.0.0.1:9439');
const ctx = browser.contexts()[0];
const page = ctx.pages().find(tab=>tab.url().startsWith(base)) || await ctx.newPage();
const budget = page.getByRole('textbox',{name:'Сумма перевода'});
const editor = page.getByRole('dialog',{name:'Изменить сумму'});
const field = editor.getByRole('textbox');
const button = name => page.getByRole('button',{name,exact:true});
const folder='prototype/evidence';
await mkdir(folder,{recursive:true});
try {
  await page.bringToFront(); await page.goto(new URL('?scenario=diagnostic', base).href); await budget.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const initial = await page.evaluate(()=>({width:innerWidth,height:visualViewport.height}));
  await page.getByRole('button',{name:/^Банк получения в Грузии /}).click();
  await page.getByRole('button',{name:'TBC Bank',exact:true}).click();
  await button('Сравнить варианты').click();
  await page.getByRole('button',{name:/^Сумма перевода (?:Изменить )?.+ RUB$/}).click();
  await field.fill(''); await button('Применить').click(); await page.getByRole('alert').waitFor();
  await field.scrollIntoViewIfNeeded();
  const rect=await field.boundingBox();
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(previous=>visualViewport.height<previous-75,initial.height);
  assert.match(adb('shell','dumpsys','input_method').toString(),/mInputShown=true|isInputViewShown=true/);
  const withKeyboard=await page.evaluate(()=>visualViewport.height);
  await writeFile(folder+'/paper-android-keyboard.png',adb('exec-out','screencap','-p'));
  adb('shell','input','text','50000');
  await page.waitForFunction(()=>document.querySelector('dialog[open] input[inputmode]')?.value==='50000');
  await button('Применить').evaluate(el=>el.scrollIntoView({block:'center'}));
  await page.waitForFunction(()=>{
    const el=[...document.querySelectorAll('button')].find(b=>b.textContent==='Применить');
    const r=el.getBoundingClientRect();
    return r.top>=visualViewport.offsetTop && r.bottom<=visualViewport.offsetTop+visualViewport.height+1;
  });
  assert.ok((await button('Применить').boundingBox()).height>=44);
  await button('Применить').click();
  const service = page.getByRole('button',{name:/Через сервис переводов/});
  await service.waitFor();
  assert.match(await page.locator('.pr-row').first().innerText(),/1\s430,75/);
  await service.click(); await page.getByRole('button', { name: 'Что подготовить' }).click();
  await page.getByText('Сверить банк получения в заявке сервиса.').waitFor();
  await button('Закрыть').click(); await button('Назад').click();
  assert.ok(await service.evaluate(el=>document.activeElement===el));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const report={android:adb('shell','getprop','ro.build.version.release').toString().trim(),browser:await browser.version(),
    ime:adb('shell','settings','get','secure','default_input_method').toString().trim(),viewport:initial,withKeyboard,
    checks:['Ошибка у поля, Gboard, правка и доступное применение','Смена порядка, подготовка сервиса, возврат к карточке','Горизонтальное переполнение отсутствует; кнопка применения не ниже 44 CSS px']};
  await writeFile(folder+'/paper-android.json',JSON.stringify(report,null,2)+'\n');
  console.log('PASS',report);
} finally {await browser.close();}
