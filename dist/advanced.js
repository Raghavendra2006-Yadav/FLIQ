function proPhotoTools(o) {
  return (
    '<div class="row fill proRow">' +
    btn('autoOne', 'Enhance', '', 'soft') +
    btn('faceFrame', 'Face crop', '', 'soft') +
    '</div>' +
    btn('stickerIdeas', 'Suggest stickers', '', 'wide soft') +
    btn('objectLab', 'Remove object / Make sticker', 'edit', 'wide outline') +
    '<div class="row fill proRow">' +
    btn('fitImage', o.fit ? 'Fill frame' : 'Fit photo', '', 'soft') +
    btn('makeBG', 'Background', '', 'soft') +
    '</div>' +
    btn('matchAll', 'Match colors to this photo', '', 'wide soft') +
    range({ ...o, exposure: o.exposure || 0 }, 'exposure', 'Exposure (0.01 EV)', -200, 200) +
    range({ ...o, hue: o.hue || 0 }, 'hue', 'Hue', -180, 180) +
    range({ ...o, warmth: o.warmth || 0 }, 'warmth', 'Warmth', -100, 100)
  );
}
function positionTools() {
  return (
    '<h3>Position</h3><div class="row fill pad">' +
    btn('shift:left', '←', '', 'soft') +
    btn('shift:up', '↑', '', 'soft') +
    btn('shift:down', '↓', '', 'soft') +
    btn('shift:right', '→', '', 'soft') +
    '<select aria-label="Movement step" id="step"><option>1</option><option>5</option><option>10</option></select></div>' +
    '<div class="row fill proRow">' +
    btn('sendBack', 'To back', '', 'outline') +
    btn('bringFront', 'To front', '', 'outline') +
    '</div>'
  );
}
function snapToLayers(o, x, y, threshold) {
  const g = geom(o, P),
    dx = [-g.w / 2, 0, g.w / 2],
    dy = [-o.h / 2, 0, o.h / 2];
  const left = Math.floor(x / 1000) * 1000;
  const axes = [
    [left, left + 500, left + 1000],
    [0, 625, 1250],
  ];
  for (const l of P.layers) {
    if (l === o || l.hidden) continue;
    const a = geom(l, P),
      cy = (a.y * 1250) / H(P);
    if (Math.abs(a.x - x) > 1200) continue;
    axes[0].push(a.x - a.w / 2, a.x, a.x + a.w / 2);
    axes[1].push(cy - l.h / 2, cy, cy + l.h / 2);
  }
  return [x, y].map((v, i) => {
    let distance = threshold,
      delta = 0,
      at = null;
    for (const target of axes[i])
      for (const offset of i ? dy : dx) {
        const d = target - (v + offset);
        if (Math.abs(d) < distance) {
          distance = Math.abs(d);
          delta = d;
          at = target;
        }
      }
    if (at != null) {
      const mark = document.createElement('div');
      mark.className = 'snapMark';
      mark.style.cssText = i
        ? 'top:' + (at * 100) / 1250 + '%;height:1px;left:0;right:0'
        : 'left:' + (at * 100) / (P.n * 1000) + '%;width:1px;top:0;bottom:0';
      board.append(mark);
    }
    return v + delta;
  });
}
function asBackground(id, all) {
  const o = photo(id, all ? 0 : page * 1000, 0, all ? P.n * 1000 : 1000, 1250, {
    role: 'Background',
    locked: true,
  });
  P.layers = P.layers.filter(
    (l) => !(l.role === 'Background' && (all || (l.x === o.x && l.w === 1000))),
  );
  if (all) P.layers.unshift(o);
  else
    P.layers.splice(
      P.layers.findIndex((l) => l.role !== 'Background') < 0
        ? P.layers.length
        : P.layers.findIndex((l) => l.role !== 'Background'),
      0,
      o,
    );
  sel = null;
  tab = 'Background';
  dialog.close();
  commit(true, true);
  if (mobile()) collapse();
  toast('Background added · Unlock in Layers to crop');
}
function inkPad() {
  modal(
    'Draw a sticker',
    '<canvas id="ink" width="1024" height="1024"></canvas><div class="row"><input type="color" id="pen" value="#ff6633" aria-label="Ink"><input type="range" id="weight" min="3" max="80" value="15" aria-label="Width">' +
      btn('wipe', 'Clear', '', 'soft') +
      '</div>' +
      btn('stampInk', 'Add to design', '', 'wide primary'),
  );
  const c = $('#ink'),
    g = c.getContext('2d');
  let start = null,
    drawn = false;
  function line(e) {
    const r = c.getBoundingClientRect(),
      to = [((e.clientX - r.left) * 1024) / r.width, ((e.clientY - r.top) * 1024) / r.height];
    g.strokeStyle = $('#pen').value;
    g.lineCap = 'round';
    g.lineWidth = +$('#weight').value;
    g.beginPath();
    g.moveTo(...(start || to));
    g.lineTo(...to);
    g.stroke();
    start = to;
    drawn = true;
  }
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    line(e);
  };
  c.onpointermove = (e) => {
    if (start) line(e);
  };
  c.onpointerup = c.onpointercancel = () => (start = null);
  $('[data-act=wipe]').onclick = () => {
    g.clearRect(0, 0, 1024, 1024);
    drawn = false;
  };
  $('[data-act=stampInk]').onclick = async () => {
    if (!drawn) return toast('Draw a stroke first.');
    try {
      const id = await storeCanvas(c);
      dialog.close();
      const h = (700 * 1250) / H(P);
      add(photo(id, page * 1000 + 150, (1250 - h) / 2, 700, h, { role: 'Drawing' }));
    } catch {
      toast('Check storage.');
    }
  };
}
function quickGrid() {
  modal(
    'Add a grid',
    '<p>Place another grid over this slide. Existing layers stay editable.</p><div class="row fill"><label>Columns<select id="gx">' +
      options([1, 2, 3, 4], 1) +
      '</select></label><label>Rows<select id="gy">' +
      options([1, 2, 3, 4], 1) +
      '</select></label></div><label>Position<select id="where">' +
      options(['Full slide', 'Top half', 'Bottom half', 'Left half', 'Right half'], 0) +
      '</select></label>' +
      btn('gridAdd', 'Place grid', '', 'primary wide'),
  );
}
function placeGrid() {
  const rows = +$('#gy').value + 1,
    cols = +$('#gx').value + 1,
    pos = +$('#where').value;
  const w = (pos >= 3 ? 500 : 1000) / cols,
    h = (pos === 1 || pos === 2 ? 625 : 1250) / rows;
  const mine = uploads.filter((id) => media[id] && !isClip(id));
  for (let i = 0; i < rows * cols; i++)
    P.layers.push(
      photo(
        mine[i] ?? i % 15,
        page * 1000 + (pos === 4 ? 500 : 0) + (i % cols) * w + 7,
        (pos === 2 ? 625 : 0) + Math.floor(i / cols) * h + 7,
        w - 14,
        h - 14,
      ),
    );
  sel = null;
  dialog.close();
  commit(true, true);
  if (mobile()) collapse();
}
function advancedAction(a, b, i, o, el) {
  switch (a) {
    case 'memories':
      memories();
      break;
    case 'story':
      storyMode = b;
      dialog.close();
      pick('story');
      break;
    case 'useBatch': {
      const ids = photos()
        .filter((v) => media[v.src] && !isClip(v.src))
        .map((v) => v.src)
        .slice(0, 100);
      scanShots(ids);
      break;
    }
    case 'compose':
      composeStory();
      break;
    case 'storyBack':
      shotPicker();
      break;
    case 'useStory':
      suggested = storyDesign;
      useLayout();
      break;
    case 'smartBatch':
      scanShots(currentBatch);
      break;
    case 'randomLayout': {
      const shuffled = currentBatch.slice();
      for (let j = shuffled.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1));
        [shuffled[k], shuffled[j]] = [shuffled[j], shuffled[k]];
      }
      if (shuffled.length > 1 && shuffled.every((v, j) => v === currentBatch[j]))
        shuffled.push(shuffled.shift());
      if (retryBatch)
        retryBatch.style = ['Zine', 'Seamless', 'Album', 'Scrapbook', 'Rounded'].filter(
          (s) => s !== retryBatch.style,
        )[Math.floor(Math.random() * 4)];
      arrangeDialog(shuffled);
      break;
    }
    case 'stickerIdeas':
      stickerIdeas(o);
      break;
    case 'objectLab':
      retouch(o);
      break;
    case 'faceFrame':
      tuneAll('face', o);
      break;
    case 'faceAll':
      tuneAll('frames', null);
      break;
    case 'autoOne':
      tuneAll('one', o);
      break;
    case 'enhanceSet':
      tuneAll('all', null);
      break;
    case 'matchAll':
      tuneAll('match', o);
      break;
    case 'fitImage':
      Object.assign(o, { fit: !o.fit, zoom: 100, px: 0, py: 0 });
      commit(false, true);
      break;
    case 'shift': {
      const step = +$('#step').value;
      if (b === 'left' || b === 'right') o.x += (step * (b === 'left' ? -1 : 1)) / 1.08;
      else o.y += (step * (b === 'up' ? -1 : 1) * 1250) / heights[P.ratio];
      commit();
      break;
    }
    case 'sendBack':
    case 'bringFront':
      P.layers = P.layers.filter((v) => v !== o);
      if (a === 'sendBack')
        P.layers.splice(P.layers.filter((v) => v.role === 'Background').length, 0, o);
      else P.layers.push(o);
      commit();
      break;
    case 'backgroundPick':
      pick('background');
      break;
    case 'makeBG':
      backgroundChoice(o.src);
      break;
    case 'importFont':
      chooseFont();
      break;
    case 'recover':
      recoverDraft();
      break;
    case 'inkPad':
      inkPad();
      break;
    case 'quickGrid':
      quickGrid();
      break;
    case 'gridAdd':
      placeGrid();
      break;
    case 'memoryLabel': {
      const dt = sourceMeta.get(selectedPhoto()?.src)?.time || Date.now();
      add(
        words(
          new Date(dt).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }),
          page * 1000 + 500,
          1050,
          750,
          73,
          6,
          '#ffffff',
          { label: '#272525' },
        ),
        true,
      );
      break;
    }
    case 'planner':
      openPlanner();
      break;
    case 'exchange':
      exchange();
      break;
    default:
      return false;
  }
  return true;
}
function backgroundChoice(id) {
  modal(
    'Photo background',
    '<p>This will sit behind your layers. Move a frame or use Cutout to show the background.</p><div class="stack">' +
      btn('bgHere', 'This slide', '', 'soft wide') +
      btn('bgAll', 'Across all slides', '', 'primary wide') +
      '</div>',
  );
  $('[data-act=bgHere]').onclick = () => asBackground(id, false);
  $('[data-act=bgAll]').onclick = () => asBackground(id, true);
}

