const { createPublisher } = require('../server/publisher.cjs');
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fliq-jobs-'));
  const settings = {
    FLIQ_DIR: dir,
    FLIQ_KEY: 'X'.repeat(32),
    GALLERY_KEY: 'Y'.repeat(32),
    FLIQ_PUBLIC_URL: 'https://example.invalid',
    IG_ACCESS_TOKEN: 'test-only',
    IG_USER_ID: '123',
    META_API_VERSION: 'v24.0',
  };
  const calls = [],
    media = [];
  let address;
  const meta = async (url, opt) => {
    calls.push([url, Object.fromEntries(opt.body || [])]);
    const u = opt.body?.get('image_url');
    if (u) {
      media.push(new URL(u).pathname);
      assert.equal((await fetch(address + media.at(-1))).status, 200);
    }
    return Response.json(
      opt.method === 'GET' ? { status_code: 'FINISHED' } : { id: String(calls.length) },
    );
  };
  const { server, runDue } = createPublisher(settings, meta);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  address = 'http://127.0.0.1:' + server.address().port;
  const call = (route, body, key = settings.FLIQ_KEY, method = body ? 'POST' : 'GET') =>
    fetch(address + '/fliq/v1/' + route, {
      method,
      headers: key ? { Authorization: 'Bearer ' + key } : {},
      body: JSON.stringify(body),
    });
  try {
    assert.equal((await call('jobs', undefined, '')).status, 401);
    assert.equal((await call('jobs', undefined, settings.GALLERY_KEY)).status, 403);
    const layer = { x: 0, y: 0, w: 200, h: 300, angle: 0, alpha: 100 };
    const raw = {
      name: 'New',
      n: 1,
      bg: '#123456',
      ratio: 0,
      notes: ['private'],
      caption: 'private',
      layers: [
        { ...layer, kind: 'photo', src: 'private' },
        { ...layer, kind: 'text', text: 'private' },
      ],
    };
    assert.equal((await call('templates', raw, settings.GALLERY_KEY)).status, 201);
    const all = await (await call('templates', undefined, '')).json();
    assert(!JSON.stringify(all).includes('private'));
    assert.equal(all.templates[0].layers[0].src, 0);
    const job = {
      account: '123',
      when: Date.now() + 800,
      caption: 'hello',
      slides: ['/9j/2Q==', '/9j/2Q=='],
    };
    assert.equal((await call('jobs', { ...job, account: '456' })).status, 400);
    const first = await (await call('jobs', job)).json();
    assert.equal((await call('jobs/' + first.id, undefined, settings.FLIQ_KEY, 'DELETE')).status, 200);
    assert.equal((await call('jobs', job)).status, 201);
    await runDue();
    assert.equal(calls.length, 0);
    await new Promise((done) => setTimeout(done, 880));
    await runDue();
    await runDue();
    assert.deepEqual(calls[4][1], { media_type: 'CAROUSEL', children: '1,3', caption: 'hello' });
    assert.equal(calls.filter(([url]) => url.endsWith('media_publish')).length, 1);
    assert.deepEqual(
      (await (await call('jobs')).json()).jobs.map((j) => j.status),
      ['published', 'cancelled'],
    );
    assert.equal((await fetch(address + media[0])).status, 404);
    assert(!fs.readdirSync(dir).some((f) => f.endsWith('.jpg')));
    console.log(
      'Template privacy, gallery, authorization, cancellation, scheduling, mock Instagram publish and cleanup passed.',
    );
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
