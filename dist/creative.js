// Offline vision tasks. Imported only when the corresponding tool is used.
const visionTools = new Map();
async function visionTask(kind) {
  if (!visionTools.has(kind)) {
    const promise = (async () => {
      const api = await import('./vendor/vision_bundle.mjs');
      const files = await api.FilesetResolver.forVisionTasks(
        new URL('./vendor/wasm', location.href).href,
      );
      const face = kind === 'face';
      return api[face ? 'FaceLandmarker' : 'ImageClassifier'].createFromOptions(files, {
        baseOptions: {
          modelAssetPath: new URL('./vendor/' + (face ? 'face.task' : 'lite.tflite'), location.href)
            .href,
          delegate: 'CPU',
        },
        runningMode: 'IMAGE',
        ...(face
          ? { numFaces: 3, minFaceDetectionConfidence: 0.4, minFacePresenceConfidence: 0.4 }
          : { maxResults: 5 }),
      });
    })().catch((e) => {
      visionTools.delete(kind);
      throw e;
    });
    visionTools.set(kind, promise);
  }
  return visionTools.get(kind);
}
async function facePoints(im) {
  const model = await visionTask('face');
  return model.detect(scaledImage(im, 600)).faceLandmarks;
}
async function tagsFor(im) {
  const model = await visionTask('labels');
  return model
    .classify(scaledImage(im, 320))
    .classifications[0].categories.map((v) => v.categoryName.split(',')[0]);
}

