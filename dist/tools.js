// Canvas-wide paint uses project coordinates, including through a video pan.
const blends = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'soft-light',
  'lighten',
  'darken',
  'difference',
];
const isHex = (s) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const washes = [
  ['Sorbet', '#ffb686', '#ff659f'],
  ['Lagoon', '#007c97', '#84f7db'],
  ['After dark', '#150d34', '#8c44cc'],
  ['Print', '#f7e7cb', '#ba8061'],
  ['Moon', '#121822', '#535b75'],
  ['Studio', '#e6e7e8', '#a6b2c7'],
  ['Sunrise', '#ff684b', '#fff486'],
  ['Rose', '#fcdde7', '#a46f91'],
  ['Moss', '#173128', '#b1c89e'],
];
function backdrop(c, p) {
  const w = p.n * 1000,
    h = H(p);
  let paint = p.bg;
  if (isHex(p.tone)) {
    const a = ((p.direction || 0) * Math.PI) / 180,
      dx = Math.cos(a),
      dy = Math.sin(a),
      r = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    paint = p.radial
      ? c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.5)
      : c.createLinearGradient(w / 2 - r * dx, h / 2 - r * dy, w / 2 + r * dx, h / 2 + r * dy);
    paint.addColorStop(0, p.bg);
    paint.addColorStop(1, p.tone);
  }
  c.fillStyle = paint;
  c.fillRect(-1, -1, w + 2, h + 2);
}
function gradientPanel() {
  return (
    '<h3>Gradient across slides</h3><div class="washes">' +
    washes
      .map(
        ([name, a, b], i) =>
          '<button title="' +
          name +
          '" data-act="wash:' +
          i +
          '" style="background:linear-gradient(130deg,' +
          a +
          ',' +
          b +
          ')">' +
          name +
          '</button>',
      )
      .join('') +
    '</div>' +
    '<div class="row"><span>End color</span><input aria-label="End color" type="color" data-prop="tone" value="' +
    (P.tone || '#e49492') +
    '"></div>' +
    range({ direction: P.direction ?? 45 }, 'direction', 'Direction', 0, 360) +
    '<div class="row fill">' +
    btn('radial', P.radial ? 'Linear' : 'Radial', '', 'soft') +
    btn('solid', 'Solid', '', 'outline') +
    '</div>'
  );
}
const overlayNames = [
  'Light leak',
  'Prism',
  'Sun flare',
  'Vignette',
  'Film dust',
  'Contact print',
  'Sparkles',
  'Ruled paper',
  'Halftone',
  'Viewfinder',
  'Grid lines',
  'Soft frame',
];
const overlays = new Map();
function texture(k) {
  if (overlays.has(k)) return overlays.get(k);
  const w = 600,
    h = 750,
    c = bitmap(w, h),
    g = c.getContext('2d');
  let seed = 135;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function glow(x, y, r, color) {
    const t = g.createRadialGradient(x, y, 0, x, y, r);
    t.addColorStop(0, color);
    t.addColorStop(1, color.slice(0, 7) + '00');
    g.fillStyle = t;
    g.fillRect(0, 0, w, h);
  }
  g.strokeStyle = g.fillStyle = '#ffffff';
  g.lineWidth = 2;
  if (k === 0) {
    glow(25, 200, 380, '#ff5f27e6');
    glow(40, 0, 240, '#fff395e6');
    glow(600, 710, 250, '#ff222298');
  }
  if (k === 1)
    for (let i = 0; i < 6; i++)
      glow(
        60 + i * 115,
        700 - i * 125,
        220,
        ['#10ffed90', '#117def84', '#b554f99c', '#ff308775', '#ffe98990', '#fffad8da'][i],
      );
  if (k === 2) {
    glow(490, 130, 320, '#ffe7c2ff');
    for (let i = 0; i < 7; i++) glow(450 - i * 62, 175 + i * 80, 28 + 50 * rnd(), '#fff9a57a');
  }
  if (k === 3) {
    const t = g.createRadialGradient(300, 375, 140, 300, 375, 510);
    t.addColorStop(0, '#17071100');
    t.addColorStop(1, '#170711ee');
    g.fillStyle = t;
    g.fillRect(0, 0, w, h);
  }
  if (k === 4)
    for (let i = 0; i < 1300; i++) {
      g.globalAlpha = rnd();
      g.fillRect(w * rnd(), h * rnd(), rnd() * 3, 1 + rnd() * 3);
    }
  if (k === 5) {
    g.fillStyle = '#151417';
    g.fillRect(0, 0, 38, h);
    g.fillRect(w - 38, 0, 38, h);
    g.fillStyle = '#fff6de';
    for (let i = 0; i < 15; i++) for (let x of [9, w - 29]) g.fillRect(x, 10 + i * 50, 20, 26);
  }
  if (k === 6)
    for (let i = 0; i < 36; i++) {
      g.save();
      g.translate(w * rnd(), h * rnd());
      g.scale(0.4 + rnd(), 0.4 + rnd());
      g.fill(new Path2D('M0 -18 Q2 -2 13 0 Q2 2 0 18 Q-2 2 -13 0 Q-2 -2 0 -18'));
      g.restore();
    }
  if (k === 7) {
    for (let i = 0; i < h; i += 30) g.fillRect(0, i, w, 1);
    g.fillStyle = '#ff9e9e';
    g.fillRect(70, 0, 2, h);
  }
  if (k === 8) {
    g.fillStyle = '#181524';
    for (let x = 0; x < w; x += 11)
      for (let y = 0; y < h; y += 11) {
        g.beginPath();
        g.arc(x, y, (4 * y) / h, 0, 7);
        g.fill();
      }
  }
  if (k === 9) {
    g.lineWidth = 4;
    for (const x of [35, 565])
      for (const y of [45, 705]) {
        g.fillRect(x, y, x > 300 ? -60 : 60, 4);
        g.fillRect(x, y, 4, y > 300 ? -60 : 60);
      }
    g.fillStyle = '#fc653a';
    g.beginPath();
    g.arc(485, 87, 8, 0, 7);
    g.fill();
    g.fillStyle = 'white';
    g.font = '20px monospace';
    g.fillText('REC', 503, 94);
  }
  if (k === 10)
    for (let j = 1; j < 3; j++) {
      g.fillRect(200 * j, 0, 1, h);
      g.fillRect(0, 250 * j, w, 1);
    }
  if (k === 11) {
    g.lineWidth = 45;
    g.strokeStyle = '#fffff3';
    g.strokeRect(0, 0, w, h);
    g.lineWidth = 2;
    g.strokeRect(32, 32, w - 64, h - 64);
  }
  overlays.set(k, c);
  return c;
}
function overlayPanel() {
  const s = overlayNames
    .map(
      (n, i) =>
        '<button class="card" data-act="texture:' +
        i +
        '"><img src="' +
        texture(i).toDataURL() +
        '">' +
        n +
        '</button>',
    )
    .join('');
  return '<h3>Overlays</h3><div class="grid textures">' + s + '</div>';
}
function brandDialog(i = 0) {
  const kits = getLocal('kits', []),
    kit = kits[i] || { name: 'My brand', paper: '#fff6e4', ink: '#271823', accent: '#ff7544', font: 8 };
  modal(
    'Brand kit',
    '<div class="stack"><select id="brandList" aria-label="Choose brand">' +
      options([...kits.map((k) => esc(k.name)), 'New brand'], i) +
      '</select><input id="kitName" maxlength="44" aria-label="Brand name" value="' +
      esc(kit.name) +
      '"><div class="row">' +
      ['paper', 'ink', 'accent']
        .map(
          (k) =>
            '<label>' +
            k.toUpperCase() +
            '<input type="color" id="kit' +
            k +
            '" value="' +
            kit[k] +
            '"></label>',
        )
        .join('') +
      '</div><select id="kitFont" aria-label="Brand font">' +
      options(fontNames, kit.font) +
      '</select><div id="kitSample"></div><div class="row fill">' +
      btn('kitLogo', 'Choose logo', 'upload', 'soft') +
      btn('kitClear', 'Clear logo', '', 'soft') +
      '</div><p>Apply to change all text, shapes and the canvas background. Your existing photos stay in place.</p><div class="row fill">' +
      btn('storeKit', 'Save kit', '', 'outline') +
      btn('applyKit', 'Apply kit', '', 'primary') +
      '</div>' +
      btn('stampKit', 'Add logo to every slide', '', 'wide soft') +
      (kits[i] ? btn('removeKit', 'Delete kit', '', 'wide') : '') +
      '</div>',
  );
  let logo = kit.logo;
  function draft() {
    return {
      name: $('#kitName').value.trim() || 'My brand',
      paper: $('#kitpaper').value,
      ink: $('#kitink').value,
      accent: $('#kitaccent').value,
      font: +$('#kitFont').value,
      logo,
    };
  }
  function show() {
    const d = draft(),
      card = $('#kitSample');
    card.replaceChildren();
    card.style.cssText =
      'background:' +
      d.paper +
      ';color:' +
      d.ink +
      ';font:30px ' +
      fonts[d.font] +
      ';border-bottom:7px solid ' +
      d.accent;
    if (logo && media[logo]) card.append(scaledImage(media[logo], 80));
    card.append(d.name);
  }
  $('#brandList').onchange = (e) => brandDialog(+e.target.value);
  $$('dialog input,#kitFont').forEach((el) => (el.oninput = show));
  $('[data-act=kitLogo]').onclick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const f = input.files[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      try {
        logo = await storeCanvas(scaledImage(await loadImage(url), 1024));
        await save();
        if ($('#kitSample')) show();
      } catch {
        toast('Could not load the logo.');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    input.click();
  };
  $('[data-act=kitClear]').onclick = () => {
    logo = null;
    show();
  };
  const store = () => {
    try {
      kits[i] = draft();
      localStorage.setItem('fliq-kits', JSON.stringify(kits));
      return true;
    } catch {
      toast('Storage full.');
      return false;
    }
  };
  $('[data-act=storeKit]').onclick = () => {
    if (store()) {
      dialog.close();
      toast('Brand kit saved');
    }
  };
  $('[data-act=removeKit]')?.addEventListener('click', () => {
    kits.splice(i, 1);
    localStorage.setItem('fliq-kits', JSON.stringify(kits));
    brandDialog();
  });
  $('[data-act=applyKit]').onclick = () => {
    const d = draft();
    if (!store()) return;
    P.bg = d.paper;
    delete P.tone;
    for (const l of P.layers)
      if (!l.locked) {
        if (l.kind === 'text') {
          l.color = d.ink;
          l.font = d.font;
          if (l.label) l.label = d.accent;
        } else if (l.kind === 'element') l.color = d.accent;
      }
    dialog.close();
    commit(false, true);
  };
  $('[data-act=stampKit]').onclick = () => {
    if (!logo || !media[logo]) return toast('Choose a logo first.');
    if (!store()) return;
    const im = media[logo],
      f = Math.min(175 / im.width, (130 * H(P)) / 1250 / im.height),
      w = im.width * f,
      h = (im.height * f * 1250) / H(P);
    for (let j = 0; j < P.n; j++)
      P.layers.push(photo(logo, 1000 * j + 948 - w, 1198 - h, w, h, { role: 'Logo', locked: true }));
    dialog.close();
    commit(false, true);
    toast('Logo added · Unlock in Layers to move it');
  };
  show();
}

async function myLayouts() {
  modal(
    'My templates',
    '<p>Save the layout, captions and styling with sample pictures in place of your own. Your original draft stays separate.</p>' +
      btn('keepLayout', 'Save current layout', 'plus', 'primary wide') +
      '<div id="customDesigns"></div>',
  );
  const box = $('#customDesigns');
  try {
    const list = (await data('get', 'layouts')) || [];
    if (!box.isConnected) return;
    $('[data-act=keepLayout]').onclick = async () => {
      const fresh = JSON.parse(JSON.stringify(P));
      delete fresh.notes; delete fresh.caption; delete fresh.scheduled;
      fresh.template = -1;
      fresh.layers = fresh.layers.filter((o) => o.role !== 'Logo');
      let n = 0;
      for (const o of fresh.layers)
        if (o.kind === 'photo') {
          replace(o, n++ % 15);
          delete o.role;
          o.locked = false;
        }
      list.unshift(fresh);
      try {
        await data('put', 'layouts', list);
        myLayouts();
      } catch {
        toast('Could not save layout.');
      }
    };
    list.forEach((project, j) => {
      const row = document.createElement('div');
      row.className = 'row';
      const use = document.createElement('button');
      use.append(render(can(), project, 0, 90), project.name);
      use.onclick = () => {
        const used = photos()
          .filter((o) => typeof o.src === 'string' && o.role !== 'Logo')
          .map((o) => o.src);
        P = JSON.parse(JSON.stringify(project));
        for (const o of P.layers) o.id = nextId++;
        photos().forEach((l, i) => {
          if (used[i]) replace(l, used[i]);
        });
        sel = null;
        zoom = page = 0;
        tab = 'Templates';
        dialog.close();
        if (mobile()) collapse();
        commit(true, true);
      };
      const remove = document.createElement('button');
      remove.title = 'Remove';
      remove.innerHTML = icon('trash');
      remove.onclick = async () => {
        if (!remove.dataset.ok) {
          remove.dataset.ok = '1';
          remove.textContent = 'Confirm';
          return;
        }
        list.splice(j, 1);
        await data('put', 'layouts', list);
        myLayouts();
      };
      row.append(use, remove);
      box.append(row);
    });
  } catch {
    box.textContent = 'Storage unavailable.';
  }
}
function cleanExtras(p) {
  const x = {};
  if (typeof p.caption==='string') x.caption=p.caption.slice(0,2200);
  if (Number.isSafeInteger(p.scheduled) && p.scheduled>0 && p.scheduled<1e13) x.scheduled=p.scheduled;
  if (isHex(p.tone)) {
    x.tone = p.tone;
    x.direction = clamp(Number(p.direction) || 0, 0, 360);
    x.radial = !!p.radial;
  }
  if (Array.isArray(p.notes))
    x.notes = p.notes
      .slice(0, 200)
      .filter((n) => n && typeof n.text === 'string' && typeof n.by === 'string')
      .map((n) => ({
        text: n.text.slice(0, 600),
        by: n.by.slice(0, 42),
        page: clamp(Math.floor(+n.page || 0), 0, p.n - 1),
        done: !!n.done,
      }));
  return x;
}
function review() {
  const notes = P.notes || [];
  modal(
    'Project review',
    btn('live', 'Live editing over Wi-Fi', 'layers', 'wide outline') +
      '<p>Leave feedback on a slide. Share the editable .fliq file, including used media, for the next person to open and return. Changes travel with each file.</p><div class="stack"><div class="row fill"><input id="by" maxlength="42" placeholder="Your name" value="' +
      esc(getLocal('reviewer', '')) +
      '"><select id="notePage" aria-label="Slide">' +
      options(
        Array.from({ length: P.n }, (_, j) => 'Slide ' + num(j)),
        page,
      ) +
      '</select></div><textarea id="note" maxlength="600" placeholder="Add a comment"></textarea>' +
      btn('comment', 'Add comment', 'plus', 'wide soft') +
      btn(
        'sendReview',
        window.FliqDevice ? 'Share editable copy' : 'Download editable copy',
        'upload',
        'wide primary',
      ) +
      '</div><div id="notes">' +
      notes
        .map(
          (n, i) =>
            '<div class="note"><b>' +
            esc(n.by) +
            ' · ' +
            num(n.page) +
            '</b><p>' +
            esc(n.text) +
            '</p><div class="row fill">' +
            btn('seeNote:' + i, 'Show slide', '', 'soft') +
            btn('resolve:' + i, n.done ? 'Reopen' : 'Resolve', '', 'outline') +
            '</div></div>',
        )
        .join('') +
      '</div>',
  );
}
function shiftNotes(action, j) {
  if (!P.notes) return;
  if (action === 'removePage') P.notes = P.notes.filter((n) => n.page !== j);
  if (action !== 'addPage')
    for (const n of P.notes) if (n.page > j) n.page += action === 'removePage' ? -1 : 1;
}
function exchangeSlides(i, direction) {
  const j = i + direction;
  if (j < 0 || j >= P.n) return;
  for (const l of P.layers) {
    const k = Math.floor(geom(l, P).x / 1000);
    if (k === i || k === j) l.x += (k === i ? direction : -direction) * 1000;
  }
  for (const n of P.notes || []) n.page = n.page === i ? j : n.page === j ? i : n.page;
  page = j;
  sel = null;
  commit(true, true);
  focusPage(j);
}
function extraAction(a, b, i, o) {
  switch (a) {
    case 'brandKit':
      brandDialog();
      break;
    case 'myLayouts':
      myLayouts();
      break;
    case 'concept':
      dialog.close();
      pick('concept');
      break;
    case 'useConcept':
      suggested = concept;
      useLayout();
      break;
    case 'sepAI':
    case 'typeAI':
      splitPerson(o, a === 'typeAI');
      break;
    case 'texture':
      add({
        ...decor('Overlay', page * 1000, 0, 1000, 1250),
        texture: i,
        alpha: i === 5 ? 100 : 83,
        role: overlayNames[i],
      });
      break;
    case 'wash':
      [, P.bg, P.tone] = washes[i];
      P.direction = 45;
      P.radial = false;
      commit(false, true);
      break;
    case 'radial':
      P.radial = !P.radial;
      P.tone ||= '#e49492';
      commit(false, true);
      break;
    case 'solid':
      delete P.tone;
      delete P.radial;
      commit(false, true);
      break;
    case 'review':
      review();
      break;
    case 'comment': {
      const t = $('#note').value.trim(),
        by = $('#by').value.trim() || 'Guest';
      if (!t) {
        $('#note').focus();
        break;
      }
      if ((P.notes || []).length >= 200) {
        toast('This project has 200 comments.');
        break;
      }
      try {
        localStorage.setItem('fliq-reviewer', JSON.stringify(by));
      } catch {}
      (P.notes ||= []).unshift({ text: t, page: +$('#notePage').value, by, done: false });
      commit();
      review();
      break;
    }
    case 'resolve':
      P.notes[i].done = !P.notes[i].done;
      commit();
      review();
      break;
    case 'seeNote':
      dialog.close();
      focusPage(P.notes[i].page);
      break;
    case 'sendReview':
      dialog.close();
      saveProject(true);
      break;
    case 'slideLeft':
    case 'slideRight':
      exchangeSlides(i, a === 'slideLeft' ? -1 : 1);
      break;
    case 'instagram':
    case 'tiktok':
      exportFiles(a);
      break;
    default:
      return false;
  }
  return true;
}
