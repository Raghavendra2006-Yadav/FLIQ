const getLocal = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem('fliq-' + k)) ?? d;
  } catch {
    return d;
  }
};
let starred = getLocal('favorites', []),
  limit = 18,
  studioSaved = [],
  feedSource;
const stickerSets = {
  Summer: '🌞🌻🌺🌴🌊🍋🍒🍓🥝🍑🍉🍍🧉🐚🌈🏝🏖🏄🛶🌅⛱🍹🍊🩴🕶🩱🦩🦀🌵🌼',
  Love: '🧡💚💙💜💛🖤🤍🤎💖💕💞💓💌💐💋🌹🥀🌷🌸💍🎀🕊🫶🤝🧸🍫💝💘💟💗',
  Travel: '🌎🌍🌏🗺🧳🧭🏔🏕🏜🏛🏟⛰🗻🗼🏰🌉🌆🌇🚆🚲🚗🛵🛺🚐🚠🚢🛫🛬🎡🎢',
  Party: '🎉🎊🎁🎂🍰🧁🪩🎈🎆🎇🎤🎧🎹🥁🎸🎺🎷🪇🎵🎼🎭👑🥳🕺💃🍾🥂🎲🎯🏆',
  Food: '🍕🍔🍟🍿🌭🥞🥪🍩🥐🥨🍨🍦🍧🍬🍭🍡🍮🥙🍜🍣🍱🍙🍚🥗🍇🍏🍐🥥🥤☕',
  Journal: '📷🎞📽📸📹🎬📻☎📺📰📜📚📓📒✏🖊🖋🖍📝🎨🖼🖌🧷📎📌📍🗓⏳⌛💡',
  Nature: '🌙🌠🌌🌃🌄🌲🌱☘🍀🌿🍁🍂🍃🌾🌳🐝🐞🦋🐢🐬🐋🐶🐱🦊🐼🦁🐯🦄🦜🐦',
  Mood: '😀😄😁😂🤣😍🥰😘😎🥹😇😋🤩😝🙃😜🥸🤠🤓🤪🤯😴😭🙈🙉🙊🔥💯👍🤘',
};
function stickerSection() {
  return (
    '<h3>Sticker packs</h3><div class="chips">' +
    Object.keys(stickerSets)
      .map((s, i) => btn('pack:' + s, s, '', 'chip' + (!i ? ' active' : '')))
      .join('') +
    '</div><div class="stickers" id="stickers">' +
    stickerHTML('Summer') +
    '</div>'
  );
}
function stickerHTML(k) {
  return [...stickerSets[k]].map((a) => btn('emoji:' + a, a)).join('');
}
function startStudio() {
  $('#brand').onkeydown = (e) => {
    if (e.key === 'Enter') studioHome();
  };
  if (!getLocal('seen4', false) && mobile()) studioHome();
}
function studioHome() {
  stopMotion();
  modal(
    'FLIQ Studio',
    '<div class="heroArt"></div><div class="row" id="heroName"><div><strong>' +
      esc(P.name) +
      '</strong><div class="hint">' +
      P.n +
      ' slides · ' +
      ratios[P.ratio] +
      '</div></div>' +
      btn('dismiss', 'Edit', 'edit', 'primary') +
      '</div><div class="tooltiles">' +
      btn('memories', 'AI stories', 'photos') +
      btn('aiNew', 'AI portrait', 'adjust') +
      btn('myLayouts', 'My layouts', 'layers') +
      btn('makeFeed', 'Feed grid', 'templates') +
      btn('panoramaNew', 'Panorama', 'slides') +
      btn('projects', 'Projects', 'layers') +
      btn('concept', 'AI templates', 'templates') +
      btn('brandKit', 'Brand kit', 'edit') +
      btn('review', 'Review', 'upload') +
      '</div>' +
      btn('autoNew', 'Create with up to 100 photos', 'photos', 'wide primary autoHome') +
      '<div class="row sectionbar"><h3>Explore templates</h3>' +
      btn('explore', 'See all ' + covers.length) +
      '</div><div id="explore"></div><div class="row fill">' +
      btn('openBackup', 'Open project', 'upload', 'outline') +
      btn('how', 'Help', 'help', 'soft') +
      '</div>',
  );
  $('.heroArt').append(render(can(), P, 0, 320, Math.min(P.n, 3)));
  for (const i of [0, 243, 341, 486, 293, 825, 3, 4, 6, 52, 86, 149, 211]) {
    const b = document.createElement('button');
    b.className = 'card';
    b.dataset.act = 'choose:' + i;
    b.append(render(can(), design(i), 0, 180), covers[i][0]);
    $('#explore').append(b);
  }
  try {
    localStorage.setItem('fliq-seen4', 'true');
  } catch {}
}
async function projects() {
  modal(
    'My projects',
    btn('bookmark', 'Save current as a copy', 'plus', 'primary wide') +btn('recover','Recover earlier edits','undo','wide outline')+
      '<p>Saved on this device. Download an editable project from the title menu before switching devices.</p><div id="projects"></div>' +
      btn('openBackup', 'Open .fliq file', 'upload', 'outline wide'),
  );
  try {
    studioSaved = (await data('get', 'projects')) || [];
    if (!$('#projects')) return;
    $('#projects').innerHTML =
      studioSaved
        .map(
          (entry, i) =>
            '<div class="item"><button data-act="restore:' +
            i +
            '"><img alt="" src="' +
            entry.thumb +
            '"><span>' +
            esc(entry.project.name) +
            '</span></button>' +
            btn('forget:' + i, '', 'trash', '', 'Remove saved copy') +
            '</div>',
        )
        .join('') || '<p>Save a copy to revisit it later.</p>';
  } catch {
    toast('Device storage unavailable. Download a project instead.');
  }
}
async function bookmark() {
  const thumb = render(can(), P, 0, 152).toDataURL('image/jpeg', 0.76);
  const record = { thumb, project: JSON.parse(JSON.stringify(P)) };
  try {
    const list = (await data('get', 'projects')) || [];
    list.unshift(record);
    await data('put', 'projects', list);
    await projects();
    toast('Copy saved');
  } catch {
    toast('Not enough storage for another draft.');
  }
}
function restore(i) {
  P = JSON.parse(JSON.stringify(studioSaved[i].project));
  sel = null;
  page = 0;
  zoom = 0;
  tab = 'Templates';
  nextId = Math.max(nextId, ...P.layers.map((o) => o.id + 1));
  dialog.close();
  if (mobile()) collapse();
  commit(true, true);
}
function selectedPhoto() {
  return get()?.kind === 'photo'
    ? get()
    : photos().find((o) => Math.floor(geom(o, P).x / 1000) === page) || photos()[0];
}
function feedGrid(id) {
  feedSource = id;
  modal(
    'Profile grid',
    '<p>Split a single picture into three columns. Tile 01 is the bottom-right image, ready to post first.</p><div class="row fill"><select aria-label="Rows" id="feedRows"><option value="1">3 × 1</option><option value="2">3 × 2</option><option value="3" selected>3 × 3</option><option value="4">3 × 4</option></select><select aria-label="Tile shape" id="feedRatio"><option value="1">Square</option><option value="1.3333333333333333">3:4</option><option value="1.25">4:5</option></select></div><div id="feedTiles"></div><label>Horizontal crop<input id="feedX" type="range" value="50"></label><label>Vertical crop<input id="feedY" type="range" value="50"></label>' +
      btn(
        'feedExport',
        window.FliqDevice ? 'Save tiles to gallery' : 'Download tiles',
        'download',
        'primary wide',
      ) +
      '<p id="feedMsg"></p>',
  );
  for (const el of $$('dialog input,dialog select')) el.oninput = renderFeed;
  renderFeed();
}
function tileAt(index, width) {
  const im = media[feedSource],
    height = Math.round(width * Number($('#feedRatio').value)),
    rows = +$('#feedRows').value;
  const scale = Math.max((3 * width) / im.width, (rows * height) / im.height);
  const x = ((3 * width - im.width * scale) * $('#feedX').value) / 100 - (index % 3) * width;
  const y =
    ((rows * height - im.height * scale) * $('#feedY').value) / 100 - Math.floor(index / 3) * height;
  const tile = bitmap(width, height),
    ctx = tile.getContext('2d');
  ctx.drawImage(im, x, y, im.width * scale, im.height * scale);
  return tile;
}
function renderFeed() {
  const r = +$('#feedRows').value;
  const root = $('#feedTiles');
  root.replaceChildren();
  root.style.maxWidth = Math.min(340, 840 / r / Number($('#feedRatio').value)) + 'px';
  for (let j = 0; j < r * 3; j++) {
    const tile = document.createElement('div');
    tile.dataset.order = num(r * 3 - j - 1);
    tile.append(tileAt(j, 180));
    root.append(tile);
  }
}
async function saveFeed() {
  if (busy) return;
  busy = true;
  const count = 3 * $('#feedRows').value,
    files = [];
  $$('dialog button,dialog select,dialog input').forEach((b) => (b.disabled = true));
  try {
    if (window.FliqDevice) FliqDevice.reset();
    for (let j = 0; j < count; j++) {
      $('#feedMsg').textContent = 'Saving tile ' + (j + 1) + ' of ' + count;
      const blob = await imageBlob(tileAt(count - 1 - j, 1080)),
        name = nameBase() + '-grid-' + num(j) + '.jpg';
      if (window.FliqDevice) await sendBlob(blob, name, 'image/jpeg');
      else files.push(new File([blob], name));
    }
    if (files.length) download(await zip(files), nameBase() + '-grid.zip');
    dialog.close();
    toast('Saved ' + count + ' tiles in posting order');
  } catch (e) {
    toast(e.message);
  } finally {
    busy = false;
    $$('dialog button,dialog select,dialog input').forEach((b) => (b.disabled = false));
  }
}
function exportExtras() {
  const host = $('dialog .stack');
  host.insertAdjacentHTML('afterbegin',sizeOptions());setupSize();
  host.insertAdjacentHTML('beforeend',btn('planner','Caption & schedule','edit','wide soft'));
  host.insertAdjacentHTML(
    'beforeend',
    btn('movie', 'Export video', 'video', 'wide outline') +
      (selectedPhoto() ? btn('split', 'Profile grid', 'templates', 'wide soft') : ''),
  );
  if (clipLayers().length)
    $('#progress').textContent = 'JPG and PNG use still frames. Choose Export video for motion.';
}
function studioAction(a, b, i, o, el) {
  switch (a) {
    case 'studio':
      studioHome();
      break;
    case 'how':
      act('help');
      break;
    case 'bookmark':
      bookmark();
      break;
    case 'restore':
      restore(i);
      break;
    case 'forget':
      modal(
        'Remove this saved copy?',
        '<p>The current canvas and your photos will stay on this device.</p><div class="row">' +
          btn('projects', 'Cancel') +
          btn('forgetYes:' + i, 'Remove', '', 'primary') +
          '</div>',
      );
      break;
    case 'forgetYes':
      studioSaved.splice(i, 1);
      data('put', 'projects', studioSaved)
        .then(projects)
        .catch(() => toast('Could not remove this copy.'));
      break;
    case 'projects':
      projects();
      break;
    case 'openBackup':
      dialog.close();
      act('openProject');
      break;
    case 'choose':
      dialog.close();
      category = 'All';
      query = '';
      applyTemplate(i);
      break;
    case 'explore':
      dialog.close();
      category = 'All';
      query = '';
      openTab('Templates');
      break;
    case 'currentOrder': {
      const picks = photos()
        .filter((o) => !isClip(o.src) && o.role !== 'Logo' && media[o.src])
        .map((o) => o.src);
      if (!picks.length || picks.length > 100) {
        toast('Select 1 to 100 photos.');
        break;
      }
      currentBatch = picks;
      retryBatch = null;
      orderGallery();
      break;
    }
    case 'quickLayout':
    case 'autoNew':
      dialog.close();
      retryBatch = null;
      pick('auto');
      break;
    case 'autoApply':
      useLayout();
      break;
    case 'beginPhoto':
      retryBatch = null;
      dialog.close();
      pick('new');
      break;
    case 'aiNew':
      dialog.close();
      pick('portrait');
      break;
    case 'newMovie':
      dialog.close();
      clipNew = true;
      chooseClip();
      break;
    case 'panoramaNew':
      dialog.close();
      pick('wide');
      break;
    case 'makeFeed':
      dialog.close();
      pick('feed');
      break;
    case 'split':
      feedGrid(selectedPhoto().src);
      break;
    case 'feedExport':
      saveFeed();
      break;
    case 'pack':
      $('#stickers').innerHTML = stickerHTML(b);
      $$('.chips .chip').forEach((v) => v.classList.toggle('active', v.textContent === b));
      break;
    case 'effects':
      effects(o);
      break;
    case 'smartCrop':
      smartCrop(o);
      break;
    case 'fxDownload':
      saveEffectPNG();
      break;
    case 'diagnostics':
      checkDevice();
      break;
    case 'fx':
      updateEffect(i);
      break;
    case 'fxApply':
    case 'fxDuplicate':
      keepEffect(a === 'fxDuplicate');
      break;
    case 'playClip':
      playClips();
      break;
    case 'addClip':
      stopMotion();
      clipNew = false;
      chooseClip();
      break;
    case 'movie':
      motionOptions();
      break;
    case 'record':
    case 'shareMovie':
      recordMotion(a === 'shareMovie');
      break;
    case 'stopExport':
      if (encoding) cancelExport = true;
      else dialog.close();
      break;
    case 'moreTemplates':
      limit += 18;
      tplList();
      break;
    case 'favorite': {
      starred = starred.includes(i) ? starred.filter((j) => j !== i) : starred.concat(i);
      try {
        localStorage.setItem('fliq-favorites', JSON.stringify(starred));
      } catch {}
      tplList();
      break;
    }
    case 'shuffle':
      stopMotion();
      return false;
    default:
      return false;
  }
  return true;
}
let clipNew = false;
function chooseClip() {
  $('#clipFile').value = '';
  $('#clipFile').click();
}
function openNew(name) {
  stopMotion();
  P = design(-1);
  P.name = name;
  sel = null;
  page = zoom = 0;
  pan = false;
  if (mobile()) collapse();
  commit(true, true);
}
function newSingle(id, how) {
  if (how === 'feed') {
    save();
    feedGrid(id);
    return;
  }
  openNew(how === 'wide' ? 'Panorama' : 'Portrait');
  if (how === 'wide') P.n = 3;
  const layer = photo(id, 0, 0, P.n * 1000, 1250);
  P.layers.push(layer);
  sel = layer.id;
  commit(true, true);
  if (how === 'portrait') effects(layer, 0);
}
function templateList() {
  const list = $('#tplList');
  list.innerHTML =
    category === 'Grid' && !query
      ? btn('customGrid', 'Make your own grid', 'templates', 'outline gridButton')
      : '';
  const matches = covers
    .map((v, i) => i)
    .filter(
      (i) =>
        (category === 'All' ||
          category === covers[i][1] ||
          (category === 'Saved' && starred.includes(i))) &&
        covers[i].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
    );
  for (const i of matches.slice(0, limit)) {
    const item = document.createElement('div');
    item.className = 'choice';
    const el = document.createElement('button');
    el.dataset.act = 'template:' + i;
    el.className = 'card wide' + (P.template === i ? ' active' : '');
    const thumb = render(can(), design(i), 0, 188);
    el.append(thumb, covers[i][0]);
    item.append(el);
    item.insertAdjacentHTML(
      'beforeend',
      btn(
        'favorite:' + i,
        starred.includes(i) ? '♥' : '♡',
        '',
        'pin',
        starred.includes(i) ? 'Unsave template' : 'Save template',
      ),
    );
    list.append(item);
  }
  if (matches.length > limit)
    list.insertAdjacentHTML('beforeend', btn('moreTemplates', 'Load more', '', 'gridButton soft'));
  if (!list.children.length)
    list.innerHTML =
      '<p>' +
      (category === 'Saved' ? 'Tap a heart to save a template.' : 'No matches') +
      '</p>' +
      btn('resetSearch', 'Show all');
}

