// Local visual scores, face landmarks and scene tags. Only the user's chosen
// media is inspected, and a suggestion never deletes or modifies source files.
const insights = new Map();
function statsFor(id) {
  if (insights.has(id)) return insights.get(id);
  const im = media[id],
    c = bitmap(96, 96),
    ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(im, 0, 0, 96, 96);
  const data = ctx.getImageData(0, 0, 96, 96).data;
  let l = 0,
    sq = 0,
    sat = 0,
    temperature = 0,
    edges = 0,
    clipped = 0,
    prev = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]],
      v = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    l += v;
    sq += v * v;
    sat += Math.max(r, g, b) - Math.min(r, g, b);
    temperature += r - b;
    if (i % (96 * 4)) edges += Math.abs(prev - v);
    if (v < 8 || v > 247) clipped++;
    prev = v;
  }
  const n = 96 * 96,
    lum = l / n,
    contrast = Math.sqrt(Math.max(0, sq / n - lum * lum));
  const sig = bitmap(12, 12).getContext('2d');
  sig.drawImage(c, 0, 0, 12, 12);
  const hash = sig.getImageData(0, 0, 12, 12).data;
  const base = clamp(
    27 +
      Math.min(28, (edges / n) * 1.9) +
      Math.min(21, contrast * 0.42) +
      12 * (1 - Math.abs(lum - 128) / 128) -
      (45 * clipped) / n,
    1,
    89,
  );
  const result = {
    id,
    hash,
    base,
    score: Math.round(base),
    lum,
    contrast,
    sat: sat / n,
    temperature: temperature / n,
    faces: null,
  };
  insights.set(id, result);
  return result;
}
function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.hash.length; i++) if ((i & 3) !== 3) sum += Math.abs(a.hash[i] - b.hash[i]);
  return sum / 432;
}
async function inspectShot(id) {
  const d = statsFor(id);
  if (d.faces) return d;
  try {
    const faces = await facePoints(media[id]);
    d.faces = faces.map((points) => {
      const X = points.map((o) => o.x),
        Y = points.map((o) => o.y);
      return {
        x: (Math.max(...X) + Math.min(...X)) / 2,
        y: (Math.max(...Y) + Math.min(...Y)) / 2,
        w: Math.max(...X) - Math.min(...X),
        h: Math.max(...Y) - Math.min(...Y),
      };
    });
    d.score = Math.round(clamp(d.base + (d.faces.length ? 9 : 0), 1, 99));
  } catch {
    d.faces = [];
    d.unavailable = true;
  }
  return d;
}
function aim(o, p = P) {
  const d = insights.get(o.src),
    im = media[o.src];
  if (!d?.faces?.length || !im) return false;
  const { w, h } = geom(o, p),
    edge = o.polaroid ? w * 0.05 : o.border,
    W = Math.max(1, w - 2 * edge),
    Y = Math.max(1, h - 2 * edge - (o.polaroid ? h * 0.15 : 0));
  function center(axis, length) {
    const start = Math.min(...d.faces.map((f) => f[axis] - f[length] / 2)),
      end = Math.max(...d.faces.map((f) => f[axis] + f[length] / 2));
    return (start + end) * 0.5;
  }
  const scale = Math.max(W / im.width, Y / im.height);
  const align = (fraction, point, target) =>
    fraction > 0.999
      ? 0
      : Math.round(clamp(((point - target * fraction) / (1 - fraction)) * 200 - 100, -100, 100));
  o.zoom = 100;
  o.fit = false;
  o.px = align(W / (im.width * scale), center('x', 'w'), 0.5);
  o.py = align(Y / (im.height * scale), center('y', 'h'), 0.38);
  return true;
}
function tunePhoto(o, d, reference = null) {
  const target = reference || {
    lum: d.faces?.length ? 144 : 130,
    contrast: 58,
    sat: 57,
    temperature: 9,
  };
  o.light = Math.round(clamp(100 * Math.pow((target.lum + 12) / (d.lum + 12), 0.64), 70, 154));
  o.contrast = Math.round(clamp(100 + (target.contrast - d.contrast) * 0.47, 83, 127));
  o.sat = Math.round(clamp(100 + (target.sat - d.sat) * 0.5, 62, 145));
  o.warmth = Math.round(clamp((target.temperature - d.temperature) * 0.66, -38, 38));
}
async function tuneAll(mode, o) {
  if (busy) return;
  const list =
    mode === 'one' || mode === 'face' ? [o] : photos().filter((l) => !isClip(l.src) && media[l.src]);
  if (!list.length) return toast('Add a picture first.');
  const ref = statsFor((o || list[0]).src);
  busy = true;
  try {
    modal('Smart adjustments', '<p id="tuning">Checking the photos…</p>');
    const changes = [];
    let faces = 0;
    for (const [j, l] of list.entries()) {
      if (!dialog.open || !$('#tuning')) return;
      $('#tuning').textContent = 'Photo ' + (j + 1) + ' of ' + list.length;
      await tick();
      const d = await inspectShot(l.src),
        copy = { ...l };
      if (mode === 'face' || mode === 'frames') {
        if (aim(copy)) faces++;
      } else if (mode !== 'match' || ref.id !== l.src)
        tunePhoto(copy, d, mode === 'match' ? ref : null);
      changes.push([l, copy]);
    }
    if (!dialog.open || !$('#tuning')) return;
    changes.forEach(([l, c]) => Object.assign(l, c));
    dialog.close();
    commit(false, true);
    toast(
      ['face', 'frames'].includes(mode)
        ? faces
          ? faces + ' photos reframed'
          : 'No clear faces found'
        : 'Adjustments applied · Undo anytime',
    );
  } finally {
    busy = false;
  }
}
let storyMode = 'select',
  storyDesign,
  scout = [];
