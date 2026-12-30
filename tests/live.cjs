const assert = require('node:assert/strict');
module.exports = async function ({ p, errors, shot }) {
  const other = await p
    .context()
    .browser()
    .newPage({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true });
  other.on('pageerror', (e) => errors.push(e.message));
  try {
    other.on('console', (m) => console.log(m.text().slice(0, 135)));
    await other.goto(p.url());
    await other.waitForFunction(() => ready);
    for (const tab of [p, other])
      await tab.evaluate(() => {
        dialog.close();
        pairing();
      });
    if (process.env.TEST_SYNC_ONLY) {
      // Explicit protocol-only test for runners without any network interfaces.
      for (const [i, tab] of [p, other].entries()) {
        await tab.evaluate(async (host) => {
          dialog.close();
          window.packets = [];
          link = {
            prev: peerData(),
            key: await sessionKey(),
            struct: projectStructure(),
            clock: 0,
            versions: new Map(),
            queue: [],
            host,
            pc: { close() {} },
            channel: {
              send(data) {
                packets.push(data);
              },
              close() {
                packets.push(null);
              },
            },
          };
        }, i === 0);
      }
      const keys = await Promise.all([p, other].map((t) => t.evaluate(() => link.key)));
      assert.equal(keys[0], keys[1]);
      for (const tab of [p, other])
        await tab.evaluate(() => receiveEdit(link, JSON.stringify({ key: link.key })));
    } else {
      await p.evaluate(() => startPeer(true));
      if (!(await p.locator('#localCode').count()))
        throw Error(await p.locator('#peerStatus').innerText());
      const invite = await p.locator('#localCode').inputValue();
      await other.locator('#remoteCode').fill(invite);
      await other.evaluate(() => startPeer(false));
      await p.locator('#remoteCode').fill(await other.locator('#localCode').inputValue());
      await p.locator('[data-act=finishPeer]').click();
      await Promise.all(
        [p, other].map((t) => t.waitForFunction(() => link?.active, null, { timeout: 18000 })),
      );
    }
    async function deliver(from, to) {
      if (!process.env.TEST_SYNC_ONLY) return;
      for (const packet of await from.evaluate(() => packets.splice(0)))
        await to.evaluate((s) => (s === null ? endSession() : receiveEdit(link, s)), packet);
    }
    await p.evaluate(() => {
      P.layers[0].x = 54;
      P.layers.find((o) => o.kind === 'text').text = 'Shared edit';
      commit();
    });
    await deliver(p, other);
    await other.waitForFunction(
      () => P.layers[0].x === 54 && P.layers.some((o) => o.text === 'Shared edit'),
    );
    await other.evaluate(() => {
      P.notes = [{ text: 'Revision', by: 'Editor', page: 0, done: false }];
      P.bg = '#653132';
      commit();
    });
    await deliver(other, p);
    await p.waitForFunction(() => P.notes?.[0].text === 'Revision' && P.bg === '#653132');
    await shot('live');
    await other.evaluate(() => {
      P.layers.push(words('different', 500, 300, 200, 100));
      commit();
    });
    await deliver(other, p);
    await p.waitForFunction(() => !link);
    assert(!errors.length);
    console.log(
      process.env.TEST_SYNC_ONLY
        ? 'PASS sync protocol only (test transport)'
        : 'PASS live peer negotiation and sync',
    );
  } finally {
    await other.close();
  }
};
