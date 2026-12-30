// Keep a reduced preview for big selections. Reopen only the source files
// crossing the current export slide rather than holding 100 full-size bitmaps.
const photoLimit = 100,
  previews = new Set();
let currentBatch = [],
  retryBatch = null;
async function ingest(file, large, compact) {
  const id = 'u' + crypto.randomUUID(),
    src = URL.createObjectURL(file);
  let im, c;
  try {
    im = await loadImage(src);
    if (!im.naturalWidth) throw Error('Empty picture');
    c = scaledImage(im, large ? 2048 : 2800);
    const origW = im.width,
      origH = im.height;
    im.removeAttribute('src');
    const blob = await imageBlob(
      c,
      /^image\/(png|webp)$/.test(file.type) ? 'image/png' : 'image/jpeg',
      0.955,
    );
    await data('put', id, blob);
    await rememberSource(id, file, origW, origH);
    if (large && Math.max(c.width, c.height) > (compact ? 380 : 512)) {
      media[id] = scaledImage(c, compact ? 380 : 512);
      await cachePreview(id);
      previews.add(id);
      c.width = 1;
    } else media[id] = c;
    return id;
  } finally {
    if (im) im.removeAttribute('src');
    URL.revokeObjectURL(src);
  }
}
async function sourceFor(id) {
  if (!previews.has(id)) return media[id];
  const blob = await data('get', id);
  if (!blob) throw Error('Missing original. Replace this photo.');
  const url = URL.createObjectURL(blob);
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function renderPhotoExport(index, count = 1) {
  if ($('#resolution')?.value === 'native') return nativePhoto();
  const [width, height] = exportSize();
  if (count * width > 16384 || count * width * height > 36000000)
    throw Error('Use individual slides for large exports.');
  const c = bitmap(count * width, height),
    ctx = c.getContext('2d');
  ctx.setTransform(width / 1000, 0, 0, height / H(P), -index * width, 0);
  ctx.imageSmoothingQuality = 'high';
  backdrop(ctx, P);
  for (const o of P.layers) {
    if (o.hidden) continue;
    const { x, w, h, r } = geom(o, P),
      radius = (Math.abs(Math.cos(r)) * w + Math.abs(Math.sin(r)) * h) / 2 + 45;
    if (x + radius <= 1000 * index || x - radius >= 1000 * (index + count)) continue;
    if (o.kind === 'photo' && !media[o.src])
      throw Error('A picture is missing. Replace it before exporting.');
    if (o.kind === 'photo' && (previews.has(o.src) || (width > 1080 && sourceMeta.has(o.src)))) {
      const original = width > 1080 ? await printSource(o.src) : await sourceFor(o.src),
        preview = media[o.src];
      try {
        media[o.src] = original;
        draw(ctx, o, P);
      } finally {
        media[o.src] = preview;
        original.removeAttribute('src');
      }
    } else draw(ctx, o, P);
  }
  return c;
}
function compactPreviews() {
  for (const id of uploads) {
    const im = media[id];
    if (!im || isClip(id) || previews.has(id) || Math.max(im.width, im.height) <= 640) continue;
    media[id] = scaledImage(im, 640);
    previews.add(id);
  }
}
async function importPhotos(files, how) {
  if (busy || !files?.length) return;
  const previous = how === 'extend' ? currentBatch.slice() : [],
    room = photoLimit - previous.length;
  if (files.length > room) {
    toast('Choose up to ' + room + ' photos. Your selection was not changed.');
    return;
  }
  const list = Array.from(files),
    large = uploads.length + list.length > 10;
  const ids = [];
  let failures = 0,
    target = get();
  if (large) compactPreviews();
  busy = true;
  let stop = false;
  if (list.length > 2) {
    modal(
      'Adding photos',
      '<div id="importProgress"></div><progress id="importBar" value="0" max="' +
        list.length +
        '"></progress><p>Preparing editable copies on this device.</p>' +
        btn('cancelImport', 'Stop', '', 'wide outline'),
    );
    $$('dialog button').forEach(
      (b) =>
        (b.onclick = () => {
          stop = true;
        }),
    );
  }
  try {
    for (const f of list) {
      if (stop || (list.length > 2 && !dialog.open)) break;
      const j = ids.length + failures;
      if ($('#importProgress')) {
        $('#importProgress').textContent = 'Photo ' + (j + 1) + ' of ' + list.length;
        $('#importBar').value = j;
      }
      try {
        ids.push(await ingest(f, large, uploads.length + list.length > 40));
      } catch {
        failures++;
      }
    }
    if ($('#importProgress')) dialog.close();
    if (!ids.length) {
      toast(stop ? 'Import cancelled' : 'Cannot read images or save to storage. Try JPG, PNG or WebP.');
      return;
    }
    uploads.unshift(...ids);
    await save();
    const order = previous.concat(ids);
    currentBatch = order.slice();
    if (stop) {
      toast(ids.length + ' photos kept in Photos');
      return;
    }
    if (how !== 'extend') retryBatch = null;
    if (how === 'story') {
      await scanShots(ids, storyMode);
      return;
    }
    if (how === 'background') {
      backgroundChoice(ids[0]);
      return;
    }
    if (how === 'concept') {
      await suggestTemplate(ids);
      return;
    }
    if (how === 'auto' || how === 'extend' || (how === 'new' && ids.length > 1)) {
      arrangeDialog(order, failures);
      return;
    }
    if (['wide', 'feed', 'portrait'].includes(how)) {
      newSingle(ids[0], how);
      return;
    }
    const slots = photos(),
      roomForSlides = 20 - P.n;
    if (
      (how === 'fill' && ids.length > slots.length + roomForSlides && ids.length > 1) ||
      (how === 'add' && ids.length > 5)
    ) {
      arrangeDialog(ids, failures, how === 'fill' && slots.length ? P : null);
      return;
    }
    if (how === 'new') {
      openNew('New design');
      target = null;
      how = 'fill';
    }
    if (
      ['replace', 'fill'].includes(how) &&
      ids.length === 1 &&
      target?.kind === 'photo' &&
      !target.locked
    ) {
      replace(target, ids.shift());
      sel = target.id;
    } else if (how === 'fill') {
      for (const o of photos()) {
        if (!ids.length) break;
        replace(o, ids.shift());
      }
    }
    let over = 0;
    for (const id of ids) {
      const empty = !P.layers.some(
        (o) => Math.floor(geom(o, P).x / 1000) === page && o.kind === 'photo',
      );
      let o;
      if (how === 'add' || (!empty && P.n >= 20)) {
        o = photo(id, page * 1000 + 130 + over * 24, 212 + over * 22, 720, 820);
        over++;
      } else if (empty) o = photo(id, page * 1000, 0, 1000, 1250);
      else {
        page = P.n++;
        o = photo(id, page * 1000, 0, 1000, 1250);
      }
      P.layers.push(o);
      sel = o.id;
    }
    pan = false;
    commit(true, true);
    if (mobile()) collapse();
    toast(
      failures
        ? failures + ' file(s) could not be opened'
        : order.length + ' photo' + (order.length === 1 ? '' : 's') + ' added',
    );
  } finally {
    busy = false;
    $('#upload').value = '';
  }
}
// Keep existing template artwork and use the remaining slides for an
// automatically arranged continuation. Never truncate an oversized selection.
function extendDesign(base, ids, ratio, gap, bg) {
  const draft = JSON.parse(JSON.stringify(base));
  draft.ratio = ratio;
  const slots = draft.layers
    .filter((o) => o.kind === 'photo' && !o.locked && !o.hidden)
    .sort((a, b) => a.x - b.x || a.y - b.y);
  const rest = ids.slice(slots.length);
  if (!slots.length || rest.length > (20 - draft.n) * 10) return null;
  slots.forEach((o, j) => replace(o, ids[j % ids.length]));
  if (rest.length) {
    const tail = arrangePhotos(
      rest,
      Math.min(20 - draft.n, Math.ceil(rest.length / 3)),
      ratio,
      gap,
      bg,
    );
    for (const o of tail.layers) {
      o.x += draft.n * 1000;
      draft.layers.push(o);
    }
    draft.n += tail.n;
  }
  return draft;
}
function orderGallery() {
  if (!currentBatch.length) return;
  let first = -1;
  modal(
    'Photo order',
    '<p>Tap two photos to swap them. Tap a selected photo again to deselect.</p><div id="orderGallery"></div><div class="row fill">' +
      btn('dropPhoto', 'Remove', '', 'outline') +
      btn('reverseBatch', 'Reverse', '', 'soft') +
      btn('finishOrder', 'Done', '', 'primary') +
      '</div>',
  );
  const board = $('#orderGallery');
  function refreshOrder() {
    board.replaceChildren();
    currentBatch.forEach((id, j) => {
      const b = document.createElement('button'),
        img = new Image();
      img.src = thumb(id);
      b.setAttribute('aria-label', 'Photo ' + num(j));
      b.dataset.number = num(j);
      b.append(img);
      b.onclick = () => {
        if (first === -1) {
          first = j;
          b.classList.add('picked');
          return;
        }
        [currentBatch[j], currentBatch[first]] = [currentBatch[first], currentBatch[j]];
        first = -1;
        refreshOrder();
      };
      board.append(b);
    });
  }
  $('[data-act=dropPhoto]').onclick = () => {
    if (first < 0 || currentBatch.length < 2) {
      toast('Select a photo and keep at least one.');
      return;
    }
    currentBatch.splice(first, 1);
    first = -1;
    refreshOrder();
  };
  $('[data-act=reverseBatch]').onclick = () => {
    currentBatch.reverse();
    first = -1;
    refreshOrder();
  };
  $('[data-act=finishOrder]').onclick = () => arrangeDialog(currentBatch);
  refreshOrder();
}

// Warp page boundaries as a whole so neighboring frames have matching seams.
// Alternate the offset to carry different photos across the swipe on each page.
function styleStory(p, style) {
  const extras = [];
  for (const [i, o] of p.layers.entries()) {
    const page = Math.floor(o.x / 1000),
      local = o.x - page * 1000;
    const size = Math.min(o.w, o.h);
    if (style === 'Seamless') {
      const at = (j) => j * 1000 + (j === 0 || j === p.n ? 0 : j % 2 ? 111 : -111);
      const scale = (at(page + 1) - at(page)) / 1000;
      o.x = at(page) + scale * local;
      o.w *= scale;
    }
    if (style === 'Zine') {
      o.y = 102 + o.y * 0.89;
      o.h *= 0.89;
      o.look = 'Film';
      if (i % 3 === 1) o.look = 'Mono';
    }
    if (style === 'Scrapbook') {
      o.angle = i % 2 ? 2.3 : -2.3;
      o.shadow = true;
      o.border = Math.round(size * 0.04);
      if (i % 2 === 0)
        extras.push(
          decor('Tape', o.x + o.w * 0.32, o.y - size * 0.03, o.w * 0.36, size * 0.09, '#e8c687', -5),
        );
    }
    if (style === 'Booth') {
      p.bg = '#1b1c1f';
      o.x = page * 1000 + 64 + local * 0.872;
      o.w *= 0.872;
      o.border = Math.round(size * 0.016);
      o.frame = '#efece6';
    }
  }
  for (let j = 0; j < p.n; j++) {
    if (style === 'Booth') extras.push(decor('Film', j * 1000, 0, 1000, 1250, '#faf1de'));
    if (style === 'Zine') {
      const ink = parseInt(p.bg.slice(1, 3), 16) > 120 ? '#262323' : '#fff8ee';
      extras.push(
        words(
          j ? 'PHOTO JOURNAL' : 'My memories',
          j * 1000 + 223,
          63,
          340,
          j ? 30 : 67,
          j ? 19 : 17,
          ink,
        ),
        words(num(j) + '    /    ' + num(p.n - 1), j * 1000 + 852, 65, 185, 30, 6, ink),
        decor('Square', j * 1000 + 46, 106, 908, 3, ink),
      );
    }
  }
  p.layers.push(...extras);
}
