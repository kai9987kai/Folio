// Run with Node.js 18+ from any directory. No packages or network access needed.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
function dataURI(name, mime) {
  const bytes = fs.readFileSync(path.join(root, name));
  assert(bytes.length, 'Empty asset ' + name);
  return 'data:' + mime + ';base64,' + bytes.toString('base64');
}

// Include only the assets referenced by the catalogue. Extra files in photos/
// should never end up in a shareable export.
const app = read('folio.js');
const stock = read('stock.js');
const originalIds = Array.from(app.matchAll(/^\s*\[(\d+),'[^']+',\d+,\d+,/gm), match => Number(match[1]));
const stockIds = Array.from(stock.matchAll(/"id"\s*:\s*(\d+)/g), match => Number(match[1]));
assert(originalIds.length && stockIds.length, 'Check the photo catalogue format');
const media = {};
for (const id of [...originalIds, ...stockIds]) {
  assert(!media[id], 'Duplicate photo ID ' + id);
  const webp = id === 17 || stockIds.includes(id);
  media[id] = webp
    ? dataURI('photos/' + id + '.webp', 'image/webp')
    : dataURI('photos/' + id + '.jpg', 'image/jpeg');
}

const css = read('style.css').replace(/url\((fonts\/[^)]+\.woff)\)/g,
  (_, file) => 'url("' + dataURI(file, 'font/woff') + '")');
const licences = ['dm-sans', 'fraunces']
  .map(font => read('fonts/' + font + '-LICENSE.txt'))
  .join('\n');

const offlineApp = app
  .replace("'photos/'+id+(id===17?'.webp':'.jpg')", 'localPhotos[id]')
  .replace("'photos/'+p.id+'.webp'", 'localPhotos[p.id]');
assert(offlineApp.includes('localPhotos[id]') && offlineApp.includes('localPhotos[p.id]'),
  'Check the source paths in folio.js');
const js = [
  "'use strict';",
  'const localPhotos=' + JSON.stringify(media) + ';',
  stock,
  read('colour-tools.js'),
  read('sheet.js'),
  offlineApp
].join('\n');
new vm.Script(js); // Check that the combined scripts parse without running them.
assert(!/<\/script/i.test(js + licences), 'Embedded text contains a script end tag');

const mark = dataURI('mark.svg', 'image/svg+xml');
const html = read('index.html')
  .replace(/<link rel="preload".*?>\r?\n/g, '')
  .replace(/(?:\.\/)?mark\.svg/g, mark)
  .replace('href="./"', 'href="#title"')
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + css + '</style>')
  .replace(/<script src="\.\/(?:stock|colour-tools|sheet|folio)\.js" defer><\/script>/g, '')
  .replace('</body>', () => '<script type="text/plain" id="font-licenses">' + licences +
    '</script>\n<script>' + js + '</script></body>');

assert(html.includes('<style>') && html.includes('const localPhotos='), 'Check the HTML template');
for (const reference of ["'photos/'", 'src="photos/', 'rel="stylesheet"', 'script src=', 'href="./', 'url(fonts/']) {
  assert(!html.includes(reference), 'Unresolved asset reference ' + reference);
}
const output = 'Folio-Mockup.html';
fs.writeFileSync(path.join(root, output), html);
console.log('Built ' + output + ' with ' + Object.keys(media).length + ' images (' + Buffer.byteLength(html) + ' bytes).');