async function checkDevice() {
  if (busy) return;
  modal(
    'Device check',
    '<p>Uses a built-in sample. No photo is uploaded or added to your gallery.</p><div id="checkRows"></div><p id="checkResult">Running checks…</p>',
  );
  const results = $('#checkRows'),
    note = $('#checkResult');
  const tests = [
    [
      'Draft storage',
      async () => {
        const key = 'probe-' + crypto.randomUUID();
        await data('put', key, 'ok');
        try {
          return (await data('get', key)) === 'ok';
        } finally {
          await data('delete', key);
        }
      },
    ],
    [
      'PNG rendering',
      async () => (await imageBlob(render(can(), design(0), 0, 540), 'image/png')).size > 1024,
    ],
    ['Portrait AI', async () => !!(await portraitMasks(media[6])).person],
    [
      'Video encoder support',
      async () => {
        try {
          if (
            (
              await VideoEncoder.isConfigSupported({
                codec: 'avc1.420028',
                width: 720,
                height: 900,
                bitrate: 4500000,
                framerate: 24,
              })
            ).supported
          ) {
            await muxer();
            return true;
          }
        } catch {}
        return (
          !!can().captureStream &&
          ['video/mp4', 'video/webm'].some((t) => MediaRecorder.isTypeSupported(t))
        );
      },
    ],
  ];
  let pass = 0;
  for (const [name, run] of tests) {
    if (!results.isConnected || !dialog.open) return;
    const line = document.createElement('p');
    results.append(line);
    line.textContent = name + ' …';
    let ok = false;
    try {
      ok = await run();
    } catch {}
    if (ok) pass++;
    line.textContent = (ok ? '✓  ' : '×  ') + name;
    line.style.color = ok ? '#96dfb4' : '#ff956f';
  }
  note.textContent =
    pass + ' of ' + tests.length + ' checks passed. Gallery saving and sharing require a manual test.';
}

init().catch((e) => {
  console.error(e);
  toast('Could not start FLIQ. Reload the page to retry.');
});