// The label only selects an editable art direction. Never assert a location or identity.
const themes = [
  [
    /lake|seashore|boat|beach|paddle|gondola|coast|reef|snorkel|surf|sea |pier|sail|sandbar/,
    'Salt water',
    '🌊',
    '#d3f6f1',
    '#124d66',
    8,
  ],
  [
    /alp|valley|mountain|forest|cliff|volcano|ski|peak|waterfall|glacier/,
    'Into the wild',
    '🏔',
    '#e4ebd8',
    '#294231',
    11,
  ],
  [
    /orange|lemon|fruit|apple|pineapple|banana|berry|ice cream/,
    'Fresh picks',
    '🍋',
    '#fff2c2',
    '#c93b10',
    17,
  ],
  [
    /plate|pizza|cup|cleaver|ladle|bowl|restaurant|food|espresso|bread|cake|soup|wine/,
    'Bon appétit',
    '🍴',
    '#ffead5',
    '#7f230e',
    13,
  ],
  [
    /bridge|tower|palace|monastery|church|street|building|castle|city|arch /,
    'City diary',
    '🏛',
    '#f6e8d0',
    '#202436',
    9,
  ],
  [
    /convertible|car |jeep|truck|train|bus |bicycle|airliner|motor/,
    'On the road',
    '🚗',
    '#ffbc54',
    '#181c24',
    10,
  ],
  [
    /sunglass|cloak|hat|sombrero|skirt|dress|shirt|gown|jacket|suit|lipstick/,
    'In focus',
    '✦',
    '#eadff3',
    '#342049',
    8,
  ],
  [
    /retriever|cat |dog|puppy|terrier|tabby|poodle|husky|hound/,
    'Best friends',
    '🐾',
    '#f7e5ca',
    '#693f22',
    12,
  ],
  [/rose|flower|daisy|orchid|pot |plant|garden/, 'In bloom', '🌷', '#ffe5ef', '#64344e', 17],
  [/.*/, 'Little moments', '✧', '#f7f0e3', '#292c28', 11],
];
function pickTheme(tags) {
  for (const tag of tags)
    for (const t of themes.slice(0, -1)) if (t[0].test(tag.toLowerCase())) return t;
  return themes.at(-1);
}
let concept;
async function suggestTemplate(ids) {
  modal(
    'AI templates',
    '<p id="conceptHint">Reading the first picture on this device…</p><div id="concept"></div>',
  );
  const box = $('#concept');
  let t = themes.at(-1),
    matched = false;
  try {
    await tick();
    t = pickTheme(await tagsFor(media[ids[0]]));
    matched = t !== themes.at(-1);
  } catch {}
  if (!dialog.open || !box.isConnected) return;
  $('#conceptHint').textContent =
    (matched ? 'Suggested from your cover. ' : 'Using a neutral layout. ') +
    'Choose a theme and edit the title.';
  box.innerHTML =
    '<div id="conceptPreview"></div><div class="row fill"><select id="theme" aria-label="Theme">' +
    options(
      themes.map((t) => t[1]),
      themes.indexOf(t),
    ) +
    '</select><select id="variation" aria-label="Layout">' +
    options(['Journal', 'Poster', 'Film'], 0) +
    '</select></div><input id="caption" maxlength="56" aria-label="Cover title" value="' +
    esc(t[1]) +
    '">' +
    btn('useConcept', 'Edit this design', 'edit', 'wide primary');
  function show() {
    const [, title, sticker, paper, ink, font] = themes[+$('#theme').value],
      v = +$('#variation').value;
    const name = $('#caption').value.trim() || title;
    const p = arrangePhotos(
      ids,
      Math.min(20, Math.ceil((ids.length + 1) / 2)),
      0,
      v === 1 ? 0 : 24,
      v === 2 ? '#19191d' : paper,
    );
    const color = v === 2 ? '#fcf5e3' : ink;
    p.name = name;
    for (const layer of p.layers) {
      const first = layer.x < 1000;
      if (first && v !== 1) {
        layer.y = layer.y * 0.78 + (v === 2 ? 0 : 264);
        layer.h *= 0.78;
      }
      if (v === 2) {
        layer.x += 44;
        layer.w -= 88;
        layer.look = 'Film';
      }
    }
    if (v === 2)
      for (let i = 0; i < p.n; i++) p.layers.push(decor('Film', i * 1000, 0, 1000, 1250, paper));
    const ty = [128, 977, 1092][v];
    const heading = words(name, 435, ty, 702, 151, font, v === 1 ? paper : color, {
      label: v === 1 ? ink : '',
      angle: v === 1 ? -5 : 0,
    });
    p.layers.push(heading, words(sticker, 898, ty, 125, 124, 0, color, { angle: 12 }));
    if (v === 0) p.layers.push(words('01   /   ' + num(p.n - 1), 208, 225, 210, 26, 6, color));
    concept = p;
    $('#conceptPreview').replaceChildren(render(can(), p, 0, 320, Math.min(3, p.n)));
  }
  $('#theme').onchange = () => {
    $('#caption').value = themes[+$('#theme').value][1];
    show();
  };
  $('#variation').onchange = show;
  $('#caption').oninput = show;
  show();
}
function compositePortrait(im, s) {
  const { width: w, height: h } = im,
    c = bitmap(w, h),
    g = c.getContext('2d'),
    a = s.amount / 100;
  if (s.id === 14) {
    if (!s.faces?.length) throw Error('No clear face. Try a front-facing portrait.');
    g.drawImage(im, 0, 0);
    g.globalAlpha = a;
    for (const face of s.faces) {
      const d = Math.hypot((face[263].x - face[33].x) * w, (face[263].y - face[33].y) * h);
      for (const [j, index] of [33, 246, 161, 160, 263, 466, 388, 387].entries()) {
        const pt = face[index],
          side = j < 4 ? -1 : 1,
          r = d * (j % 4 === 0 ? 0.048 : 0.031);
        const x = pt.x * w + side * r * 1.2,
          y = pt.y * h - r * 1.9;
        const glint = g.createRadialGradient(x - 0.3 * r, y - 0.4 * r, 0, x, y, r);
        glint.addColorStop(0, '#fff');
        glint.addColorStop(0.4, '#edfcff');
        glint.addColorStop(0.65, s.color);
        glint.addColorStop(1, '#512d6980');
        g.fillStyle = glint;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
        if (j % 4 === 0) {
          g.strokeStyle = 'white';
          g.lineWidth = Math.max(1, r * 0.1);
          g.beginPath();
          g.moveTo(x - 2 * r, y);
          g.lineTo(x + 2 * r, y);
          g.moveTo(x, y - 2 * r);
          g.lineTo(x, y + 2 * r);
          g.stroke();
        }
      }
    }
    return c;
  }
  const mask = s.masks?.person;
  if (!mask) throw Error('No clear person found. Try a portrait.');
  const subject = bitmap(w, h),
    p = subject.getContext('2d');
  if (s.id === 17) p.filter = 'brightness(' + (1 + 0.48 * a) + ') contrast(' + (1 + 0.23 * a) + ')';
  p.drawImage(im, 0, 0);
  p.filter = 'none';
  p.globalCompositeOperation = 'destination-in';
  p.drawImage(mask, 0, 0, w, h);
  if (s.id === 15) {
    g.drawImage(im, 0, 0);
    for (let i = 1; i <= 18; i++) {
      g.globalAlpha = 1 / (i + 1);
      const x = Math.ceil(a * w * 0.006 * i) * (i % 2 ? -1 : 1);
      g.drawImage(im, x, 0);
    }
    g.globalAlpha = 1;
  } else if (s.id === 16) {
    g.fillStyle = s.color;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fcf3df';
    g.beginPath();
    g.moveTo(0, 0);
    for (let i = 0; i <= 120; i++)
      g.lineTo(w * (0.65 - (0.39 * i) / 120 + 0.01 * Math.sin(i * 83)), (h * i) / 120);
    g.lineTo(0, h);
    g.fill();
    g.fillStyle = '#31180026';
    for (let i = 0; i < 10000; i++)
      g.fillRect(((i * 0.754877) % 1) * w, ((i * 0.56984) % 1) * h, w / 550, h / 620);
  } else if (s.id === 17) {
    g.filter = 'brightness(' + (1 - 0.73 * a) + ') saturate(.74)';
    g.drawImage(im, 0, 0);
    g.filter = 'none';
  } else if (s.id === 19) {
    g.filter = 'sepia(.38) saturate(1.16)';
    g.drawImage(im, 0, 0);
    g.filter = 'none';
    const sun = g.createRadialGradient(0.82 * w, 0.14 * h, 0, 0.82 * w, 0.14 * h, 0.94 * w);
    sun.addColorStop(0, '#fff8da');
    sun.addColorStop(0.34, '#ffab44a8');
    sun.addColorStop(1, '#9b38003b');
    g.fillStyle = sun;
    g.globalAlpha = a;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    p.globalCompositeOperation = 'source-atop';
    p.globalAlpha = a * 0.23;
    p.fillStyle = '#ffab49';
    p.fillRect(0, 0, w, h);
  }
  if (s.id === 16 || s.id === 18) {
    const r = a * Math.min(w, h) * 0.02;
    const rim = bitmap(w, h),
      q = rim.getContext('2d');
    for (let j = 0; j < 24; j++)
      q.drawImage(mask, r * Math.cos((j * Math.PI) / 12), r * Math.sin((j * Math.PI) / 12), w, h);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = s.id === 18 ? s.color : '#fff';
    q.fillRect(0, 0, w, h);
    g.drawImage(rim, 0, 0);
  }
  g.drawImage(subject, 0, 0);
  return c;
}

