// Portrait effects run against local assets. Only keep one inference and mask set in memory.
const fxNames = [
  'Cutout',
  'Lens blur',
  'Color pop',
  'Studio',
  'Hair tint',
  'Outfit tint',
  'Golden hour',
  'Instant film',
  'Disposable',
  'Flash',
  'Auto light',
  'Noir',
  'Soft glow',
  'Dusk',
  'Gems',
  'Motion',
  'Paper',
  'Night flash',
  'Sticker',
  'Sunset',
];
const usesVision = (id) => id <= 8 || id >= 14;
let modelPromise, maskCache, effectSession;
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));
function bitmap(w, h) {
  const c = can();
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
function scaledImage(im, max) {
  const k = Math.min(1, max / Math.max(im.width, im.height)),
    c = bitmap(im.width * k, im.height * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c;
}
async function portraitMasks(im) {
  if (maskCache?.source === im) return maskCache;
  modelPromise ||= (async () => {
    const vision = await import('./vendor/vision_bundle.mjs');
    const wasm = await vision.FilesetResolver.forVisionTasks(
      new URL('./vendor/wasm', location.href).href,
    );
    return vision.ImageSegmenter.createFromOptions(wasm, {
      baseOptions: {
        modelAssetPath: new URL('./vendor/portrait.tflite', location.href).href,
        delegate: 'CPU',
      },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
  })().catch((err) => {
    modelPromise = null;
    throw err;
  });
  const net = await modelPromise;
  const input = scaledImage(im, 512),
    result = net.segment(input);
  try {
    const masks = result.confidenceMasks;
    if (masks.length !== 6) throw Error('Unexpected model classes');
    const output = { source: im };
    for (const [category, i] of [
      ['person', 0],
      ['hair', 1],
      ['clothes', 4],
    ]) {
      const m = masks[i],
        a = m.getAsFloat32Array(),
        c = bitmap(m.width, m.height);
      const ctx = c.getContext('2d'),
        pixels = ctx.createImageData(c.width, c.height);
      let count = 0;
      for (let j = 0; j < a.length; j++) {
        let f = i === 0 ? 1 - a[j] : a[j];
        if (f > 0.55) count++;
        f = clamp((f - 0.15) / 0.7, 0, 1);
        pixels.data[j * 4 + 3] = Math.round(255 * f * f * (3 - 2 * f));
      }
      ctx.putImageData(pixels, 0, 0);
      output[category] = count > a.length * 0.001 ? c : null;
    }
    maskCache = output;
    return output;
  } finally {
    result.close();
  }
}
function fxRender(im, e) {
  if (e.id >= 14) return compositePortrait(im, e);
  const w = im.width,
    h = im.height,
    c = bitmap(w, h),
    ctx = c.getContext('2d');
  const draw = (src = im, filter = 'none') => {
    ctx.save();
    ctx.filter = filter;
    ctx.drawImage(src, 0, 0, w, h);
    ctx.restore();
  };
  const k = e.amount / 100,
    id = e.id;
  if (id < 6) {
    const region = e.masks[id === 4 ? 'hair' : id === 5 ? 'clothes' : 'person'];
    if (!region)
      throw Error(
        id === 4
          ? 'No clear hair area. Try a closer portrait.'
          : id === 5
            ? 'No clothing detected. Try another photo.'
            : 'No clear person found. Try a portrait.',
      );
    if (id === 1) {
      const r = Math.max(1, (k * Math.max(w, h)) / 45);
      ctx.save();
      ctx.filter = 'blur(' + r + 'px)';
      ctx.drawImage(im, -r * 2, -r * 2, w + 4 * r, h + 4 * r);
      ctx.restore();
    }
    if (id === 2) draw(im, 'grayscale(' + k + ') contrast(1.1)');
    if (id === 3) {
      ctx.fillStyle = e.color;
      ctx.fillRect(0, 0, w, h);
    }
    if (id >= 4) draw();
    const person = bitmap(w, h),
      p = person.getContext('2d');
    p.drawImage(im, 0, 0);
    if (id >= 4) {
      p.fillStyle = e.color;
      p.globalCompositeOperation = 'color';
      p.fillRect(0, 0, w, h);
      p.globalCompositeOperation = 'screen';
      p.globalAlpha = 0.33;
      p.fillRect(0, 0, w, h);
      p.globalAlpha = 1;
    }
    p.globalCompositeOperation = 'destination-in';
    p.drawImage(region, 0, 0, w, h);
    ctx.globalAlpha = id >= 4 ? k : 1;
    draw(person);
    return c;
  }
  draw();
  const filters = {
    6: 'sepia(.36) saturate(1.38) brightness(1.09)',
    7: 'sepia(.18) contrast(.83) brightness(1.18)',
    8: 'contrast(1.2) saturate(1.38) sepia(.15)',
    9: 'brightness(1.25) contrast(1.2)',
    11: 'grayscale(1) contrast(1.5)',
    12: 'blur(' + Math.max(2, w / 100) + 'px) brightness(1.35)',
    13: 'hue-rotate(-17deg) saturate(1.23) contrast(1.15)',
  };
  if (id === 10) {
    const sample = scaledImage(im, 96),
      pix = sample.getContext('2d').getImageData(0, 0, sample.width, sample.height).data;
    let lum = 0;
    for (let i = 0; i < pix.length; i += 4)
      lum += pix[i] * 0.2126 + pix[i + 1] * 0.7152 + pix[i + 2] * 0.0722;
    filters[10] =
      'brightness(' +
      clamp(135 / (1 + (lum * 4) / pix.length), 0.76, 1.65) +
      ') contrast(1.07) saturate(1.10)';
  }
  ctx.globalAlpha = id === 12 ? k * 0.55 : k;
  draw(im, filters[id]);
  if ([6, 8, 9, 13].includes(id)) {
    const warm = id === 6 || id === 13;
    const g = ctx.createRadialGradient(
      w * (warm ? 0.08 : 0.5),
      h * (warm ? 0.14 : 0.5),
      0,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.66,
    );
    g.addColorStop(0, warm ? (id === 6 ? '#ffba4b9c' : '#c477aa66') : '#fff9de30');
    g.addColorStop(1, warm ? '#ac472311' : '#180d2099');
    ctx.fillStyle = g;
    ctx.globalAlpha = k;
    ctx.fillRect(0, 0, w, h);
  }
  if (id === 7 || id === 8) {
    let pixels = ctx.getImageData(0, 0, w, h),
      a = pixels.data,
      seed = 219;
    for (let j = 0; j < a.length; j += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      let n = (seed / 4294967296 - 0.5) * k * (id === 8 ? 38 : 19);
      a[j] += n;
      a[j + 1] += n;
      a[j + 2] += n;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  // Keep portrait detail through the film grain and protect skin from tint.
  if (id >= 6 && id <= 8 && e.masks?.person) {
    const fg = bitmap(w,h), p=fg.getContext('2d');
    p.drawImage(im,0,0);
    p.globalCompositeOperation='destination-in';
    p.drawImage(e.masks.person,0,0,w,h);
    ctx.globalAlpha = k * (id===8 ? .48 : .34);
    draw(fg);
    fg.width=1;
  }
  return c;
}
function effects(o, initial = 6) {
  if (!o || o.kind !== 'photo' || isClip(o.src)) return toast('Select a still photo first.');
  const im = media[o.src];
  if (!im) return toast('Replace the missing image first.');
  const session = (effectSession = {
    o,
    im,
    small: scaledImage(im, 640),
    id: 6,
    amount: 83,
    color: '#b56349',
    seq: 0,
  });
  modal(
    'Effects studio',
    '<div id="fxImage"></div><div class="row fxTitle"><b id="fxTitle"></b>' +
      btn('compare', 'Hold original', '', 'soft') +
      '</div><div class="fxList">' +
      fxNames.map((name, i) => btn('fx:' + i, name, '', usesVision(i) ? 'aiFx' : '')).join('') +
      '</div><div id="fxAdjust"><label id="fxTone">Tint <input id="tint" type="color" value="#b56349"></label><label id="fxPower">Strength <input id="power" type="range" min="0" max="100" value="83"></label></div><p id="fxMessage"></p><div class="row fill">' +
      btn('fxDownload', 'PNG', 'download', 'soft', 'Save effect as PNG') +
      btn('fxDuplicate', 'New layer', '', 'outline') +
      btn('fxApply', 'Apply', '', 'primary') +
      '</div>',
  );
  $('#power').oninput = () => {
    session.amount = +$('#power').value;
    updateEffect(session.id);
  };
  $('#tint').oninput = () => {
    session.color = $('#tint').value;
    updateEffect(session.id);
  };
  const hold = $('[data-act=compare]');
  hold.onpointerdown = (e) => {
    hold.setPointerCapture(e.pointerId);
    $('#fxImage').replaceChildren(session.small);
  };
  hold.onpointerup = hold.onpointercancel = () => {
    if (session.result && $('#fxImage')) $('#fxImage').replaceChildren(session.result);
  };
  session.thumb = scaledImage(im, 100);
  effectThumbs(session, 0, fxNames.length);
  updateEffect(initial);
  const list = $('.fxList');
  list.scrollLeft = Math.max(0, list.children[initial].offsetLeft - list.children[0].offsetLeft - 90);
}
async function updateEffect(id) {
  const s = effectSession,
    sequence = ++s.seq;
  s.id = id;
  s.result = null;
  const live = () => dialog.open && effectSession === s && sequence === s.seq && $('#fxMessage');
  $('#fxTitle').textContent = (usesVision(id) ? 'AI · ' : '') + fxNames[id];
  $('#fxTone').hidden = ![3, 4, 5, 14, 16, 18].includes(id);
  $('#fxPower').hidden = id === 0 || id === 3;
  $$('.fxList button').forEach((b, i) => b.classList.toggle('active', id === i));
  const controls = $$('[data-act=fxApply],[data-act=fxDuplicate],[data-act=fxDownload]');
  controls.forEach((b) => (b.disabled = true));
  try {
    if (id === 14 && !s.faces) {
      $('#fxMessage').textContent = 'Locating eyes on this device…';
      await tick();
      if (!live()) return;
      s.faces = await facePoints(s.im);
      if (live()) effectThumbs(s, 14, 15);
    }
    if (usesVision(id) && id !== 14 && !s.masks) {
      $('#fxMessage').textContent = 'Finding people on this device…';
      await tick();
      if (!live()) return;
      s.masks = await portraitMasks(s.im);
      if (live()) {
        effectThumbs(s, 0, 9);
        effectThumbs(s, 15, fxNames.length);
      }
    }
    if (!live()) return;
    s.result = fxRender(s.small, s);
    $('#fxImage').replaceChildren(s.result);
    $('#fxMessage').textContent = usesVision(id)
      ? 'On-device AI · Check fine edges before applying.'
      : 'Photo treatment · Your original stays in Photos.';
    controls.forEach((b) => (b.disabled = false));
  } catch (err) {
    console.warn(err);
    if (live()) {
      $('#fxImage').replaceChildren(s.small);
      $('#fxMessage').textContent = err.message.startsWith('No ')
        ? err.message
        : 'Portrait AI unavailable. Update Android System WebView or choose a photo treatment.';
    }
  }
}
async function keepEffect(copy) {
  let s = effectSession;
  if (!s || busy || !s.result) return;
  busy = true;
  try {
    $('#fxMessage').textContent = 'Applying effect…';
    await tick();
    const c = fxRender(scaledImage(await sourceFor(s.o.src), 2200), s),
      id = 'u' + crypto.randomUUID();
    const blob = await imageBlob(c, 'image/png');
    await data('put', id, blob);
    media[id] = c;
    uploads.unshift(id);
    const obj = copy ? { ...s.o, id: nextId++, x: s.o.x + 36, y: s.o.y + 36 } : s.o;
    obj.src = id;
    if (copy) P.layers.push(obj);
    sel = obj.id;
    dialog.close();
    commit(false, true);
    if (mobile()) collapse();
    toast('Effect applied · Undo anytime');
  } catch (err) {
    if ($('#fxMessage'))
      $('#fxMessage').textContent = 'Could not save the effect. Check storage and try again.';
  } finally {
    busy = false;
  }
}
dialog.addEventListener('close', () => {
  if (!dialog.open) effectSession = null;
});

function effectThumbs(s, start, end) {
  for (let i = start; i < end; i++) {
    const b = $('[data-act="fx:' + i + '"]');
    if (!b) return;
    b.querySelector('canvas')?.remove();
    try {
      b.prepend(i < 6 && !s.masks ? scaledImage(s.thumb, 100) : fxRender(s.thumb, { ...s, id: i }));
    } catch {
      b.prepend(scaledImage(s.thumb, 100));
    }
  }
}
async function saveEffectPNG() {
  const s = effectSession;
  if (busy || !s?.result) return;
  busy = true;
  const controls = $$('dialog button,dialog input');
  controls.forEach((b) => (b.disabled = true));
  try {
    const c = fxRender(scaledImage(await sourceFor(s.o.src), 2200), s);
    const file = await imageBlob(c, 'image/png'),
      name = nameBase() + '-' + fxNames[s.id] + '.png';
    if (window.FliqDevice) {
      FliqDevice.reset();
      await sendBlob(file, name, 'image/png');
    } else download(file, name);
    if ($('#fxMessage'))
      $('#fxMessage').textContent = window.FliqDevice
        ? 'PNG saved to Pictures/FLIQ.'
        : 'PNG downloaded.';
  } catch (e) {
    if ($('#fxMessage')) $('#fxMessage').textContent = e.message;
  } finally {
    busy = false;
    controls.forEach((b) => (b.disabled = false));
  }
}
// Maximize visible subject area in a fixed frame. A small center bias
// keeps a narrow subject centered when several crops include it entirely.
async function smartCrop(o) {
  if (busy || !o || o.locked || isClip(o.src) || !media[o.src]) return;
  busy = true;
  const im = media[o.src];
  try {
    toast('Finding the subject…');
    await tick();
    const { person } = await portraitMasks(im);
    if (!person) return toast('No clear person found in this photo.');
    if (!P.layers.includes(o) || media[o.src] !== im || o.locked) return;
    const { w, h } = geom(o, P),
      edge = o.polaroid ? w * 0.05 : o.border;
    const W = Math.max(1, w - 2 * edge),
      Y = Math.max(1, h - 2 * edge - (o.polaroid ? h * 0.15 : 0));
    const scale = Math.max(W / im.width, Y / im.height);
    const a = person.getContext('2d').getImageData(0, 0, person.width, person.height).data;
    const x = new Float64Array(person.width),
      y = new Float64Array(person.height);
    for (let i = 0; i < a.length / 4; i++) {
      x[i % x.length] += a[i * 4 + 3];
      y[Math.floor(i / x.length)] += a[i * 4 + 3];
    }
    function align(hist, f) {
      const n = hist.length,
        len = Math.max(1, Math.round(n * f));
      if (len >= n) return 0;
      const sum = [0];
      let center = 0;
      hist.forEach((v, i) => {
        sum.push(sum[i] + v);
        center += v * (i + 0.5);
      });
      center /= Math.max(1, sum[n]);
      let score = -Infinity,
        at = 0;
      for (let i = 0; i <= n - len; i++) {
        const value = sum[i + len] - sum[i] - (0.15 * sum[n] * Math.abs(i + len / 2 - center)) / n;
        if (value > score) {
          score = value;
          at = i;
        }
      }
      return Math.round((at * 200) / (n - len) - 100);
    }
    o.zoom = 100;
    o.px = align(x, W / im.width / scale);
    o.py = align(y, Y / im.height / scale);
    commit(false, true);
    toast('Subject framed · Fine-tune under Crop');
  } catch {
    toast('Portrait AI could not run. Try manual crop.');
  } finally {
    busy = false;
  }
}