function memories() {
  modal(
    'AI stories',
    '<p>Pick up to 100 pictures. Only the selected files are analyzed, on this device.</p><div class="tooltiles">' +
      [
        ['select', 'Best shots', 'photos'],
        ['recap', 'Year recap', 'slides'],
        ['travel', 'Travel diary', 'templates'],
        ['poster', 'Poster', 'portrait'],
        ['arrange', 'AI layout', 'shuffle'],
        ['dupes', 'Duplicates', 'layers'],
      ]
        .map(([k, t, i]) => btn('story:' + k, t, i))
        .join('') +
      '</div><p>Review picks and adjust the order before applying. Dates use file modification time when available.</p>' +
      btn('useBatch', 'Analyze current photos', 'adjust', 'wide outline'),
  );
}
async function scanShots(ids, mode = 'select') {
  if (!ids.length) return toast('Choose photos first');
  storyMode = mode;
  scout = [];
  modal(
    'Review photos',
    '<div id="scanMsg"></div><progress id="scanBar" max="' +
      ids.length +
      '"></progress><p>Checking focus, light, similar frames and face positions locally.</p>',
  );
  const bar = $('#scanBar');
  for (const [i, id] of ids.entries()) {
    if (!dialog.open || !bar.isConnected) return;
    $('#scanMsg').textContent = 'Analyzing ' + (i + 1) + ' / ' + ids.length;
    bar.value = i;
    await tick();
    const d = await inspectShot(id);
    if (!dialog.open || !bar.isConnected) return;
    const dup = scout.find((x) => distance(x.d, d) < 4.4);
    scout.push({
      id,
      d,
      dup: dup?.index,
      index: i + 1,
      checked: true,
      time: sourceMeta.get(id)?.time || 0,
    });
  }
  if (!dialog.open || !bar.isConnected) return;
  if (mode === 'dupes' || mode === 'select' || mode === 'poster') chooseBest(mode);
  shotPicker();
}
function chooseBest(mode) {
  const rank = scout.filter((l) => !l.dup).sort((a, b) => b.d.score - a.d.score);
  const take =
    mode === 'poster'
      ? Math.min(5, rank.length)
      : mode === 'dupes'
        ? rank.length
        : Math.max(1, Math.ceil(rank.length * 0.65));
  const keep = new Set(rank.slice(0, take));
  scout.forEach((l) => (l.checked = keep.has(l)));
}
const storyNames = {
  select: 'Best shots',
  arrange: 'AI layout',
  recap: 'Year recap',
  travel: 'Travel diary',
  poster: 'Poster',
  dupes: 'Duplicates',
};
function shotPicker() {
  const duplicates = scout.filter((l) => l.dup).length;
  modal(
    'Your selection',
    '<select id="storyMode" aria-label="Story type">' +
      Object.entries(storyNames)
        .map(
          ([k, t]) =>
            '<option value="' + k + '" ' + (k === storyMode ? 'selected' : '') + '>' + t + '</option>',
        )
        .join('') +
      '</select><p>' +
      duplicates +
      ' similar shots · ' +
      scout.filter((l) => l.d.faces.length).length +
      ' photos with faces. ' +
      (scout.some((l) => l.d.unavailable) ? 'Face detection unavailable. ' : '') +
      'Tap to keep or skip. Scores are suggestions.</p><div class="row fill">' +
      btn('pickBest', 'Best', '', 'soft') +
      btn('pickUnique', 'Unique', '', 'soft') +
      btn('pickAll', 'All', '', 'soft') +
      '</div><div id="contact"></div><div class="row fill"><input id="storyName" aria-label="Title" maxlength="54" placeholder="Optional title"><input id="year" aria-label="Recap year" type="number" min="1900" max="2200" value="' +
      new Date(Math.max(...scout.map((l) => l.time)) || Date.now()).getFullYear() +
      '"></div><p id="selectionNote"></p>' +
      btn('compose', 'Preview story', 'eye', 'primary wide'),
  );
  const grid = $('#contact');
  function refresh() {
    const total = scout.filter((l) => l.checked).length;
    $('#year').hidden = storyMode !== 'recap';
    $('#selectionNote').textContent =
      total +
      ' selected' +
      (storyMode === 'poster'
        ? ' · Uses the 5 highest scores'
        : storyMode === 'recap'
          ? ' · Sorted by file date'
          : '');
    [...grid.children].forEach((b, i) => b.classList.toggle('keep', scout[i].checked));
    $('[data-act=compose]').disabled = !total;
  }
  for (const l of scout) {
    const b = document.createElement('button');
    b.innerHTML =
      '<img alt="" src="' +
      thumb(l.id) +
      '"><span>' +
      (l.dup ? '≈ ' + num(l.dup - 1) : l.d.score + '/99') +
      '</span>';
    b.title = 'Photo ' + l.index;
    b.onclick = () => {
      l.checked = !l.checked;
      refresh();
    };
    grid.append(b);
  }
  $('#storyMode').onchange = (e) => {
    storyMode = e.target.value;
    refresh();
  };
  $('[data-act=pickAll]').onclick = () => {
    scout.forEach((l) => (l.checked = true));
    refresh();
  };
  $('[data-act=pickUnique]').onclick = () => {
    chooseBest('dupes');
    refresh();
  };
  $('[data-act=pickBest]').onclick = () => {
    chooseBest(storyMode === 'poster' ? 'poster' : 'select');
    refresh();
  };
  refresh();
}
async function composeStory() {
  let chosen = scout.filter((l) => l.checked);
  const mode = storyMode,
    year = $('#year').value.slice(0, 4),
    caption = $('#storyName').value.trim();
  if (!chosen.length) return;
  if (mode === 'recap') chosen.sort((a, b) => a.time - b.time);
  else if (mode !== 'dupes') chosen.sort((a, b) => b.d.score - a.d.score);
  if (mode === 'poster') chosen = chosen.slice(0, 5);
  const ids = chosen.map((l) => l.id);
  let theme = themes.at(-1);
  const note = $('#selectionNote');
  note.textContent = 'Building your design…';
  $('[data-act=compose]').disabled = true;
  try {
    theme = pickTheme(await tagsFor(media[ids[0]]));
  } catch {}
  if (!dialog.open || !note.isConnected) return;
  const [, label, stamp, bg, ink, font] = theme;
  const title =
    caption || (mode === 'recap' ? year + ' in photos' : mode === 'travel' ? 'Travel notes' : label);
  const count = Math.min(20, Math.ceil(ids.length / (ids.length > 24 ? 3 : 2)));
  const p = arrangePhotos(ids, count, 0, 21, bg);
  p.name = title;
  if (mode === 'poster') {
    p.n = 1;
    p.layers = [photo(ids[0], 0, 0, 1000, 1250)];
    if (ids.length > 1)
      for (let j = 1; j < ids.length; j++) {
        const w = 904 / (ids.length - 1);
        p.layers.push(
          photo(ids[j], 48 + (j - 1) * w, 950, w - 9, 241, {
            border: 10,
            angle: j % 2 ? -3 : 3,
            shadow: true,
          }),
        );
      }
    p.layers.push(
      words(title, 500, 769, 840, 155, font, bg, { label: ink, angle: -4 }),
      words(stamp, 847, 210, 145, 160, 0, ink, { angle: 13 }),
    );
  } else {
    if (mode === 'travel') styleStory(p, 'Scrapbook');
    if (mode === 'recap' || mode === 'travel') {
      for (const l of p.layers) {
        l.y = 204 + l.y * 0.815;
        l.h *= 0.815;
      }
      for (let j = 0; j < p.n; j++) {
        const first = p.layers.find((l) => l.kind === 'photo' && Math.floor(l.x / 1000) === j);
        const date = sourceMeta.get(first?.src)?.time;
        const heading =
          j === 0
            ? title
            : mode === 'recap' && date
              ? new Date(date).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
              : 'Chapter ' + num(j);
        p.layers.push(
          words(heading, j * 1000 + 405, 113, 687, 130, font, ink),
          words(mode === 'travel' ? stamp : num(j), j * 1000 + 882, 112, 120, 85, 6, ink),
        );
      }
    }
  }
  for (const o of p.layers) if (o.kind === 'photo') aim(o, p);
  storyDesign = p;
  modal(
    'Story preview',
    '<div id="storyPreview"></div><p>' +
      ids.length +
      ' photos · ' +
      p.n +
      ' slides · Editable after applying</p><div class="row fill">' +
      btn('storyBack', 'Selection', '', 'soft') +
      btn('useStory', 'Use story', '', 'primary') +
      '</div>',
  );
  for (let i = 0; i < p.n; i++) $('#storyPreview').append(render(can(), p, i, 270));
}