// Fill the silhouette from nearby background pixels at reduced resolution.
// This is a soft estimate for the area hidden by a subject, not scene recovery.
function fillSilhouette(im, mask) {
  const small = scaledImage(im, 400),
    w = small.width,
    h = small.height,
    ctx = small.getContext('2d');
  const pixels = ctx.getImageData(0, 0, w, h),
    a = new Uint32Array(pixels.data.buffer);
  const alpha = bitmap(w, h).getContext('2d');
  alpha.drawImage(mask, 0, 0, w, h);
  const data = alpha.getImageData(0, 0, w, h).data;
  const queue = new Uint32Array(w * h),
    seen = new Uint8Array(w * h);
  let tail = 0;
  for (let j = 0; j < a.length; j++)
    if (data[4 * j + 3] < 20) {
      seen[j] = 1;
      queue[tail++] = j;
    }
  if (!tail) throw Error('Try a portrait with more background.');
  for (let k = 0; k < tail; k++) {
    const at = queue[k];
    for (const t of [at - w, at + w, at % w === 0 ? -1 : at - 1, at % w === w - 1 ? -1 : at + 1]) {
      if (t < 0 || t >= a.length || seen[t]) continue;
      seen[t] = 1;
      a[t] = a[at];
      queue[tail++] = t;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const c = bitmap(im.width, im.height),
    g = c.getContext('2d');
  g.drawImage(small, 0, 0, c.width, c.height);
  g.filter = 'blur(' + Math.max(im.width, im.height) / 60 + 'px)';
  g.drawImage(small, 0, 0, c.width, c.height);
  g.filter = 'none';
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-over';
  g.drawImage(im, 0, 0);
  return c;
}
async function storeCanvas(c) {
  const id = 'u' + crypto.randomUUID();
  await data('put', id, await imageBlob(c, 'image/png'));
  media[id] = c;
  uploads.unshift(id);
  return id;
}
async function splitPerson(o, headline) {
  if (!o || busy || o.locked || isClip(o.src) || !media[o.src]) return;
  const source = media[o.src];
  busy = true;
  modal('AI split layers', '<p id="layerStatus">Separating the person from the scene…</p>');
  const status = $('#layerStatus');
  try {
    await tick();
    const masks = await portraitMasks(source);
    if (!masks.person) throw Error('No person found. Try a different portrait.');
    const im = scaledImage(await sourceFor(o.src), 2000),
      fg = fxRender(im, { id: 0, masks, amount: 100 });
    const id = await storeCanvas(fg);
    const base = headline ? o.src : await storeCanvas(fillSilhouette(im, masks.person));
    if (!status.isConnected || !dialog.open || !P.layers.includes(o)) return;
    const subject = {
      ...o,
      src: id,
      id: nextId++,
      shadow: false,
      frame: '#ffffff',
      torn: false,
      polaroid: false,
      border: 0,
      role: 'Subject',
    };
    const { x, y } = geom(o, P);
    const caption = words(
      'YOUR STORY',
      x,
      (y * 1250) / H(P) - o.h * 0.14,
      o.w * 0.94,
      o.h * 0.21,
      4,
      '#ffffff',
      { shadow: true },
    );
    o.src = base;
    P.layers.splice(P.layers.indexOf(o) + 1, 0, ...(headline ? [caption] : []), subject);
    sel = headline ? caption.id : subject.id;
    dialog.close();
    commit(false, true);
    if (headline) openTab('Edit');
    else openTab('Layers');
    toast(
      headline
        ? 'Edit the title behind your subject'
        : 'Layers separated · Background fill is approximate',
    );
  } catch (e) {
    if (status.isConnected)
      status.textContent =
        e.message.startsWith('No ') || e.message.startsWith('Try ')
          ? e.message
          : 'Could not separate this photo. Check device storage.';
  } finally {
    busy = false;
  }
}
