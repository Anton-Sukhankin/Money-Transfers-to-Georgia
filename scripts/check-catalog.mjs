import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const mode = process.argv[2] ?? 'shell';
const origin = process.env.CATALOG_URL || 'http://127.0.0.1:6417';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const index = await fetch(origin + '/index.json').then(r => r.json());
async function openStory(id) {
  assert.ok(index.entries[id], 'История отсутствует: ' + id);
  await page.goto(origin + '/iframe.html?id=' + id + '&viewMode=story');
  await page.locator('#storybook-root > *').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
try {
  await openStory('foundations--typography');
  await page.getByRole('heading', { name: 'Типографика' }).waitFor();
  if (mode === 'type') {
    assert.equal(await page.getByRole('button').count(), 0, 'Визуальные образцы действий не должны попадать в Tab-порядок');
    const roles = [
      ['[data-type="amount"] strong', 32, 500, 'rgb(24, 39, 30)'],
      ['[data-type="heading"]', 24, 500, 'rgb(24, 39, 30)'],
      ['[data-type="subhead"]', 18, 500, 'rgb(24, 39, 30)'],
      ['[data-type="budget"] input', 24, 500, 'rgb(24, 39, 30)'],
      ['[data-type="budget"] .budget-currency', 20, 500, 'rgb(24, 39, 30)'],
      ['[data-type="body"]', 16, 400, 'rgb(24, 39, 30)'],
      ['[data-type="description"]', 16, 400, 'rgb(75, 91, 80)'],
      ['[data-type="caption"]', 14, 400, 'rgb(75, 91, 80)'],
      ['[data-type="error"] .error', 14, 400, 'rgb(155, 48, 49)'],
      ['[data-type="warning"] .warning', 16, 500, 'rgb(121, 76, 20)'],
      ['[data-type="action"] .primary', 16, 500, 'rgb(255, 255, 255)'],
      ['[data-type="action"] .text', 16, 500, 'rgb(33, 86, 54)'],
    ];
    for (const [selector, size, weight, color] of roles) {
      const style = await page.locator(selector).evaluate(node => {
        const {fontSize, fontWeight, color} = getComputedStyle(node);
        return [parseFloat(fontSize), Number(fontWeight), color];
      });
      assert.deepEqual(style, [size, weight, color], selector);
    }
    for (const width of [320, 390, 430]) {
      await page.setViewportSize({width, height:844});
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Типографика переполняет экран ' + width);
    }
    await page.setViewportSize({width:390, height:844});
    await page.evaluate(() => { document.documentElement.style.fontSize = '100%'; });
    const session = await page.context().newCDPSession(page);
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    const { root } = await session.send('DOM.getDocument');
    for (const role of ['body', 'amount', 'symbols']) {
      const selector = '[data-type="' + role + '"]' + (role === 'amount' ? ' strong' : '');
      const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
      const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
      console.log(role, fonts);
      if (role !== 'symbols') assert.ok(fonts.length && fonts.every(f => f.isCustomFont && f.familyName.includes('CoFo')));
    }
    const typography = {};
    for (const char of ['₽','₾','−',' ','0','Я','ё']) {
      await page.evaluate(glyph => {
        let probe=document.getElementById('glyph-check');
        if (!probe) { probe=document.createElement('span'); probe.id='glyph-check'; document.querySelector('.tm').append(probe); }
        probe.textContent=glyph + (glyph.trim() ? '' : '1');
        probe.getBoundingClientRect();
      }, char);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const {nodeId} = await session.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#glyph-check'});
      const {fonts} = await session.send('CSS.getPlatformFontsForNode',{nodeId});
      assert.ok(fonts.length, 'Не определён шрифт символа ' + char);
      typography[char]=fonts.map(f=>f.postScriptName);
    }
    await page.evaluate(()=>document.getElementById('glyph-check').remove());
    console.log('Символы',typography);
    await writeFile('docs/design-evidence/glyphs.json',JSON.stringify(typography,null,2)+'\n');
    await mkdir('docs/design-evidence', { recursive: true });
    await page.screenshot({ path: 'docs/design-evidence/typography.png', fullPage: true });
  }
  if (mode === 'spacing' || mode === 'baseline') {
    await openStory('specimens--spacing');
    for (const width of [320, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      for (const size of ['100%', '200%']) {
        await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '100%'; });
    await page.screenshot({ path: 'docs/design-evidence/' + mode + '.png' });
  }
  if (mode === 'baseline') {
    for (const name of ['result', 'costs']) {
      await openStory('references--' + name);
      await page.screenshot({ path: 'docs/design-evidence/reference-' + name + '.png' });
    }
  }
  if (mode === 'primitives' || mode === 'all') {
    await openStory('primitives--budget-error');
    const input = page.getByRole('textbox', { name: 'Общий бюджет' });
    assert.equal(await input.getAttribute('aria-invalid'), 'true');
    const suffix = page.locator('.input-shell > span');
    for (const width of [320,390]) {
      await page.setViewportSize({width,height:844});
      assert.ok(await suffix.evaluate(node => node.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(node).lineHeight))));
    }
    await input.fill('890,12');
    assert.equal(await input.inputValue(), '890,12');
    await openStory('primitives--amount-presets');
    const presets = page.getByRole('group', {name: 'Быстрые суммы'});
    assert.equal(await input.inputValue(), '150 000');
    assert.equal(await presets.getByRole('button', {pressed: true}).innerText(), '150 000\u00a0₽');
    assert.equal(await presets.getByRole('button', {pressed: true}).locator('span')
      .evaluate(chip => getComputedStyle(chip).borderStyle), 'none');
    assert.ok(await presets.getByRole('button').first().evaluate(button =>
      button.offsetHeight >= 44 && button.firstElementChild.offsetHeight === 32));
    await presets.getByRole('button', {name: '30 000 ₽'}).click();
    assert.equal(await input.inputValue(), '30 000');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert.equal(await input.inputValue(), '100 000');
    await presets.getByRole('button', {name: '350 000 ₽'}).press('Enter');
    assert.equal(await input.inputValue(), '350 000');
    assert.equal(await presets.getByRole('button', {pressed: true}).count(), 1);
    await input.fill('75000');
    assert.equal(await presets.getByRole('button', {pressed: true}).count(), 0);
    await input.fill('150000');
    assert.equal(await presets.getByRole('button', {name: '150 000 ₽', pressed: true}).count(), 1);
    await page.emulateMedia({forcedColors:'active'});
    assert.equal(await presets.getByRole('button', {pressed: true}).locator('span')
      .evaluate(chip => getComputedStyle(chip).outlineWidth), '2px');
    await page.emulateMedia({forcedColors:'none'});
    await openStory('primitives--choices');
    const bank = page.getByRole('button', { name: 'Bank of Georgia / SOLO' });
    await bank.focus();
    await page.keyboard.press('Space');
    assert.equal(await bank.getAttribute('aria-pressed'), 'true');
    assert.ok(await page.getByRole('button', { name: /Недоступный вариант/ }).isDisabled());
    await openStory('primitives--buttons');
    await page.getByRole('button', { name: 'Назад' }).click();
    assert.equal(await page.locator('output').textContent(), 'Назад');
    await openStory('primitives--bank-field');
    const bankControl = page.getByRole('button', { name: /Банк получения/ });
    await bankControl.press('Enter');
    assert.equal(await bankControl.getAttribute('aria-expanded'), 'true');
    await page.getByRole('button', { name: 'Bank of Georgia / SOLO' }).press('Enter');
    assert.match(await bankControl.innerText(), /Bank of Georgia/);
    assert.equal(await bankControl.getAttribute('aria-expanded'), 'false');
    assert.ok(await bankControl.evaluate(button => button === document.activeElement));
  }
  if (mode === 'surfaces' || mode === 'all') {
    await openStory('surfaces--editor');
    const budget = page.getByRole('textbox', { name: 'Общий бюджет' });
    await budget.fill('350 000');
    await page.getByRole('button', { name: /Банк получения/ }).click();
    const bankHeading = page.getByRole('heading', { name: 'Выбор банка' });
    await bankHeading.waitFor();
    assert.ok(await bankHeading.evaluate(heading => heading === document.activeElement));
    await page.getByRole('button', { name: 'TBC Bank' }).click();
    assert.ok(await page.getByRole('button', { name: /Банк получения TBC Bank/ }).evaluate(e => e === document.activeElement));
    await page.getByRole('button', { name: 'Отменить' }).click();
    assert.match(await page.locator('output').innerText(), /150 000 RUB · Все банки/);
    await page.getByRole('button', { name: 'Открыть редактор' }).click();
    await budget.fill('');
    await page.getByRole('button', { name: 'Применить' }).click();
    assert.equal(await budget.getAttribute('aria-invalid'), 'true');
    await budget.fill('90 000');
    await page.getByRole('button', { name: 'Применить' }).click();
    assert.match(await page.locator('output').innerText(), /90 000 RUB/);
    await openStory('surfaces--form');
    await budget.fill('');
    await page.getByRole('button', { name: 'Сравнить варианты' }).press('Enter');
    assert.equal(await budget.getAttribute('aria-invalid'), 'true');
    assert.ok(await budget.evaluate(input => input === document.activeElement));
    await openStory('surfaces--sheet');
    const trigger = page.getByRole('button', { name: 'Выбрать банк' });
    await trigger.click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    assert.ok(await trigger.evaluate(e => e === document.activeElement));
    await trigger.click();
    await page.getByRole('button', {name:'TBC Bank'}).click();
    assert.equal(await page.locator('output').innerText(), 'TBC Bank');
    assert.ok(!await page.getByRole('dialog').isVisible());
    await openStory('surfaces--detail');
    assert.ok(await page.getByText('3 000,00 RUB', {exact: true}).isVisible());
    await page.getByRole('button', {name: 'Назад'}).click();
    assert.match(await page.locator('output').innerText(), /возврат/);

    await openStory('surfaces--segments');
    const costsTab = page.getByRole('tab', {name: 'Расходы'});
    const termsTab = page.getByRole('tab', {name: 'Условия'});
    const costsPanel = page.getByRole('tabpanel', {name: 'Расходы'});
    const termsPanel = page.getByRole('tabpanel', {name: 'Условия'});
    assert.ok(await costsPanel.isVisible());
    assert.equal(await termsTab.getAttribute('tabindex'), '-1');
    await costsTab.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await termsTab.getAttribute('aria-selected'), 'true');
    assert.ok(await termsTab.evaluate(tab => tab === document.activeElement));
    assert.ok(await termsPanel.isVisible());
    assert.ok(!await costsPanel.isVisible());
    await page.keyboard.press('Tab');
    assert.ok(await termsPanel.evaluate(panel => panel === document.activeElement));
    await costsTab.click();
    assert.ok(await costsPanel.isVisible());

    await openStory('surfaces--segments-long');
    const longCosts = page.getByRole('tab', {name: 'Расходы и сумма получения'});
    const longTerms = page.getByRole('tab', {name: 'Условия выбранного банка'});
    const unavailable = page.getByRole('tab', {name: 'Подготовка недоступна'});
    assert.ok(await unavailable.isDisabled());
    await longCosts.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await longTerms.getAttribute('aria-selected'), 'true');
    await page.keyboard.press('ArrowRight');
    assert.equal(await longCosts.getAttribute('aria-selected'), 'true');
    await page.keyboard.press('End');
    assert.equal(await longTerms.getAttribute('aria-selected'), 'true');
    await page.keyboard.press('Home');
    assert.equal(await longCosts.getAttribute('aria-selected'), 'true');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await longTerms.getAttribute('aria-selected'), 'true');
  }
  if (mode === 'all') {
    await openStory('comparison--list');
    await page.getByRole('button',{name:'Подробнее · Учебный вариант B'}).click();
    assert.match(await page.locator('output').innerText(), /варианта b/);
    await openStory('comparison--failure');
    await page.getByRole('button',{name:'Повторить'}).click();
    assert.match(await page.locator('output').innerText(), /повтор/);
    await openStory('comparison--empty');
    await page.getByRole('button',{name:'Изменить параметры'}).click();
    assert.match(await page.locator('output').innerText(), /редактирование/);
    await openStory('comparison--conditions');
    await page.locator('summary').click();
    const flag=page.getByRole('checkbox',{name:'Выходной / ночной спред'});
    await flag.check();
    assert.ok(await flag.isChecked());
    const coverage = JSON.parse(await readFile('catalog/coverage.json', 'utf8'));
    const ids = [...new Set(Object.values(coverage).flat())];
    assert.equal(Object.keys(coverage).length, 29);
    const results = [];
    for (const id of ids) {
      await openStory(id);
      const checks = { id, overflow: [], smallTargets: [], accessibility: [] };
      for (const width of [320, 390, 430, 1024]) {
        await page.setViewportSize({ width, height: 844 });
        for (const size of ['100%', '200%']) {
          await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
          const metrics = await page.evaluate(() => {
            const targets = [...document.querySelectorAll('#storybook-root button, #storybook-root input, #storybook-root summary')];
            const small = targets.flatMap(target => {
              const rect = (target.closest('label') ?? target).getBoundingClientRect();
              return rect.width && rect.height && (rect.width < 44 || rect.height < 44) ? [target.textContent.trim() || target.tagName] : [];
            });
            return { overflow: document.documentElement.scrollWidth > innerWidth, small };
          });
          if (metrics.overflow) checks.overflow.push([width, size]);
          checks.smallTargets.push(...metrics.small);
        }
      }
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(() => { document.documentElement.style.fontSize = '100%'; });
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const violations = await page.evaluate(async () => (await window.axe.run('#storybook-root', {runOnly: {type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => ({id:v.id, nodes:v.nodes.map(n => n.target)})));
      checks.accessibility = violations;
      results.push(checks);
    }
    for (const name of ['result', 'costs']) {
      await openStory('surfaces--' + name);
      const actual = await page.screenshot({path:'docs/design-evidence/actual-' + name + '.png'});
      const expected = await readFile('docs/design-evidence/reference-' + name + '.png');
      results.push({ id:'visual-' + name, equal: expected.equals(actual) });
    }
    const contrasts = await page.locator('.tm').first().evaluate(root => {
      const style = getComputedStyle(root);
      function luminance(token) {
        let hex = style.getPropertyValue(token).trim().slice(1);
        if (hex.length === 3) hex = [...hex].map(s=>s+s).join('');
        const values = hex.match(/../g).map(s=>parseInt(s,16)/255)
          .map(v=>v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
        return values[0]*0.2126+values[1]*0.7152+values[2]*0.0722;
      }
      return [['--ink','--paper',4.5],['--secondary','--paper',4.5],['--secondary','--wash',4.5],['--secondary','--surface',4.5],
        ['--on-accent','--accent',4.5],['--danger','--paper',4.5],['--danger','--surface',4.5],['--warning','--surface',4.5],
        ['--accent','--surface',4.5],['--preset-ink','--preset-soft',4.5],
        ['--preset-ink','--preset-selected',4.5],
        ['--edge','--surface',3],['--edge','--wash',3],['--focus','--paper',3],['--accent','--wash',3]]
        .map(([fg,bg,min])=>{
          const a=luminance(fg), b=luminance(bg);
          return {fg,bg,min,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
        });
    });
    assert.ok(contrasts.every(p=>p.ratio>=p.min), JSON.stringify(contrasts));
    await writeFile('docs/design-evidence/browser-checks.json', JSON.stringify({browser:await browser.version(), origin, stories:ids.length, results, contrasts, errors},null,2) + '\n');
    const failures = results.filter(r => r.equal === false || r.overflow?.length || r.smallTargets?.length || r.accessibility?.length);
    console.log('Каталог:', ids.length, 'историй; расхождения:', JSON.stringify(failures));
    assert.equal(failures.length, 0);
  }
  assert.deepEqual(errors, []);
  console.log('PASS', mode, await browser.version(), Object.keys(index.entries).length, 'историй');
} finally {
  await browser.close();
}
