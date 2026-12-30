// Optional single-account companion. Run a single process behind a TLS proxy.
const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path');
const { randomUUID, timingSafeEqual } = require('node:crypto');
const publicLayout = require('../dist/layout.js');
function createPublisher(
  env,
  request = fetch,
  sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
) {
  const {
    FLIQ_KEY: key,
    FLIQ_DIR: dir,
    FLIQ_PUBLIC_URL: origin,
    IG_ACCESS_TOKEN: token,
    IG_USER_ID: account,
    META_API_VERSION: version,
  } = env;
  if (
    !dir ||
    !path.isAbsolute(dir) ||
    !key ||
    key.length < 32 ||
    !origin ||
    new URL(origin).origin !== origin ||
    !origin.startsWith('https://')
  )
    throw Error(
      'Set an absolute FLIQ_DIR, HTTPS FLIQ_PUBLIC_URL and a private FLIQ_KEY of 32+ characters.',
    );
  const enabled = !!(token && /^\d+$/.test(account) && /^v\d+\.\d+$/.test(version));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = (n) => path.join(dir, n);
  const read = (n, fallback) =>
    fs.existsSync(file(n)) ? JSON.parse(fs.readFileSync(file(n), 'utf8')) : fallback;
  function write(n, object) {
    fs.writeFileSync(file(n + '.tmp'), JSON.stringify(object), { mode: 0o600 });
    fs.renameSync(file(n + '.tmp'), file(n));
  }
  const jobs = read('jobs.json', []),
    templates = read('templates.json', []);
  const persist = () => write('jobs.json', jobs);
  function clean(job) {
    for (const name of job.names) fs.rmSync(file(name), { force: true });
    job.names = [];
    job.caption = '';
  }
  // Never replay a possibly published request after a process interruption.
  for (const job of jobs)
    if (job.status === 'sending') {
      job.status = 'check Instagram before retrying';
      clean(job);
    }
  persist();
  function matches(input, secret) {
    const a = Buffer.from(input || ''),
      b = Buffer.from('Bearer ' + secret);
    return !!secret && a.length === b.length && timingSafeEqual(a, b);
  }
  async function meta(route, params) {
    const res = await request('https://graph.instagram.com/' + version + '/' + route, {
      method: params ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token },
      body: params ? new URLSearchParams(params) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
    });
    if (!res.ok) throw Error('Instagram rejected request');
    return res.json();
  }
  async function container(params) {
    const { id } = await meta(account + '/media', params);
    if (!/^\d+$/.test(id)) throw Error();
    for (let i = 0; i < 36; i++) {
      const { status_code } = await meta(id + '?fields=status_code');
      if (status_code === 'FINISHED') return id;
      if (status_code !== 'IN_PROGRESS') throw Error();
      await sleep(5000);
    }
    throw Error('Container timeout');
  }
  async function runDue() {
    if (!enabled) return;
    const j = jobs.find((v) => v.status === 'queued' && v.when <= Date.now());
    if (!j) return;
    j.status = 'sending';
    persist();
    try {
      if (j.account !== account || Date.now() - j.when > 3600000) {
        j.status = 'expired';
        return;
      }
      const children = [];
      for (const name of j.names) {
        children.push(
          await container({
            image_url: origin + '/fliq/v1/media/' + name,
            ...(j.names.length === 1 ? { caption: j.caption } : { is_carousel_item: 'true' }),
          }),
        );
      }
      const creation_id =
        children.length === 1
          ? children[0]
          : await container({
              media_type: 'CAROUSEL',
              children: children.join(','),
              caption: j.caption,
            });
      j.status = 'check Instagram before retrying';
      const result = await meta(account + '/media_publish', { creation_id });
      if (result.id) j.status = 'published';
    } catch {
      if (j.status === 'sending') j.status = 'failed';
    } finally {
      clean(j);
      persist();
    }
  }
  const server = http.createServer(async (req, res) => {
    const method = req.method,
      route = req.url,
      base = '/fliq/v1/';
    const send = (status, data = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (
      ['https://appassets.androidplatform.net', env.FLIQ_WEB_ORIGIN, origin]
        .filter(Boolean)
        .includes(req.headers.origin)
    ) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    }
    if (method === 'OPTIONS') return send(204);
    const owner = matches(req.headers.authorization, key),
      writer =
        owner || (env.GALLERY_KEY?.length >= 32 && matches(req.headers.authorization, env.GALLERY_KEY));
    try {
      if (method === 'GET' && route.startsWith(base + 'media/')) {
        const name = route.slice((base + 'media/').length);
        if (
          !/^[a-f0-9-]{36}\.jpg$/.test(name) ||
          !jobs.some((j) => j.status === 'sending' && j.names.includes(name))
        )
          return send(404);
        const bytes = fs.readFileSync(file(name));
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Content-Length': bytes.length,
          'Cache-Control': 'no-store',
        });
        return res.end(bytes);
      }
      if (req.headers.authorization && !writer) return send(401);
      if (method === 'GET' && route === base + 'status')
        return send(200, { fliq: 1, writer: !!writer, account: owner && enabled ? account : '' });
      if (method === 'GET' && route === base + 'templates') return send(200, { templates });
      if (!writer) return send(401);
      if (method === 'POST' && route === base + 'templates') {
        const item = await body(req, 500000);
        templates.unshift(publicLayout(item, item.name));
        templates.length = Math.min(50, templates.length);
        write('templates.json', templates);
        return send(201);
      }
      if (!owner || !enabled) return send(403);
      if (method === 'GET' && route === base + 'jobs')
        return send(200, { jobs: jobs.map(({ id, status, when }) => ({ id, status, when })) });
      if (method === 'DELETE' && route.startsWith(base + 'jobs/')) {
        const j = jobs.find((v) => base + 'jobs/' + v.id === route && v.status === 'queued');
        if (!j) return send(409);
        j.status = 'cancelled';
        clean(j);
        persist();
        return send(200);
      }
      if (method === 'POST' && route === base + 'jobs') {
        const { slides, caption, when, account: target } = await body(req, 41000000);
        if (
          target !== account ||
          typeof caption !== 'string' ||
          caption.length > 2200 ||
          !Number.isSafeInteger(when) ||
          when <= Date.now() ||
          when > Date.now() + 366 * 864e5 ||
          !Array.isArray(slides) ||
          !slides.length ||
          slides.length > 20 ||
          slides.some((s) => typeof s !== 'string' || !s.startsWith('/9j/') || s.length > 10000000)
        )
          return send(400);
        const job = { id: randomUUID(), names: [], caption, when, account, status: 'queued' };
        try {
          for (const slide of slides) {
            const name = randomUUID() + '.jpg';
            job.names.push(name);
            fs.writeFileSync(file(name), Buffer.from(slide, 'base64'), { mode: 0o600 });
          }
          jobs.unshift(job);
          persist();
        } catch (e) {
          if (jobs[0] === job) jobs.shift();
          clean(job);
          throw e;
        }
        return send(201, { id: job.id });
      }
      return send(404);
    } catch (e) {
      return send(e.code === 'LIMIT' ? 413 : 400);
    }
  });
  return { server, runDue };
}
async function body(req, max) {
  let size = 0;
  const list = [];
  for await (const part of req) {
    size += part.length;
    if (size > max) throw Object.assign(Error(), { code: 'LIMIT' });
    list.push(part);
  }
  return JSON.parse(Buffer.concat(list).toString());
}
if (require.main === module) {
  const { server, runDue } = createPublisher(process.env);
  server.listen(Number(process.env.PORT || 8787), '127.0.0.1');
  async function poll() {
    try {
      await runDue();
    } finally {
      setTimeout(poll, 10000);
    }
  }
  poll();
}
module.exports = { createPublisher };
