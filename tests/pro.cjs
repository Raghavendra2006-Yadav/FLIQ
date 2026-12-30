const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
module.exports = async function ({ p, click, shot, files, out, errors }) {
  const wait = (fn) => p.waitForFunction(fn, null, { timeout: 60000 });
  await click('dismiss');
  await p.evaluate(() => {
    openNew('Pro test');
    add(photo(6, 0, 0, 1000, 1250));
  });
  await click('Edit');
  await click('stickerIdeas');
  await wait(() => document.querySelectorAll('#sceneStickers button').length > 5);
  await click('dismiss');
  await click('objectLab');
  await p.locator('#objectImage canvas').click();
  await wait(() => document.querySelector('#objectNote').textContent.includes('another object'));
  await shot('selection');
  await click('fillHole');
  await shot('fill');
  await click('makeDecal');
  await click('saveObject');
  await wait(() => !busy && !dialog.open);
  assert(await p.evaluate(() => get().role === 'Sticker'));
  await click('undo');
  await p.evaluate(() => {
    sel = P.layers[0].id;
    quick();
  });
  await click('Edit');
  await click('faceFrame');
  await wait(() => !busy);
  await click('autoOne');
  await wait(() => !busy);
  assert(await p.evaluate(() => insights.get(6).faces.length === 1 && get().light > 0));
  await click('shift:right');
  await click('bringFront');
  await click('collapse');
  await p.evaluate(() => scanShots([6, 6, 0, 2, 3, 8, 9], 'dupes'));
  await shot('contact');
  assert.equal(await p.locator('#contact .keep').count(), 6);
  for (const mode of ['recap', 'poster', 'travel', 'arrange']) {
    await p.selectOption('#storyMode', mode);
    await click('compose');
    await wait(() => document.querySelector('#storyPreview canvas'));
    await shot(mode);
    await click('storyBack');
  }
  await click('dismiss');
  await p.evaluate(() => {
    openNew('Large');
  });
  const jpeg = await p.evaluate(() => {
    const c = bitmap(3072, 2048);
    c.getContext('2d').drawImage(media[0], 0, 0, 3072, 2048);
    return c.toDataURL('image/jpeg').split(',')[1];
  });
  await click('Photos');
  const grip = p.locator('#samples .dropGrip').first();
  await grip.scrollIntoViewIfNeeded();
  const rect = await grip.boundingBox(),
    center = await p.evaluate(() => {
      const r = board.getBoundingClientRect();
      return [r.left + sw * 0.5, r.top + sh * 0.5];
    });
  await p.mouse.move(rect.x + 10, rect.y + 10);
  await p.mouse.down();
  await p.mouse.move(...center, { steps: 12 });
  await p.mouse.up();
  assert.equal(await p.evaluate(() => P.layers.length), 1);
  await p.evaluate(() => openNew('Large'));
  await click('fill');
  await p
    .locator('#upload')
    .setInputFiles({ name: 'large.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') });
  await wait(() => !busy && P.layers.length === 1);
  for (const [size, width, height] of [
    ['native', 3072, 2048],
    ['uhd', 3072, 3840],
    ['large', 2160, 2700],
  ]) {
    await click('export');
    await p.selectOption('#resolution', size);
    await click('download');
    await wait(() => !writing && !dialog.open);
    const dims = await p.evaluate(async () => {
      const blob = new Blob(
        bytesOut[0].parts.map((part) => Uint8Array.from(atob(part), (v) => v.charCodeAt(0))),
      );
      const b = await createImageBitmap(blob);
      return [b.width, b.height];
    });
    console.log(size, dims);
    assert.deepEqual(dims, [width, height]);
  }
  await click('export');
  await click('planner');
  await p.fill('#postText', 'Test caption');
  await click('draftPost');
  await click('addEvent');
  assert(await p.evaluate(() => eventDraft[0] === P.caption && eventDraft[1] > Date.now()));
  await shot('plan');
  const requests = [];
  await p.route('https://testing.invalid/fliq/v1/**', async (route) => {
    const r = route.request(),
      key = new URL(r.url()).pathname.split('/').pop();
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'Authorization,Content-Type',
    };
    if (r.method() === 'POST') requests.push(r.postDataJSON());
    await route.fulfill({
      headers,
      json: key === 'status' ? { fliq: 1, writer: true, account: '123' } : { jobs: [] },
    });
  });
  await p.locator('summary').click();
  await p.fill('#originBox', 'https://testing.invalid');
  await p.fill('#linkKey', 'test-key');
  await click('linkStudio');
  p.once('dialog', (d) => d.accept());
  await Promise.all([
    p.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/jobs')),
    p.getByText('Schedule on Instagram', { exact: false }).click(),
  ]);
  assert.equal(requests[0].slides.length, 1);
  assert.equal(requests[0].caption, 'Test caption');
  await click('dismiss');
  await click('export');
  await click('share');
  await wait(() => !writing && !dialog.open);
  assert.equal(await p.evaluate(() => mockCaption), 'Test caption');
  await p.evaluate(() => {
    studioLink = null;
    P.layers.push(words('Personal', 500, 600, 400, 60));
  });
  await click('Templates');
  await click('exchange');
  await click('layoutFile');
  await wait(() => bytesOut.length && bytesOut[0].n === 'FLIQ-layout.fliq');
  const bytes = await p.evaluate(() => bytesOut[0].parts.map((x) => atob(x)).join(''));
  assert(!bytes.includes('Test caption') && !bytes.includes('Personal'));
  assert.equal(JSON.parse(bytes).project.layers[0].src, 0);
  const pickFile = p.waitForEvent('filechooser');
  await click('installLayout');
  await (
    await pickFile
  ).setFiles({
    name: 'My.fliq',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(bytes, 'binary'),
  });
  await wait(() => document.querySelector('#customDesigns canvas'));
  await click('dismiss');
  console.log(
    'Planner, reminder, mock publishing, caption sharing and sanitized layout round trip passed',
  );
  await click('Text');
  const chooser = p.waitForEvent('filechooser');
  await click('importFont');
  await (await chooser).setFiles(path.join(__dirname, '../dist/fonts/BebasNeue_400Regular.ttf'));
  await wait(() => fonts.length === 21);
  await click('collapse');
  await p.evaluate(() => {
    for (let i = 0; i < 90; i++) {
      P.name = 'Change ' + i;
      commit();
    }
    for (let i = 0; i < 80; i++) undo(false);
  });
  assert.equal(await p.evaluate(() => P.name), 'Change 9');
  await p.evaluate(() => save());
  await p.reload();
  await wait(() => ready);
  assert(await p.evaluate(() => fonts.length === 21 && revisions.length === 10));
  console.log('Face, sticker, memory tools, high resolution, local fonts and history passed');
  assert.equal(errors.length, 0);
};
