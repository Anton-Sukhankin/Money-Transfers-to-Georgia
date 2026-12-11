import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
const folders = ['ui','ui/paper','shared','catalog','.storybook','sources/design-resources/fonts',
  'ui/paper/bank-marks','ui/paper/state-art'];
const files = ['package.json','package-lock.json','vite.config.js','app/PaperFlow.jsx','app/model.mjs',
  'app/launch-transition.mjs','app/launch.css','app/launch-wordmark.svg',
  'app/UsdtScreens.jsx','app/usdt-screens.css','app/usdt-offers.mjs',
  'app/TransferLoading.jsx','app/transfer-loading.css','app/transfer-loading.mjs',
  'app/comparison-loader.svg','app/phone/devices.mjs','app/phone/device-frame.css',
  'app/phone/status-indicators.svg'];
for (const folder of folders) {
  for (const entry of await readdir(folder,{withFileTypes:true})) {
    if (entry.isFile() && /\.(js|jsx|mjs|html|css|json|otf|svg|png)$/.test(entry.name)) files.push(join(folder,entry.name).replaceAll('\\','/'));
  }
}
const hash = createHash('sha256');
for (const filename of files.sort()) {
  const content = await readFile(filename);
  hash.update(filename+'\0'+content.length+'\0').update(content);
}
const pkg = JSON.parse(await readFile('package.json','utf8'));
console.log(pkg.version+'+'+hash.digest('hex').slice(0,16));
