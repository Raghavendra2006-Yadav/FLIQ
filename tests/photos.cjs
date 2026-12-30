const assert = require('node:assert/strict'),
  fs = require('node:fs');
module.exports = async function ({ p, out, click, shot, errors }) {
  const wait = (fn) => p.waitForFunction(fn, null, { timeout: 110000 });
  // Distinct JPEGs with different orientations and identifiable numbers.
  const pictures = await p.evaluate(async () => {
    const result = [];
    for (let i = 0; i < 100; i++) {
      const c = bitmap(i % 3 ? 1080 : 1440, i % 3 ? 1440 : 1080),
        g = c.getContext('2d');
      g.drawImage(media[i % 15], 0, 0, c.width, c.height);
      g.fillStyle = '#101018';
      g.fillRect(c.width / 2 - 120, c.height / 2 - 90, 240, 180);
      g.fillStyle = 'white';
      g.font = 'bold 120px DM';
      g.textAlign = 'center';
      g.fillText(num(i), c.width / 2, c.height / 2 + 95);
      result.push(c.toDataURL('image/jpeg', 0.89).split(',')[1]);
      c.width = 1;
    }
    return result;
  });
  const paths = pictures.map((b, i) => {
    const name = out + '/photo-' + i + '.jpg';
    fs.writeFileSync(name, Buffer.from(b, 'base64'));
    return name;
  });
  await click('autoNew');
  await p.locator('#upload').setInputFiles(paths);
  await wait(() => !busy && suggested?.layers.length === 100);
  await shot('batch');
  assert(
    await p.evaluate(
      () => new Set(suggested.layers.map((o) => o.src)).size === 100 && previews.size === 100,
    ),
  );
  const orig = await p.evaluate(() => currentBatch.slice());
  for (const i of [2, 3, 4, 5, 6, 7, 8, 9, 0]) {
    await click('style:' + i);
    assert(
      await p.evaluate(
        () => new Set(suggested.layers.filter((o) => o.kind === 'photo').map((o) => o.src)).size === 100,
      ),
    );
    if (i === 4) await shot('paper');
  }
  console.log('Ten styles preserved 100 distinct pictures');
  await click('order');
  await shot('order');
  await p.locator('#orderGallery button').first().click();
  await p.locator('#orderGallery button').last().click();
  await click('finishOrder');
  await click('style:1');
  await p.locator('#autoCount').evaluate((el) => {
    el.value = 20;
    el.dispatchEvent(new Event('input'));
  });
  await click('autoApply');
  await wait(() => P.n === 20);
  assert.deepEqual(await p.evaluate(() => P.layers.map((o) => o.src)), [
    orig[99],
    ...orig.slice(1, 99),
    orig[0],
  ]);
  console.log(
    'All 100 photos, reordered on 20 slides. Preview max and export source',
    await p.evaluate(async () => [
      Math.max(...uploads.map((id) => Math.max(media[id].width, media[id].height))),
      (await sourceFor(uploads[0])).width,
    ]),
  );
  await p.evaluate(() => save());
  await p.reload();
  await wait(() => ready);
  assert(
    await p.evaluate(
      () => P.layers.length === 100 && P.layers.every((o) => media[o.src]) && previews.size === 100,
    ),
  );
  await click('export');
  await click('download');
  await wait(() => !writing && !dialog.open);
  const files = await p.evaluate(() => bytesOut.map((f) => [f.n, f.s, f.parts[0].slice(0, 4)]));
  assert.equal(files.length, 20);
  assert(
    files.every(
      (f, i) =>
        f[1] > 8000 && f[2] === '/9j/' && f[0].endsWith(String(i + 1).padStart(2, '0') + '.jpg'),
    ),
  );
  console.log(
    'All 20 numbered JPG slides exported',
    files.reduce((sum, f) => sum + f[1], 0),
  );
  await p.evaluate(() => applyTemplate(39));
  assert(await p.evaluate(() => new Set(photos().map((o) => o.src)).size === 100));
  await shot('extended');
  await p.evaluate(() => {
    arrangeDialog(uploads.slice(0, 95));
  });
  await click('extend');
  await p.locator('#upload').setInputFiles(paths.slice(0, 5));
  await wait(() => !busy && currentBatch.length === 100 && suggested?.layers.length === 100);
  await p.locator('#autoCount').evaluate((el) => {
    el.value = 10;
    el.dispatchEvent(new Event('input'));
  });
  await click('autoApply');
  assert(await p.evaluate(() => P.n === 10 && P.layers.length === 100));
  console.log('Template continuation and 95 + 5 import passed. Ten-slide compact layout passed.');
  await p.evaluate(() => saveProject());
  const backup = await p.evaluate(() => ({ bytes: bytesOut[0].s, parts: bytesOut[0].parts.length }));
  const filename = out + '/bulk.fliq';
  for (let j = 0; j < backup.parts; j += 16) {
    const parts = await p.evaluate((i) => bytesOut[0].parts.slice(i, i + 16), j);
    fs.appendFileSync(filename, Buffer.concat(parts.map((s) => Buffer.from(s, 'base64'))));
  }
  assert.equal(fs.statSync(filename).size, backup.bytes);
  const content = JSON.parse(fs.readFileSync(filename, 'utf8'));
  assert.equal(Object.keys(content.photos).length, 100);
  await p.evaluate(() => {
    FliqDevice.reset();
    openNew('Empty');
  });
  await p.locator('#loadfile').setInputFiles(filename);
  await wait(() => P.layers.length === 100 && P.layers.every((o) => media[o.src]));
  console.log('Restored 100 photos from .fliq', backup.bytes);
  assert.equal(errors.length, 0);
};
