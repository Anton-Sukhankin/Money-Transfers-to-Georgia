import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const { QA_ADB, QA_SERIAL } = process.env;
if (!QA_ADB || !QA_SERIAL) throw Error('Нужны QA_ADB и QA_SERIAL изолированного тестового устройства');
const adb = (...args) => execFileSync(QA_ADB, ['-P',process.env.QA_ADB_PORT || '5041','-s',QA_SERIAL,'shell',...args],{windowsHide:true}).toString().trim();
const setting = key => adb('settings','get','system',key);
const defaults = Object.fromEntries(['font_scale','accelerometer_rotation','user_rotation'].map(key=>[key,setting(key)]));
const cutout='com.android.internal.display.cutout.emulation.tall';
const overlays=adb('cmd','overlay','list');
assert.ok(overlays.includes('[ ] '+cutout) && !/\[x\].*display\.cutout\.emulation/i.test(overlays),'Нужен отдельный тестовый образ без активного выреза');
const browser=await chromium.connectOverCDP('http://127.0.0.1:9439');
try {
  adb('cmd','overlay','enable','--user','0',cutout);
  adb('settings','put','system','font_scale','2.0');
  adb('settings','put','system','accelerometer_rotation','0');
  adb('settings','put','system','user_rotation','1');
  // Android may recreate Chrome's activity while applying the display configuration.
  const ctx=browser.contexts()[0];
  let page;
  for (let tries=0; tries<6; tries++) {
    try {
      page=ctx.pages().find(tab=>tab.url().includes(':6419')) || await ctx.newPage();
      await page.bringToFront(); await page.goto('http://127.0.0.1:6419/?scenario=diagnostic');
      await page.getByRole('textbox',{name:'Сумма перевода'}).waitFor({timeout:4000}); break;
    } catch (error) {
      if (tries===5) throw error;
      await new Promise(resolve=>setTimeout(resolve,600));
    }
  }
  await page.waitForFunction(()=>innerWidth>innerHeight);
  const sample = async () => page.evaluate(()=>{
    const input = document.querySelector('input');
    const main=document.querySelector('main');
    return {width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,
      field:input?.getBoundingClientRect().width,left:getComputedStyle(main).paddingLeft,right:getComputedStyle(main).paddingRight};
  });
  const entry=await sample();
  assert.ok(entry.documentWidth<=entry.width && entry.field>80);
  const button=name=>page.getByRole('button',{name,exact:true});
  await page.getByRole('button',{name:/^Банк получения в Грузии /}).click();
  await page.getByRole('button',{name:'TBC Bank',exact:true}).click();
  await button('Сравнить варианты').click();
  await page.getByRole('button',{name:/^Сумма перевода (?:Изменить )?.+ RUB$/}).click();
  const input=page.getByRole('dialog',{name:'Изменить сумму'}).getByRole('textbox');
  await input.fill('bad'); await button('Применить').click(); await page.getByRole('alert').waitFor();
  // In landscape Gboard can occupy almost the entire window. Dismiss it through Android.
  const imeWasOpen=/mInputShown=true|isInputViewShown=true/.test(adb('dumpsys','input_method'));
  if (imeWasOpen) {
    adb('input','keyevent','KEYCODE_BACK');
    await page.waitForFunction(()=>visualViewport.height > innerHeight * 0.8);
    await page.getByRole('alert').waitFor();
  }
  await button('Закрыть').scrollIntoViewIfNeeded(); await button('Закрыть').click();
  await page.getByRole('button',{name:/Золотая Корона/}).click(); await button('Назад').click();
  const results=await sample(); assert.ok(results.documentWidth<=results.width);
  const fontScale=setting('font_scale');
  assert.equal(Number(fontScale),2); assert.ok(adb('cmd','overlay','list').includes('[x] '+cutout));
  const report={android:adb('getprop','ro.build.version.release'),fontScale,cutout,imeWasOpen,entry,results,
    observation:'Альбомный режим с системным вырезом. Видимая область браузера вмещает поле и разделы. Поле, сообщение, отмена, подробности и возврат доступны.'};
  await writeFile('prototype/evidence/paper-insets.json',JSON.stringify(report,null,2)+'\n');console.log('PASS',report);
} finally {
  try {
    for (const [key,value] of Object.entries(defaults)) {
      if (value==='null') adb('settings','delete','system',key);
      else adb('settings','put','system',key,value);
    }
  } finally { adb('cmd','overlay','disable','--user','0',cutout); await browser.close(); }
}
