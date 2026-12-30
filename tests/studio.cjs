// Browser integration test against Android's staged assets with a mock native bridge.
// Requires Playwright, Chromium with H.264 support and ffmpeg.
const { chromium } = require('playwright');
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path'),
  http = require('node:http');
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'fliq-test-'));
const root = path.join(__dirname, '../android/out/assets');
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
};
const csp =
  "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob: https:; media-src blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' blob:; img-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-src 'none'";
const server = http.createServer((req, res) => {
  const f = path.join(root, req.url === '/' ? 'index.html' : req.url);
  if (!f.startsWith(root + path.sep) || !fs.statSync(f, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    'Content-Security-Policy': csp,
    'Cache-Control': 'no-store',
    'Content-Type': mime[path.extname(f)] || 'application/octet-stream',
  });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  console.log('Temporary outputs', out);
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=480x360:rate=24',
    '-t',
    '2',
    '-c:v',
    'libx264',
    path.join(out, 'clip.mp4'),
  ]);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    args: ['--enable-unsafe-swiftshader', '--allow-loopback-in-peer-connection'],
  });

  try {
    let p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    });
    p.setDefaultTimeout(12500);
    let errors = [];
    p.on('console', (m) => {
      if (m.type() === 'error') console.log('Console', m.text().slice(0, 300));
    });
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log('Page', e.message);
    });
    await p.addInitScript(() => {
      window.bytesOut = [];
      let current;
      window.FliqDevice = {
        begin(n, m, s) {
          current = { n, m, s, parts: [] };
          return true;
        },
        chunk(s) {
          current.parts.push(s);
          return true;
        },
        finish() {
          bytesOut.push(current);
          return true;
        },
        abort() {},
        reset() {
          bytesOut.length = 0;
        },
        reminder(text,time){window.eventDraft=[text,time]},
        setCaption(text){window.mockCaption=text},
        social(id) {
          window.target = id;
          return true;
        },
        share() {
          window.shared = true;
          return true;
        },
      };
    });
    const click = (a) =>
        p
          .locator(
            'dialog[open] [data-act="' +
              a +
              '"]:visible, body:not(:has(dialog[open])) [data-act="' +
              a +
              '"]:visible',
          )
          .first()
          .click(),
      shot = async (name) => p.screenshot({ path: out + '/' + name + '.png' });
    const files = async () => {
      const results = await p.evaluate(() => bytesOut);
      for (const f of results) {
        const x = Buffer.concat(f.parts.map((s) => Buffer.from(s, 'base64')));
        assert.equal(x.length, f.s);
        fs.writeFileSync(out + '/' + f.n, x);
      }
      console.log(results.map((f) => f.n + ' ' + f.s).join(' '));
    };
    await p.goto('http://127.0.0.1:' + server.address().port + '/');
    await p.waitForFunction(() => ready);
    await shot('home');
    if(process.env.PRO_TEST)return await require("./pro.cjs")({p,click,shot,files,out,errors});
    if (process.env.PHOTO_TEST)
      return await require('./photos.cjs')({ p, out, click, shot, files, errors });
    if (process.env.LIVE_TEST)
      return await require('./live.cjs')({ p, out, click, shot, files, errors });
    if (process.env.CREATIVE_TEST)
      return await require('./creative.cjs')({ p, out, click, shot, files, errors });
    await click('dismiss');
    await shot('start');
    await click('Templates');
    await click('cat:Wedding');
    await shot('templates');
    await click('template:39');
    await click('undo');
    console.log('Templates:', await p.evaluate(() => covers.length));
    console.log('Ready', await p.evaluate(() => [P.name, !!window.FliqDevice, typeof VideoEncoder]));
    await p.evaluate(() => {
      effects(P.layers.find((o) => o.src === 2));
    });
    await click('fx:0');
    await p.waitForFunction(
      () =>
        document.querySelector('#fxMessage').textContent.includes('Check fine') ||
        document.querySelector('#fxMessage').textContent.includes('unavailable'),
      {},
      { timeout: 20000 },
    );
    await shot('ai');
    assert(
      await p.evaluate(() =>
        [...document.querySelectorAll('.fxList button')].every((b) => b.clientWidth >= b.scrollWidth),
      ),
    );
    assert(
      await p.evaluate(() => {
        const c = effectSession.result;
        const a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        return a.some((v, i) => i % 4 === 3 && v === 0) && a.some((v, i) => i % 4 === 3 && v === 255);
      }),
    );
    await click('fxDownload');
    await p.waitForFunction(() => !busy);
    await files();
    console.log(await p.locator('#fxMessage').innerText());
    const sizes = await p.evaluate(async () => {
      let a = media[6],
        masks = await portraitMasks(a),
        r = [];
      for (let id = 0; id < 14; id++) {
        let c = fxRender(a, { id, masks, color: '#de5641', amount: 81 });
        r.push(c.toDataURL().length);
      }
      return r;
    });
    assert.equal(new Set(sizes).size, 14);
    await click('fxDuplicate');
    await p.waitForFunction(() => !dialog.open);
    await click('clear');
    await click('export');
    await click('download');
    await p.waitForFunction(() => !dialog.open);
    await files();
    await p.evaluate(() => feedGrid(1));
    await shot('grid');
    await click('feedExport');
    await p.waitForFunction(() => !dialog.open);
    await files();
    await click('file');
    await click('projects');
    await click('bookmark');
    await p.waitForSelector('[data-act="restore:0"]');
    await click('dismiss');
    await p.reload();
    await p.waitForFunction(() => ready);
    console.log(
      'Restored',
      await p.evaluate(() => [P.name, uploads.length, P.layers.length, media[uploads[0]]?.width]),
    );
    await click('Photos');
    await click('addClip');
    await p.locator('#clipFile').setInputFiles(out + '/clip.mp4');
    await p.waitForFunction(() => !busy && clipLayers().length === 1);
    console.log('Video', await p.evaluate(() => [clipLayers().length, $('#toast').textContent]));
    await shot('video');
    await click('export');
    await click('movie');
    await p.locator('#length').evaluate((e) => (e.value = 1));
    await click('shareMovie');
    await p.waitForFunction(() => !encoding, {}, { timeout: 60000 });
    console.log(
      'Movie finished',
      await p.evaluate(() => [dialog.open, $('#movieStatus')?.textContent]),
    );
    await files();
    console.log('Errors', errors);
    assert(!errors.length);
    assert(
      await p.evaluate(
        () => window.shared && clipLayers().length && bytesOut.some((b) => b.m === 'video/mp4'),
      ),
    );
    await p.evaluate(async () => {
      FliqDevice.reset();
      await saveProject();
    });
    await files();
    const backup = await p.evaluate(() => bytesOut[0].n);
    await p.evaluate(() => openNew('Empty'));
    await p.locator('#loadfile').setInputFiles(out + '/' + backup);
    await p.waitForFunction(() => P.name === 'Amalfi Summer' && clipLayers().length === 1);
    assert(
      await p.evaluate(() =>
        P.layers.some(
          (o) =>
            o.kind === 'photo' &&
            String(o.src).startsWith('u') &&
            !isClip(o.src) &&
            media[o.src]?.width,
        ),
      ),
    );
    await p.reload();
    await p.waitForFunction(() => ready && clipLayers().length === 1);
    console.log('Restored MP4 and cutout from backup and reloaded draft');
    await p.evaluate(() => checkDevice());
    console.log(await p.locator('#checkResult').innerText());
    assert((await p.locator('#checkResult').innerText()).startsWith('4 of 4'));
    await click('dismiss');
    await p.evaluate(async () => {
      const o = P.layers.find((o) => o.src === 2);
      o.px = 98;
      await smartCrop(o);
      if (o.px === 98) throw Error('Smart crop unchanged');
    });
    assert(!errors.length);
    await click('studio');
    await click('autoNew');
    await p
      .locator('#upload')
      .setInputFiles(
        ['-01.jpg', '-02.jpg', '-03.jpg', '-grid-01.jpg', '-grid-02.jpg'].map(
          (s) => out + '/Amalfi Summer' + s,
        ),
      );
    await p.waitForSelector('#autoPreview canvas');
    await shot('auto');
    await click('autoApply');
    assert(
      await p.evaluate(
        () => P.n === 3 && P.layers.length === 5 && new Set(P.layers.map((l) => l.src)).size === 5,
      ),
    );
    console.log('Auto layout: 5 photos, 3 slides.');
    await p.setViewportSize({ width: 340, height: 680 });
    await p.evaluate(() => {
      sel = P.layers[0].id;
      quick();
      selection();
    });
    await shot('narrow');
    await click('effects');
    await click('fx:3');
    await p.waitForFunction(
      () =>
        !document.querySelector('[data-act=fxApply]').disabled ||
        document.querySelector('#fxMessage').textContent.startsWith('No '),
    );
    await shot('tint');
    await click('dismiss');
    await p.evaluate(() => {
      arrangeDialog([2, 3, 4, 5, 6, 7]);
    });
    await click('autoApply');
    await click('export');
    await click('movie');
    await p.evaluate(() => {
      document.querySelector('#length').value = '1';
      Object.defineProperty(window, 'VideoEncoder', { value: undefined, configurable: true });
    });
    await click('record');
    await p.waitForFunction(() => !encoding, {}, { timeout: 60000 });
    console.log(
      'Recorder',
      await p.evaluate(() => [
        dialog.open,
        document.querySelector('#movieStatus')?.textContent,
        bytesOut.map((f) => [f.m, f.s]),
      ]),
    );
    await files();
    assert(await p.evaluate(() => bytesOut.some((f) => f.m.startsWith('video/') && f.s > 1000)));
    console.log('MediaRecorder fallback passed');
    assert(!errors.length);
  } finally {
    await browser.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
