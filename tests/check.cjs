const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = (file) => fs.readFileSync(__dirname + '/../dist/' + file, 'utf8');

for (const file of fs.readdirSync(__dirname + '/../dist').filter((f) => f.endsWith('.js')))
  new vm.Script(read(file));
const { covers, design, heights } = vm.runInNewContext(
  read('art.js') + '\n' + read('collections.js') + '\n;({ covers, design, heights })',
);
assert.equal(covers.length, 1011);
assert.equal(new Set(covers.map((c) => c[0])).size, covers.length);
for (const [i, cover] of covers.entries()) {
  for (const ratio of heights.keys()) {
    const p = design(i, ratio);
    assert.equal(p.ratio, ratio);
    assert.equal(p.n, 3);
    assert.equal(new Set(p.layers.map((o) => o.id)).size, p.layers.length);
    for (const o of p.layers) {
      assert.ok(o.w > 0 && o.h > 0);
      assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y));
      if (o.kind === 'photo') assert.ok(o.src >= 0 && o.src < 15);
    }
    assert.ok(
      p.layers.some((o) => o.kind === 'photo'),
      cover[0],
    );
  }
}

const code = read('app.js');
const { crc32, zip } = vm.runInNewContext(
  code.slice(code.indexOf('function crc32'), code.indexOf('async function exportFiles')) +
    ';({crc32, zip})',
  { TextEncoder, Blob },
);
assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
(async () => {
  const files = [1, 2, 3].map((i) => new File(['image' + i], 'slide-' + i + '.jpg'));
  const data = Buffer.from(await (await zip(files)).arrayBuffer());
  assert.equal(data.readUInt32LE(0), 0x04034b50);
  assert.equal(data.readUInt32LE(data.length - 22), 0x06054b50);
  assert.equal(data.readUInt16LE(data.length - 12), files.length);
  assert.equal(data.readUInt32LE(data.readUInt32LE(data.length - 6)), 0x02014b50);
  console.log('OK: 1011 templates x 6 ratios, JavaScript syntax and ZIP structure.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

// Every valid number of slides for a selection size must give a complete,
// ordered, bounded layout, including a full 100-photo batch.
const { media, arrangePhotos } = vm.runInNewContext(
  read('art.js') +
    '\n' +
    read('collections.js') +
    '\n' +
    read('arrange.js').split('function paperTone')[0] +
    ';({media,arrangePhotos})',
);
const ids = Array.from({ length: 100 }, (_, i) => i);
for (const id of ids) media[id] = { width: 400 + id * 40, height: 1500 - id * 12 };
let tested = 0;
for (let n = 1; n <= 100; n++) {
  for (let j = Math.ceil(n / 10); j <= Math.min(20, n); j++) {
    const photos = ids.slice(0, n);
    const p = arrangePhotos(photos, j, j % 6, n % 2 ? 60 : 0, '#fffaf1');
    assert.deepEqual(
      Array.from(p.layers, (o) => o.src),
      photos,
    );
    assert.equal(new Set(p.layers.map((o) => Math.floor(o.x / 1000))).size, j);
    for (const o of p.layers) {
      assert.ok(
        o.w > 0 &&
          o.h > 0 &&
          o.x >= 0 &&
          o.x + o.w <= j * 1000 + 0.001 &&
          o.y >= 0 &&
          o.y + o.h <= 1250.001,
      );
    }
    tested++;
  }
}
console.log('OK: ' + tested + ' photo count / slide count combinations.');
