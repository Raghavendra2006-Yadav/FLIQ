// Runs in tests/studio.cjs with an isolated test page and the export bridge.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
module.exports = async function ({ p, out, click, files, shot, errors }) {
  const wait = (fn) => p.waitForFunction(fn, null, { timeout: 32000 });
  await click('dismiss');
  const results = await p.evaluate(async () => {
    const tags = await tagsFor(media[0]),
      faces = await facePoints(media[6]),
      sample = media[6],
      masks = await portraitMasks(sample);
    const outputs = [];
    for (let id = 14; id < 20; id++) {
      const c = fxRender(sample, { id, masks, faces, amount: 89, color: '#f49d70' });
      outputs.push(c.toDataURL().length);
    }
    return { theme: pickTheme(tags)[1], faces: faces.length, outputs };
  });
  console.log(results);
  assert.equal(results.theme, 'Salt water');
  assert(results.faces > 0);
  assert.equal(new Set(results.outputs).size, 6);
  await p.evaluate(() => suggestTemplate([0, 2, 3, 4]));
  await shot('concept');
  await p.locator('#caption').fill('Coastline');
  await click('useConcept');
  assert(await p.evaluate(() => P.name === 'Coastline' && P.n === 3));
  await click('Background');
  await click('wash:0');
  await click('radial');
  assert(await p.evaluate(() => P.radial && P.tone));
  await click('Elements');
  await click('texture:0');
  assert(await p.evaluate(() => get().shape === 'Overlay'));
  await p.evaluate(() => {
    act('myLayouts');
  });
  await click('keepLayout');
  await p.waitForSelector('#customDesigns canvas');
  await click('dismiss');
  await click('studio');
  await click('brandKit');
  await p.locator('#kitName').fill('FLIQ Magazine');
  await shot('kit');
  await click('applyKit');
  assert(
    await p.evaluate(
      () =>
        P.layers.some((o) => o.kind === 'text' && o.font === 8) &&
        getLocal('kits', [])[0].name === 'FLIQ Magazine',
    ),
  );
  await click('studio');
  await click('review');
  await p.locator('#note').fill('Increase exposure');
  await click('comment');
  await click('resolve:0');
  await click('sendReview');
  await wait(() => !writing && bytesOut.some((x) => x.n.endsWith('.fliq')));
  await files();
  assert(await p.evaluate(() => window.shared && P.notes[0].done));
  await p.evaluate(() => openNew('Empty'));
  await p.locator('#loadfile').setInputFiles(out + '/Coastline.fliq');
  await wait(() => P.name === 'Coastline' && P.notes[0].done);
  console.log('Review, overlays, templates and brand kit passed');
  await p.evaluate(() => {
    openNew('Portrait');
    add(photo(6, 0, 0, 1000, 1250));
  });
  const touch = await p.context().newCDPSession(p);
  const box = await p.locator('#board canvas').first().boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const pinch = (type, dx) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: dx
        ? [
            { x: x - dx, y, id: 1 },
            { x: x + dx, y, id: 2 },
          ]
        : [],
    });
  await pinch('touchStart', 36);
  await pinch('touchMove', 70);
  await pinch('touchEnd', 0);
  assert(await p.evaluate(() => get().zoom > 165));
  console.log('Two-finger crop passed');
  await click('effects');
  await click('fx:14');
  await wait(() => !document.querySelector('[data-act=fxApply]').disabled);
  await shot('gems');
  await click('dismiss');
  await click('Edit');
  await click('typeAI');
  await wait(() => !busy);
  assert(await p.evaluate(() => P.layers.length === 3 && get().kind === 'text'));
  await click('collapse');
  await shot('title');
  await click('undo');
  await p.evaluate(() => {
    sel = P.layers[0].id;
    quick();
  });
  await click('Edit');
  await click('sepAI');
  await wait(() => !busy);
  assert(
    await p.evaluate(() => P.layers.length === 2 && P.layers.every((l) => typeof l.src === 'string')),
  );
  await shot('split');
  await click('collapse');
  await click('export');
  await click('instagram');
  await wait(() => !writing);
  assert.equal(await p.evaluate(() => window.target), 'instagram');
  console.log('Split layers, text behind, face gems and social action passed');
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=2',
    '-y',
    out + '/signal.wav',
  ]);
  await click('export');
  await click('movie');
  await p.locator('#sound').selectOption('file');
  await p.locator('#musicFile').setInputFiles(out + '/signal.wav');
  await p.locator('#length').evaluate((e) => (e.value = 1));
  await shot('sound');
  await click('record');
  await wait(() => !encoding);
  console.log(
    'Audio result',
    await p.evaluate(() => [dialog.open, document.querySelector('#movieStatus').textContent]),
  );
  await files();
  const name = await p.evaluate(() => bytesOut[0]?.n);
  const streams = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_name,codec_type,duration',
      '-of',
      'json',
      out + '/' + name,
    ]),
  ).streams;
  console.log('Streams', streams);
  assert(streams.some((x) => x.codec_type === 'audio'));
  assert(streams.some((x) => x.codec_type === 'video'));
  assert.equal(errors.length, 0);
};
