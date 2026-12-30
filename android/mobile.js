// Android uses the same canvas as the browser. Only storage, sharing and navigation differ.
'use strict';
let writing = false;

function fliqBack() {
  if (writing || busy) return true;
  if (dialog.open) dialog.close();
  else if (!menu.hidden) menu.hidden = true;
  else if (panelOpen()) collapse();
  else if (sel != null) clear();
  else if (zoom) setZoom(0);
  else return false;
  return true;
}

async function sendBlob(blob, filename, mime) {
  if (!FliqDevice.begin(filename, mime, blob.size)) {
    throw Error('Could not create the file. Check your free space.');
  }
  try {
    // Stream bounded chunks so bridge arguments never contain a whole photo.
    for (let n = 0; n < blob.size; n += 65536) {
      const bytes = new Uint8Array(await blob.slice(n, n + 65536).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 4096) {
        text += String.fromCharCode(...bytes.subarray(i, i + 4096));
      }
      if (!FliqDevice.chunk(btoa(text))) throw Error('Could not write the file.');
    }
    if (!FliqDevice.finish()) throw Error('File was not saved.');
  } catch (e) {
    FliqDevice.abort();
    throw e;
  }
}

function exportModal() {
  const items = Array.from(
    { length: P.n },
    (_, i) => '<option value="' + i + '">Slide ' + num(i) + '</option>',
  ).join('');
  const all = P.n > 1 ? '<option value="all">All ' + P.n + ' slides</option>' : '';
  const strip =
    P.n > 1 && P.n <= 12
      ? '<option value="strip">Full panorama · ' + P.n * 1080 + ' px wide</option>'
      : '';
  modal(
    'Export carousel',
    '<p>1080 × ' +
      heights[P.ratio] +
      ' px per slide · No watermark</p>' +
      '<div class="stack"><select id="format" aria-label="Image format">' +
      '<option value="jpeg">JPG · High quality</option><option value="png">PNG · Lossless</option></select>' +
      '<select id="extent" aria-label="Slides">' +
      all +
      items +
      strip +
      '</select>' +
      btn('download', 'Save to gallery', 'download', 'primary wide') +
      btn('share', 'Save & share', 'upload', 'outline wide') +
      '<div class="row fill">' +
      btn('instagram', 'Instagram', '', 'soft') +
      btn('tiktok', 'TikTok', '', 'soft') +
      '</div>' +
      (P.n > 1 ? btn('archive', 'Save all as ZIP', '', 'wide soft') : '') +
      '<p id="progress">Photos go to Pictures/FLIQ. ZIP files go to Download/FLIQ.</p></div>',
  );
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-act="archive"]')) exportFiles(false, true);
});
dialog.addEventListener('cancel', (e) => {
  if (writing) e.preventDefault();
});

async function exportFiles(share, archive = false) {
  if (writing || busy) return;
  writing = true;
  const scope = $('#resolution')?.value==='native'?'0':archive ? 'all' : $('#extent').value;
  const type = $('#format').value,
    mime = 'image/' + type;
  const ext = type === 'jpeg' ? 'jpg' : 'png',
    base = nameBase();
  const batch = [],
    status = $('#progress'),
    controls = $$('dialog button, dialog select');
  controls.forEach((el) => (el.disabled = true));
  let saved = 0;
  try {
    FliqDevice.reset();
    const indexes = scope === 'all' ? Array.from({ length: P.n }, (_, j) => j) : [Number(scope) || 0];
    for (let i of indexes) {
      status.textContent = 'Rendering slide ' + (i + 1) + '…';
      const count = scope === 'strip' ? P.n : 1;
      const canvas =
        typeof renderPhotoExport === 'function'
          ? await renderPhotoExport(i, count)
          : render(can(), P, i, 1080, count);
      const blob = await imageBlob(canvas, mime, 0.97);
      canvas.width = 1;
      const name = base + '-' + (scope === 'strip' ? 'panorama' : num(i)) + '.' + ext;
      if (archive) batch.push(new File([blob], name, { type: mime }));
      else {
        await sendBlob(blob, name, mime);
        saved++;
      }
    }
    if (archive) {
      status.textContent = 'Writing ZIP…';
      await sendBlob(await zip(batch), base + '.zip', 'application/zip');
    }
    dialog.close();
    toast(
      archive
        ? 'ZIP saved to Download/FLIQ'
        : saved + (saved === 1 ? ' image saved' : ' images saved') + ' to Pictures/FLIQ',
    );
    if (share && P.caption && FliqDevice.setCaption) FliqDevice.setCaption(P.caption);
    if (typeof share === 'string') FliqDevice.social(share);
    else if (share && !FliqDevice.share()) toast('Open Pictures/FLIQ to share your images.');
  } catch (e) {
    status.textContent =
      (saved ? saved + ' already saved. ' : '') + (e.message || 'Try exporting one slide at a time.');
  } finally {
    controls.forEach((el) => (el.disabled = false));
    writing = false;
  }
}

// Preserve the cross-platform .fliq format even after restoring an IndexedDB draft.
async function saveProject(send = false) {
  if (busy || writing) return;
  writing = true;
  const project = JSON.parse(JSON.stringify(P));
  // Serialize one picture per Blob. This avoids a second project-sized string.
  const parts = ['{"fliq":1,"project":', JSON.stringify(project), ',"photos":{'];
  toast('Saving project…');
  try {
    const ids = new Set(
      project.layers
        .filter((o) => o.kind === 'photo' && String(o.src).startsWith('u'))
        .map((o) => o.src),
    );
    for (const id of ids) {
      let blob, encoded;
      try {
        blob = await data('get', id);
      } catch {}
      if (blob) {
        encoded = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      } else if (media[id]?.toDataURL) encoded = media[id].toDataURL('image/png');
      else throw Error('A source photo is missing. Replace it before saving.');
      if (parts.length > 3) parts.push(',');
      parts.push(new Blob([JSON.stringify(id), ':', JSON.stringify(encoded)]));
    }
    parts.push('}}');
    const file = new Blob(parts);
    FliqDevice.reset();
    await sendBlob(file, nameBase() + '.fliq', 'application/octet-stream');
    toast('Project saved to Download/FLIQ');
    if (send === true) FliqDevice.share();
  } catch (error) {
    toast(error.message || 'Could not save the project.');
  } finally {
    writing = false;
  }
}
