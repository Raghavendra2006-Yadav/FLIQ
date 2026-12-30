// Full-resolution imports stay on this device. Project copies continue to use
// normalized media without EXIF metadata, including location.
const sourceMeta = new Map();
async function rememberSource(id, file, width, height) {
  const info = { width, height, time: file.lastModified || 0 };
  try {
    await data('put', 'original-' + id, file.slice(0, file.size, file.type));
    sourceMeta.set(id, info);
    await data('put', 'sources', Object.fromEntries(sourceMeta));
  } catch {
    toast('Low storage. Only an editable copy was saved.');
  }
}
async function printSource(id) {
  if (!sourceMeta.has(id)) return sourceFor(id);
  const file = await data('get', 'original-' + id);
  if (!file) return sourceFor(id);
  const u = URL.createObjectURL(file);
  try {
    return await loadImage(u);
  } finally {
    URL.revokeObjectURL(u);
  }
}
function sizeOptions() {
  const first = selectedPhoto(),
    info = first && sourceMeta.get(first.src);
  const source = first && !isClip(first.src) && (info || media[first.src]);
  return (
    '<label class="resolution">Image size<select id="resolution"><option value="standard">Instagram · 1080 × ' +
    heights[P.ratio] +
    '</option><option value="large">2× · 2160 px wide</option><option value="uhd">4K · 3840 px long edge</option>' +
    (source
      ? '<option value="native">Source · ' +
        source.width +
        ' × ' +
        source.height +
        ' (selected photo)</option>'
      : '') +
    '</select></label>'
  );
}
function exportSize() {
  const key = $('#resolution')?.value;
  const scale = key === 'uhd' ? 3840 / Math.max(1080, heights[P.ratio]) : key === 'large' ? 2 : 1;
  return [Math.round(1080 * scale), Math.round(heights[P.ratio] * scale)];
}
function setupSize() {
  const size = $('#resolution'),
    extent = $('#extent');
  size.onchange = () => {
    const single = size.value === 'native',
      strip = extent.querySelector('[value=strip]');
    extent.disabled = single;
    if (strip) {
      strip.disabled = size.value !== 'standard';
      if (strip.disabled && extent.value === 'strip') extent.selectedIndex = 0;
    }
    $('#progress').textContent = single
      ? 'Only the selected photo and its color edits. Excludes crop, layout and text.'
      : exportSize().join(' × ') + ' pixels per slide. Large exports need more memory.';
    const archive = $('[data-act=archive]');
    if (archive) archive.hidden = single;
  };
}
async function nativePhoto() {
  const o = selectedPhoto(),
    im = await printSource(o.src);
  if (!im || im.width * im.height > 48000000) throw Error('Choose 4K for this large source.');
  const c = bitmap(im.width, im.height),
    g = c.getContext('2d');
  if (!g) throw Error('Try a smaller export.');
  drawPhoto(
    g,
    {
      ...o,
      px: 0,
      py: 0,
      zoom: 100,
      fit: false,
      border: 0,
      polaroid: false,
      radius: 0,
      mask: 0,
      torn: false,
      shadow: false,
    },
    im.width,
    im.height,
    im,
  );
  return c;
}
async function restoreLocal() {
  const ids = (await data('get', 'sources')) || {};
  for (const [id, v] of Object.entries(ids)) sourceMeta.set(id, v);
  const custom = (await data('get', 'typefaces')) || [];
  for (const f of custom)
    try {
      await activateFont(f);
    } catch {}
}
async function activateFont(f) {
  const face = new FontFace('Local' + f.id, f.bytes);
  await face.load();
  document.fonts.add(face);
  fonts.push(face.family);
  fontNames.push(f.name);
}
async function importFont(file) {
  if (!file) return;
  try {
    if (file.size > 8 * 1024 * 1024 || !/[.](otf|ttf|woff2?)$/i.test(file.name)) throw Error();
    const entry = {
      name:
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[^a-zA-Z0-9 _-]/g, '')
          .slice(0, 44) || 'Custom',
      bytes: await file.arrayBuffer(),
      id: crypto.randomUUID().replaceAll('-', ''),
    };
    const list = (await data('get', 'typefaces')) || [];
    await activateFont(entry);
    await data('put', 'typefaces', list.concat(entry));
    const obj = get();
    if (obj?.kind === 'text' && !obj.locked) {
      obj.font = fonts.length - 1;
      commit(false, true);
    } else add(words('Your text', page * 1000 + 500, 625, 840, 164, fonts.length - 1, '#ffffff'), true);
    toast('Font added on this device');
  } catch {
    toast('Choose a valid TTF, OTF or WOFF font under 8 MB.');
  }
}
function chooseFont() {
  const el = document.createElement('input');
  el.type = 'file';
  el.accept = '.ttf,.woff,.woff2,.otf';
  el.onchange = () => importFont(el.files[0]);
  el.click();
}
async function recoverDraft() {
  const history = (await data('get', 'revisions')) || [];
  modal(
    'Recover edits',
    '<p>Restore an earlier saved version. Your current edit stays in Undo.</p><div id="revisions"></div>',
  );
  const container = $('#revisions');
  if (!history.length) container.textContent = 'No earlier versions yet.';
  for (const item of history) {
    const b = document.createElement('button');
    b.className = 'item wide';
    b.append(render(can(), item.p, 0, 75), item.p.name + ' · ' + new Date(item.time).toLocaleString());
    b.onclick = () => {
      endSession();
      P = item.p;
      nextId = Math.max(nextId, ...P.layers.map((o) => o.id + 1));
      page = zoom = 0;
      sel = null;
      dialog.close();
      commit(true, true);
    };
    container.append(b);
  }
}
let revisions = [],
  previousVersion;
function rememberRevision() {
  if (!previousVersion || JSON.stringify(previousVersion) === snapshot) return;
  revisions.unshift({ p: previousVersion, time: Date.now() });
  revisions.length = Math.min(10, revisions.length);
  data('put', 'revisions', revisions).catch(() => status(false));
}

// A failed cache write should never prevent opening an existing project.
async function cachePreview(id) {
  try {
    await data('put', 'preview-' + id, await imageBlob(media[id], 'image/webp', 0.93));
  } catch {}
}
async function restoreAsset(id) {
  const compact = uploads.length > 10;
  const cached = compact && (await data('get', 'preview-' + id));
  if (cached)
    try {
      await loadAsset(id, cached);
      previews.add(id);
      return;
    } catch {}
  const blob = await data('get', id);
  if (!blob) return;
  await loadAsset(id, blob);
  const side = uploads.length > 40 ? 380 : 512;
  if (compact && !isClip(id) && Math.max(media[id].width, media[id].height) > side) {
    const source = media[id];
    media[id] = scaledImage(source, side);
    source.removeAttribute('src');
    previews.add(id);
    await cachePreview(id);
  }
}
