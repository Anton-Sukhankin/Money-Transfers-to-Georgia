import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const origin = process.env.CATALOG_URL || 'http://127.0.0.1:6417';
const record = process.argv.includes('--record');
const folder = 'docs/design-evidence';
const referencePath = folder + '/visual-index.json';
const baseline = record ? {} : JSON.parse(await readFile(referencePath, 'utf8'));
const coverage = JSON.parse(await readFile('catalog/coverage.json', 'utf8'));
const stories = [...new Set(Object.values(coverage).flat())];
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: {width:390,height:844}, deviceScaleFactor:1 });
const gallery = await browser.newPage({ viewport: {width:1130,height:800} });
const images = [];
const observed = {};
const differences = [];
async function capture(id, name = id) {
  await page.evaluate(() => document.fonts.ready);
  const root = page.locator('#storybook-root');
  const png = await root.screenshot({ animations:'disabled', caret:'hide' });
  observed[name] = createHash('sha256').update(png).digest('hex');
  if (!record && observed[name] !== baseline[name]) differences.push(name);
  if (record) images.push({ name, src:'data:image/png;base64,' + png.toString('base64') });
}
try {
  for (const id of stories) {
    await page.goto(origin + '/iframe.html?viewMode=story&id=' + id);
    await page.locator('#storybook-root > *').first().waitFor();
    await capture(id);
    if (id === 'surfaces--sheet') {
      await page.getByRole('button', {name:'Выбрать банк'}).click();
      await page.getByRole('dialog').waitFor();
      // A top-layer dialog extends outside the isolated story element.
      const png = await page.screenshot({animations:'disabled',caret:'hide'});
      const name = id + '/open';
      observed[name] = createHash('sha256').update(png).digest('hex');
      if (!record && observed[name] !== baseline[name]) differences.push(name);
      if (record) images.push({name,src:'data:image/png;base64,' + png.toString('base64')});
    }
    if (['comparison--conditions','variants--disabled-choices','comparison--documents','comparison--bank-context'].includes(id)) {
      for (const item of await page.locator('summary').all()) await item.click();
      await capture(id,id+'/expanded');
    }
    if (id === 'primitives--budget-error') {
      await page.getByRole('textbox').focus();
      await capture(id,id+'/focus');
    }
  }
  if (record) {
    await mkdir(folder, {recursive:true});
    await writeFile(referencePath,JSON.stringify(observed,null,2)+'\n');
    for (let i=0;i<images.length;i+=6) {
      const tiles = images.slice(i,i+6);
      await gallery.setContent('<style>*{box-sizing:border-box}body{margin:0;padding:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;background:#e9eee9}figure{margin:0;background:white}figcaption{font:14px Arial;padding:6px;color:#18271e;background:#dae5db}img{display:block;width:100%;height:auto}</style>' +
        tiles.map(t=>'<figure><figcaption>'+t.name+'</figcaption><img src="'+t.src+'"></figure>').join(''));
      await gallery.locator('body').screenshot({path:folder+'/catalog-'+(i/6+1)+'.png'});
    }
  } else {
    assert.deepEqual(Object.keys(baseline).sort(),Object.keys(observed).sort());
    assert.deepEqual(differences,[]);
  }
  console.log(record ? 'Записаны эталоны' : 'Совпадение эталонов',Object.keys(observed).length,await browser.version());
} finally { await browser.close(); }
