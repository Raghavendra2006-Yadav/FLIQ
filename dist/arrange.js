// Choose frames for a sequence without reordering or repeating any photo.
// Dynamic programming minimizes total crop loss for the requested page count.
function arrangePhotos(ids, slides, ratio, gap, theme) {
  if (slides < Math.ceil(ids.length / 10) || slides > Math.min(20, ids.length))
    throw Error('Invalid slide count');
  const layouts = [0, 1, 2, 3, 4, 5, 6, 8, 9].map((i) => arrangements[i]);
  // Dense rows make a full 100-picture story fit in ten slides.
  for (let n = 5; n <= 10; n++) {
    const rows = n <= 6 ? 2 : 3;
    for (let reverse = 0; reverse < 2; reverse++) {
      const blocks = [];
      for (let j = 0; j < rows; j++) {
        const cols = Math.floor(n / rows) + Number((reverse ? rows - 1 - j : j) < n % rows);
        for (let k = 0; k < cols; k++) blocks.push([k / cols, j / rows, 1 / cols, 1 / rows]);
      }
      layouts.push(blocks);
    }
  }
  const p = { name: 'Photo story', template: -1, n: slides, ratio, bg: theme, layers: [] };
  const options = layouts.map((rows) =>
    rows.map(([x, y, w, h]) => [
      x * (1000 - gap) + gap,
      y * (1250 - gap) + gap,
      w * (1000 - gap) - gap,
      h * (1250 - gap) - gap,
    ]),
  );
  const best = [new Map([[0, { cost: 0, plan: [] }]])];
  for (let j = 0; j < slides; j++) {
    const next = new Map();
    best.push(next);
    for (const [start, prev] of best[j]) {
      for (const boxes of options) {
        const end = start + boxes.length,
          remaining = ids.length - end,
          left = slides - j - 1;
        if (remaining < left || remaining > 10 * left) continue;
        let cost = prev.cost + 0.07 * (boxes.length - ids.length / slides) ** 2;
        boxes.forEach(([, , w, h], i) => {
          const im = media[ids[start + i]];
          const scale = (w * im.height) / (((h * H(p)) / 1250) * im.width);
          cost += 1 - Math.min(scale, 1 / scale);
        });
        if (cost < (next.get(end)?.cost ?? Infinity))
          next.set(end, { cost, plan: [...prev.plan, boxes] });
      }
    }
  }
  let used = 0;
  best[slides].get(ids.length).plan.forEach((boxes, j) => {
    for (const [x, y, w, h] of boxes) p.layers.push(photo(ids[used++], j * 1000 + x, y, w, h));
  });
  return p;
}
function paperTone(ids) {
  const c = bitmap(1, 1),
    ctx = c.getContext('2d', { willReadFrequently: true }),
    total = [0, 0, 0];
  for (const id of ids) {
    ctx.clearRect(0, 0, 1, 1);
    ctx.drawImage(media[id], 0, 0, 1, 1);
    const rgba = ctx.getImageData(0, 0, 1, 1).data;
    total.forEach((_, i) => (total[i] += rgba[i]));
  }
  return (
    '#' +
    total
      .map((v) =>
        Math.round(172 + (v / ids.length) * 0.32)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
let suggested;
function arrangeDialog(ids, failed = 0, base = null) {
  if (!ids?.length) return;
  currentBatch = ids.slice();
  const min = Math.ceil(ids.length / 10),
    max = Math.min(20, ids.length),
    prefs = retryBatch || {};
  const count = clamp(prefs.count || Math.ceil(ids.length / (ids.length > 20 ? 3 : 2)), min, max);
  base = base || prefs.base;
  if (base && !extendDesign(base, ids, P.ratio, 16, P.bg)) base = null;
  const styles = [
    'Clean',
    'Rounded',
    'Seamless',
    'Zine',
    'Scrapbook',
    'Booth',
    'Film',
    'Instant',
    'Album',
    'Mono',
  ];
  if (base) styles.unshift('Keep design');
  modal(
    'Photo story',
    '<div class="row batchCount"><b>' +
      ids.length +
      ' / 100 photos</b>' +
      btn('order', 'Reorder', 'shuffle', 'soft') +
      (ids.length < 100 ? btn('extend', 'Add', 'plus', 'soft') : '') +
      '</div>' +
      (failed
        ? '<p>' + failed + ' files could not be opened. Add replacements before continuing.</p>'
        : '') +
      '<div id="autoPreview"></div><div id="batchStatus"></div><div class="row fill proRow">'+btn('smartBatch','AI picks','photos','soft')+btn('randomLayout','Remix','shuffle','soft')+'</div><div class="chips" id="styles">' +
      styles.map((s, i) => btn('style:' + i, s, '', 'chip')).join('') +
      '</div>' +
      '<div class="row fill"><label id="countBlock">Slides <output>' +
      count +
      '</output><input type="range" id="autoCount" min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      count +
      '"></label>' +
      '<label>Spacing <output>16</output><input type="range" id="autoGap" min="0" max="60" value="' +
      (prefs.gap ?? 16) +
      '"></label></div>' +
      '<div class="row fill"><select id="autoRatio" aria-label="Format">' +
      options(ratios, prefs.ratio ?? P.ratio) +
      '</select><select id="autoTheme" aria-label="Paper color"><option value="' +
      paperTone(ids) +
      '">From photos</option><option value="#fffaf1">Cream</option><option value="#ffffff">White</option><option value="#161618">Black</option></select></div>' +
      '<div class="row fill">' +
      btn('autoNew', 'Pick again', '', 'soft') +
      btn('autoApply', 'Use layout', '', 'primary') +
      '</div>',
  );
  let style = styles.includes(prefs.style) ? prefs.style : styles[0];
  $('#autoTheme').selectedIndex = prefs.theme || 0;
  function preview() {
    for (const el of $$('dialog input')) el.previousElementSibling.textContent = el.value;
    const ratio = +$('#autoRatio').value,
      gap = +$('#autoGap').value,
      bg = $('#autoTheme').value,
      n = +$('#autoCount').value;
    retryBatch = { ratio, gap, count: n, theme: $('#autoTheme').selectedIndex, style, base };
    const keep = style === 'Keep design';
    $('#countBlock').hidden = keep;
    $$('#styles button').forEach((b) => b.classList.toggle('active', b.textContent === style));
    suggested = keep ? extendDesign(base, ids, ratio, gap, bg) : arrangePhotos(ids, n, ratio, gap, bg);
    if (!keep)
      for (const [i, o] of suggested.layers.entries()) {
        const size = Math.min(o.w, o.h);
        if (style === 'Rounded') o.radius = 0.092 * size;
        if (style === 'Film') {
          suggested.bg = '#201f1c';
          o.look = 'Film';
          o.border = Math.round(size * 0.012);
          o.frame = '#080807';
        }
        if (style === 'Instant') {
          o.polaroid = true;
          o.shadow = true;
          o.angle = i % 2 ? 2 : -2;
        }
        if (style === 'Album') {
          o.border = Math.round(size * 0.04);
          o.shadow = true;
          o.angle = i % 2 ? -1 : 1;
        }
        if (style === 'Mono') o.look = 'Mono';
      }
    if (!keep) styleStory(suggested, style);
    const strip = $('#autoPreview');
    strip.replaceChildren();
    for (let i = 0; i < suggested.n; i++)
      strip.append(render(can(), suggested, i, ids.length > 20 ? 215 : 300));
    $('#batchStatus').textContent =
      ids.length +
      ' photos on ' +
      suggested.n +
      (suggested.n === 1 ? ' slide' : ' slides') +
      ' · Swipe to preview';
  }
  $$('#styles button').forEach(
    (b) =>
      (b.onclick = () => {
        style = b.textContent;
        preview();
      }),
  );
  $('[data-act=order]').onclick = () => orderGallery();
  $('[data-act=extend]')?.addEventListener('click', () => pick('extend'));
  for (const el of $$('dialog input,dialog select')) el.oninput = preview;
  preview();
}

function useLayout() {
  P = suggested;
  retryBatch = null;
  suggested = null;
  sel = null;
  page = zoom = 0;
  pan = false;
  tab = 'Templates';
  dialog.close();
  if (mobile()) collapse();
  commit(true, true);
}
dialog.addEventListener('close', () => {
  if (!dialog.open) suggested = null;
});