// The handle owns the pointer. Vertical swiping elsewhere still scrolls the library.
function enablePhotoDrop(button, id) {
  const grip = document.createElement('span');
  grip.className = 'dropGrip';
  grip.textContent = '⠿';
  grip.title = 'Drag onto a frame';
  button.append(grip);
  grip.onclick = (e) => e.stopPropagation();
  grip.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    grip.setPointerCapture(e.pointerId);
    const ghost = document.createElement('img');
    ghost.src = thumb(id);
    ghost.className = 'photoGhost';
    document.body.append(ghost);
    const move = (ev) => {
      ghost.style.left = ev.clientX + 'px';
      ghost.style.top = ev.clientY + 'px';
      const rect = stage.getBoundingClientRect();
      if (
        ev.clientX < rect.left ||
        ev.clientX > rect.right ||
        ev.clientY < rect.top ||
        ev.clientY > rect.bottom
      )
        return null;
      const [x, y] = pos(ev);
      if (x < 0 || x > P.n * 1000 || y < 0 || y > H(P)) return null;
      return { x, y, target: hit(x, y, true) };
    };
    const stop = () => {
      ghost.remove();
      grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null;
    };
    move(e);
    grip.onpointermove = move;
    grip.onpointercancel = grip.onlostpointercapture = stop;
    grip.onpointerup = (ev) => {
      const drop = move(ev);
      stop();
      if (!drop) return;
      if (drop.target) {
        replace(drop.target, id);
        sel = drop.target.id;
        commit(true, true);
        if (mobile()) collapse();
      } else add(photo(id, drop.x - 300, (drop.y * 1250) / H(P) - 330, 600, 660));
    };
  };
}
async function stickerIdeas(o) {
  if (!o || isClip(o.src)) return;
  modal(
    'Sticker ideas',
    '<p id="sceneTitle">Looking at the photo on this device…</p><div class="stickers" id="sceneStickers"></div>',
  );
  const host = $('#sceneStickers');
  let theme = themes.at(-1);
  try {
    theme = pickTheme(await tagsFor(media[o.src]));
  } catch {}
  if (!host.isConnected) return;
  const sets = [
    'Summer',
    'Nature',
    'Food',
    'Food',
    'Travel',
    'Travel',
    'Party',
    'Nature',
    'Nature',
    'Journal',
  ];
  const [, title, stamp, bg, ink, font] = theme;
  $('#sceneTitle').textContent = title + ' · Tap to add a sticker or a matching label.';
  const pack = [...new Set([stamp, ...stickerSets[sets[themes.indexOf(theme)] || 'Journal']])];
  for (const text of pack.slice(0, 15)) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = () => {
      dialog.close();
      add(words(text, page * 1000 + 500, 625, 348, 236));
    };
    host.append(b);
  }
  const label = document.createElement('button');
  label.className = 'wide soft';
  label.style.cssText = 'margin-top:12px;background:' + bg + ';color:' + ink;
  label.textContent = stamp + '  ' + title;
  label.onclick = () => {
    dialog.close();
    add(
      words(label.textContent, page * 1000 + 500, 625, 698, 101, font, ink, { angle: -7, label: bg }),
      true,
    );
  };
  host.after(label);
}
