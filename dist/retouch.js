// MediaPipe MagicTouch predicts an object from a point. The editor lets
// the user refine that mask before making a sticker or approximating a fill.
let magicPromise;
async function magicMask(image, x, y) {
  magicPromise ||= (async () => {
    const api = await import('./vendor/vision_bundle.mjs');
    const files = await api.FilesetResolver.forVisionTasks(
      new URL('./vendor/wasm', location.href).href,
    );
    return api.InteractiveSegmenter.createFromOptions(files, {
      baseOptions: {
        delegate: 'CPU',
        modelAssetPath: new URL('./vendor/magic.tflite', location.href).href,
      },
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  })().catch((err) => {
    magicPromise = null;
    throw err;
  });
  const model = await magicPromise;
  const result = model.segment(image, { keypoint: { x, y } });
  try {
    const masks = result.confidenceMasks,
      mask = masks[masks.length - 1],
      w = mask.width,
      h = mask.height;
    const weights = mask.getAsFloat32Array(),
      c = bitmap(w, h),
      ctx = c.getContext('2d'),
      pixels = ctx.createImageData(w, h);
    const inverse =
      weights[Math.min(h - 1, Math.floor(y * h)) * w + Math.min(w - 1, Math.floor(x * w))] < 0.5;
    let count = 0;
    for (let i = 0; i < weights.length; i++) {
      const value = inverse ? 1 - weights[i] : weights[i];
      pixels.data[i * 4 + 3] = 255 * clamp((value - 0.34) * 3.2, 0, 1);
      if (value > 0.5) count++;
    }
    if (count > w * h * 0.94 || count < 4) throw Error('Unclear subject');
    ctx.putImageData(pixels, 0, 0);
    return c;
  } finally {
    result.close();
  }
}
function maskedObject(im, mask, outline) {
  const w = im.width,
    h = im.height,
    cut = bitmap(w, h),
    g = cut.getContext('2d');
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0, w, h);
  if (!outline) return cut;
  const c = bitmap(w, h),
    p = c.getContext('2d'),
    r = 0.013 * Math.min(w, h);
  for (let i = 0; i < 20; i++)
    p.drawImage(mask, r * Math.cos((Math.PI * i) / 10), r * Math.sin((Math.PI * i) / 10), w, h);
  p.globalCompositeOperation = 'source-in';
  p.fillStyle = '#ffffff';
  p.fillRect(0, 0, w, h);
  p.globalCompositeOperation = 'source-over';
  p.drawImage(cut, 0, 0);
  const data = mask.getContext('2d').getImageData(0, 0, mask.width, mask.height).data;
  let x = mask.width,
    y = mask.height,
    right = 0,
    bottom = 0;
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] > 90) {
      const u = (i / 4) % mask.width,
        v = Math.floor(i / 4 / mask.width);
      x = Math.min(x, u);
      right = Math.max(right, u);
      y = Math.min(y, v);
      bottom = Math.max(bottom, v);
    }
  const left = Math.max(0, (x * w) / mask.width - r * 2),
    top = Math.max(0, (y * h) / mask.height - r * 2);
  const crop = bitmap(
    Math.min(w - left, ((right - x + 1) * w) / mask.width + r * 4),
    Math.min(h - top, ((bottom - y + 1) * h) / mask.height + r * 4),
  );
  crop.getContext('2d').drawImage(c, -left, -top);
  return crop;
}
function retouch(o) {
  const im = media[o?.src];
  if (!im || isClip(o.src) || o.locked) return;
  const small = scaledImage(im, 720),
    w = small.width,
    h = small.height,
    mask = bitmap(w, h),
    m = mask.getContext('2d', { willReadFrequently: true });
  const surface = bitmap(w, h),
    g = surface.getContext('2d');
  modal(
    'Object studio',
    '<div id="objectImage"></div><div class="row fill segmentTools">' +
      btn('tapAI', 'AI select', '', 'primary') +
      btn('brushAdd', 'Brush', '', 'soft') +
      btn('brushErase', 'Erase', '', 'soft') +
      btn('emptyMask', 'Clear', '', 'soft') +
      '</div>' +
      '<label id="brushSize" hidden>Brush size<input type="range" id="radius" min="3" max="66" value="21"></label><p id="objectNote">Tap an object. Refine the orange selection with the brush.</p>' +
      '<div class="row fill segmentTools">' +
      btn('fillHole', 'Remove', '', 'outline') +
      btn('makeCut', 'Cutout', '', 'outline') +
      btn('makeDecal', 'Sticker', '', 'outline') +
      '</div>' +
      '<div class="row fill">' +
      btn('refine', 'Edit mask', '', 'soft') +
      btn('saveObject', 'Apply', '', 'primary') +
      '</div>',
  );
  $('#objectImage').append(surface);
  let mode = 'tapAI',
    result = '',
    waiting = false,
    last = null;
  const note = $('#objectNote'),
    apply = $('[data-act=saveObject]');
  function working(flag) {
    waiting = flag;
    $$('dialog button:not([data-act=dismiss])').forEach((b) => (b.disabled = flag));
    if (!flag) apply.disabled = !result;
  }
  function paintMask() {
    result = '';
    apply.disabled = true;
    g.clearRect(0, 0, w, h);
    g.drawImage(small, 0, 0);
    const overlay = bitmap(w, h),
      a = overlay.getContext('2d');
    a.drawImage(mask, 0, 0);
    a.globalCompositeOperation = 'source-in';
    a.fillStyle = '#ff5c2499';
    a.fillRect(0, 0, w, h);
    g.drawImage(overlay, 0, 0);
  }
  function coords(e) {
    const r = surface.getBoundingClientRect();
    return [
      clamp((e.clientX - r.left) / r.width, 0, 0.9999),
      clamp((e.clientY - r.top) / r.height, 0, 0.9999),
    ];
  }
  function brush(e) {
    const [x, y] = coords(e),
      pt = [x * w, y * h];
    m.globalCompositeOperation = mode === 'brushAdd' ? 'source-over' : 'destination-out';
    m.strokeStyle = '#000';
    m.lineWidth = +$('#radius').value * 2;
    m.lineCap = 'round';
    m.beginPath();
    m.moveTo(...(last || pt));
    m.lineTo(...pt);
    m.stroke();
    m.globalCompositeOperation = 'source-over';
    last = pt;
    paintMask();
  }
  surface.onpointerdown = async (e) => {
    if (waiting) return;
    if (mode !== 'tapAI') {
      surface.setPointerCapture(e.pointerId);
      brush(e);
      return;
    }
    const [x, y] = coords(e);
    working(true);
    note.textContent = 'Selecting locally…';
    await tick();
    try {
      const selection = await magicMask(small, x, y);
      if (!surface.isConnected) return;
      m.drawImage(selection, 0, 0, w, h);
      paintMask();
      note.textContent = 'Tap to add another object, or preview a tool below.';
    } catch {
      note.textContent = 'No clear selection. Try another point or use Brush.';
    } finally {
      if (surface.isConnected) working(false);
    }
  };
  surface.onpointermove = (e) => {
    if (last && surface.hasPointerCapture(e.pointerId)) brush(e);
  };
  surface.onpointerup = surface.onpointercancel = () => (last = null);
  for (const name of ['tapAI', 'brushAdd', 'brushErase'])
    $('[data-act=' + name + ']').onclick = () => {
      mode = name;
      $('#brushSize').hidden = mode === 'tapAI';
      for (const t of ['tapAI', 'brushAdd', 'brushErase'])
        $('[data-act=' + t + ']').className = t === mode ? 'primary' : 'soft';
      paintMask();
    };
  $('[data-act=emptyMask]').onclick = () => {
    m.clearRect(0, 0, w, h);
    paintMask();
  };
  $('[data-act=refine]').onclick = paintMask;
  const render = (img, action) =>
    action === 'fillHole' ? fillSilhouette(img, mask) : maskedObject(img, mask, action === 'makeDecal');
  for (const name of ['fillHole', 'makeCut', 'makeDecal'])
    $('[data-act=' + name + ']').onclick = () => {
      const pixels = m.getImageData(0, 0, w, h).data;
      let n = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 100) n++;
      if (n < 4 || n > w * h * 0.96) {
        note.textContent = 'Select a smaller, distinct area.';
        return;
      }
      try {
        const preview = render(small, name);
        result = name;
        apply.disabled = false;
        g.clearRect(0, 0, w, h);
        const k = Math.min(w / preview.width, h / preview.height);
        g.drawImage(
          preview,
          (w - preview.width * k) / 2,
          (h - preview.height * k) / 2,
          preview.width * k,
          preview.height * k,
        );
        note.textContent =
          name === 'fillHole'
            ? 'Preview · Nearby pixels estimate the hidden area.'
            : 'Preview · Transparent background';
      } catch (err) {
        note.textContent = err.message;
      }
    };
  apply.onclick = async () => {
    if (!result || waiting || busy) return;
    working(true);
    busy = true;
    try {
      const output = render(scaledImage(await sourceFor(o.src), 2400), result),
        id = await storeCanvas(output);
      if (!surface.isConnected || !dialog.open) return;
      dialog.close();
      if (result === 'makeDecal') {
        const size = 480 / Math.max(output.width, output.height),
          W = output.width * size,
          H0 = (output.height * size * 1250) / H(P);
        add(photo(id, page * 1000 + (1000 - W) / 2, (1250 - H0) / 2, W, H0, { role: 'Sticker' }));
      } else {
        o.src = id;
        commit(false, true);
        if (mobile()) collapse();
      }
      toast('Edit applied · Undo to restore');
    } catch {
      note.textContent = 'Check free storage and try again.';
    } finally {
      busy = false;
      if (dialog.open && surface.isConnected) working(false);
    }
  };
  paintMask();
}
