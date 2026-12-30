// Choose frames for a sequence without reordering or repeating any photo.
// Dynamic programming minimizes total crop loss for the requested page count.
function arrangePhotos(ids, slides, ratio, gap, theme) {
  if (slides < Math.ceil(ids.length / 4) || slides > Math.min(20, ids.length))
    throw Error('Invalid slide count');
  const layouts = [0, 1, 2, 3, 4, 5, 6, 8, 9].map((i) => arrangements[i]);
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
        if (remaining < left || remaining > 4 * left) continue;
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
function arrangeDialog(ids) {
  const min = Math.ceil(ids.length / 4),
    max = Math.min(20, ids.length);
  const count = Math.min(max, Math.ceil(ids.length / 2));
  modal(
    'Auto layout',
    '<p>' +
      ids.length +
      ' photos in your chosen order. Swipe through the preview, then edit any frame.</p>' +
      '<div id="autoPreview"></div><label>Slides <output>' +
      count +
      '</output><input id="autoCount" type="range" min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      count +
      '"></label>' +
      '<label>Spacing <output>16</output><input type="range" id="autoGap" min="0" max="60" value="16"></label>' +
      '<div class="row fill"><select id="autoRatio" aria-label="Format">' +
      options(ratios, P.ratio) +
      '</select><select id="autoTheme" aria-label="Paper color"><option value="' +
      paperTone(ids) +
      '">From photos</option><option value="#fffaf1">Cream</option><option value="#ffffff">White</option><option value="#161618">Black</option></select></div>' +
      '<div class="row fill">' +
      btn('autoNew', 'Pick again', '', 'soft') +
      btn('autoApply', 'Use layout', '', 'primary') +
      '</div>',
  );
  const preview = () => {
    for (const el of $$('dialog input')) el.previousElementSibling.textContent = el.value;
    suggested = arrangePhotos(
      ids,
      +$('#autoCount').value,
      +$('#autoRatio').value,
      +$('#autoGap').value,
      $('#autoTheme').value,
    );
    const strip = $('#autoPreview');
    strip.replaceChildren();
    for (let i = 0; i < suggested.n; i++) strip.append(render(can(), suggested, i, 300));
  };
  for (const el of $$('dialog input,dialog select')) el.oninput = preview;
  preview();
}
function useLayout() {
  P = suggested;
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
