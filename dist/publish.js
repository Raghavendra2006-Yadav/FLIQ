// Only explicit actions in these two panels contact a configured server.
let studioLink = null;
function connectionFields(gallery = false) {
  return (
    '<details class="connect"><summary>' +
    (gallery ? 'Online gallery' : 'Instagram publishing') +
    '</summary><p>Optional self-hosted FLIQ server. Use a trusted HTTPS address and its access key. Never enter an Instagram password or Meta token. Keys stay in memory.' +
    (gallery ? ' Leave key empty to browse.' : '') +
    '</p><div class="stack"><input type="url" id="originBox" placeholder="https://your-server" aria-label="Server URL"><input id="linkKey" type="password" autocomplete="off" aria-label="Server access key" placeholder="FLIQ access key">' +
    btn('linkStudio', 'Connect', '', 'outline wide') +
    btn('forgetServer', 'Disconnect', '', 'soft wide') +
    '</div></details><p id="linkState" role="status"></p><div id="remoteItems" class="stack"></div>'
  );
}
async function studioRequest(link, path, body, method = body ? 'POST' : 'GET') {
  const headers = {};
  if (link.key) headers.Authorization = 'Bearer ' + link.key;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(link.origin + '/fliq/v1/' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok)
    throw Error(
      {
        401: 'Check your FLIQ key.',
        403: 'This key cannot perform this action.',
        413: 'Selection is too large for this server.',
      }[response.status] || 'Request failed. Check settings and job status before retrying.',
    );
  return response.json();
}
function setupLink(renderRemote) {
  const state = $('#linkState'),
    host = $('#remoteItems');
  if (studioLink) $('#originBox').value = studioLink.origin;
  async function show() {
    host.replaceChildren();
    state.textContent = studioLink
      ? 'Connected to ' + studioLink.origin
      : 'Offline · No server connected';
    if (studioLink)
      try {
        await renderRemote(studioLink, host, state, show);
      } catch (e) {
        state.textContent = e.message;
      }
  }
  $('[data-act=linkStudio]').onclick = async () => {
    try {
      const url = new URL($('#originBox').value.trim());
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      )
        throw Error('Enter an HTTPS origin only.');
      const link = { origin: url.origin, key: $('#linkKey').value.trim() };
      const info = await studioRequest(link, 'status');
      if (!state.isConnected) return;
      if (info.fliq !== 1) throw Error('Unsupported server.');
      studioLink = {
        ...link,
        writer: info.writer === true,
        account: typeof info.account === 'string' ? info.account : '',
      };
      $('#linkKey').value = '';
      $('.connect').open = false;
      show();
    } catch (e) {
      state.textContent = e.message;
    }
  };
  $('[data-act=forgetServer]').onclick = () => {
    studioLink = null;
    $('#linkKey').value = '';
    $('#originBox').value = '';
    show();
  };
  show();
}
function remoteButton(host, label, handler) {
  const b = document.createElement('button');
  b.className = 'soft wide';
  b.textContent = label;
  b.onclick = async () => {
    b.disabled = true;
    try {
      await handler();
    } catch (e) {
      toast(e.message);
    } finally {
      b.disabled = false;
    }
  };
  host.append(b);
  return b;
}
function exchange() {
  modal(
    'Community templates',
    '<p>Share a reusable design. Only the title below, sample photos, placeholder text and styling are included.</p><div class="stack"><input maxlength="60" id="designTitle" aria-label="Public title" value="My layout">' +
      btn(
        'layoutFile',
        window.FliqDevice ? 'Share layout file' : 'Download layout file',
        'upload',
        'primary wide',
      ) +
      btn('installLayout', 'Import layout file', '', 'soft wide') +
      '</div>' +
      connectionFields(true),
  );
  const create = () => publicLayout(P, $('#designTitle').value);
  $('[data-act=layoutFile]').onclick = async () => {
    try {
      const file = new Blob([JSON.stringify({ fliq: 1, project: create(), photos: {} })], {
        type: 'application/octet-stream',
      });
      if (window.FliqDevice) {
        FliqDevice.reset();
        await sendBlob(file, 'FLIQ-layout.fliq', file.type);
        FliqDevice.share();
      } else download(file, 'FLIQ-layout.fliq');
    } catch (e) {
      toast(e.message);
    }
  };
  const install = async (d) => {
    const item = publicLayout(d, d.name),
      list = (await data('get', 'layouts')) || [];
    list.unshift(item);
    await data('put', 'layouts', list);
    myLayouts();
  };
  $('[data-act=installLayout]').onclick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.fliq,.json,application/octet-stream,application/json';
    input.onchange = async () => {
      try {
        const f = input.files[0];
        if (f.size > 550000) throw Error();
        const raw = JSON.parse(await f.text());
        if (raw.fliq !== 1) throw Error();
        await install(raw.project);
      } catch {
        toast('Choose a valid FLIQ layout file.');
      }
    };
    input.click();
  };
  setupLink(async (link, host, state, refresh) => {
    if (link.writer)
      remoteButton(host, 'Publish layout publicly', async () => {
        const template = create();
        if (
          confirm('Publish “' + template.name + '” for anyone to download from ' + link.origin + '?')
        ) {
          await studioRequest(link, 'templates', template);
          refresh();
        }
      });
    const { templates } = await studioRequest(link, 'templates');
    if (!host.isConnected || link !== studioLink) return;
    if (!templates.length) state.textContent += ' · No layouts yet';
    for (const raw of templates.slice(0, 50)) {
      const d = publicLayout(raw, raw.name);
      const b = remoteButton(host, 'Save · ' + d.name, () => install(d));
      b.prepend(render(can(), d, 0, 68));
    }
  });
}
function openPlanner() {
  const t = new Date(P.scheduled || Date.now() + 3600000);
  modal(
    'Caption & schedule',
    '<div class="stack"><textarea id="postText" maxlength="2200" rows="5" aria-label="Caption" placeholder="Write a caption…"></textarea><div class="row fill">' +
      btn('copyPost', 'Copy caption', '', 'soft') +
      btn('draftPost', 'Save draft', '', 'primary') +
      '</div><label>Local time<input type="datetime-local" id="postTime"></label>' +
      (window.FliqDevice?.reminder
        ? btn('addEvent', 'Add a calendar reminder', '', 'wide outline')
        : '') +
      '</div><p>Saving keeps the caption and time in your editable project. Share sends the caption to compatible apps. A reminder opens your calendar. Neither action posts automatically.</p>' +
      connectionFields(),
  );
  const cap = $('#postText'),
    time = $('#postTime');
  cap.value = P.caption || '';
  time.value = new Date(+t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const savePost = () => {
    P.caption = cap.value;
    P.scheduled = Date.parse(time.value) || 0;
    commit();
  };
  $('[data-act=draftPost]').onclick = () => {
    savePost();
    toast('Caption and time added to draft');
  };
  $('[data-act=copyPost]').onclick = async () => {
    try {
      await navigator.clipboard.writeText(cap.value);
      toast('Caption copied');
    } catch {
      cap.select();
      toast('Choose Copy to copy the selected caption');
    }
  };
  if (window.FliqDevice?.reminder)
    $('[data-act=addEvent]').onclick = () => {
      if (!(Date.parse(time.value) > Date.now())) return toast('Choose a future time.');
      savePost();
      FliqDevice.reminder(P.caption, P.scheduled);
    };
  setupLink(async (link, host, state, refresh) => {
    if (!link.account) {
      state.textContent += ' · No publisher for this key';
      return;
    }
    const account = link.account;
    remoteButton(host, 'Schedule on Instagram · ' + account, async () => {
      const when = Date.parse(time.value),
        caption = cap.value;
      if (!(when > Date.now() + 60000)) throw Error('Choose at least two minutes from now.');
      if (![0, 1, 4, 5].includes(P.ratio)) throw Error('Use 4:5, square, wide or landscape.');
      if (P.layers.some((o) => o.kind === 'photo' && isClip(o.src)))
        throw Error('Scheduling supports stills only.');
      if (
        !confirm(
          'Upload ' +
            P.n +
            ' rendered slides and the caption to ' +
            link.origin +
            ' for automatic publication to ' +
            account +
            ' on ' +
            new Date(when).toLocaleString() +
            '?',
        )
      )
        return;
      const slides = [];
      let total = 0;
      for (let i = 0; i < P.n; i++) {
        if (!state.isConnected || studioLink !== link) return;
        state.textContent = 'Rendering slide ' + (i + 1) + ' of ' + P.n;
        const canvas = await renderPhotoExport(i),
          jpg = canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
        canvas.width = 1;
        total += jpg.length;
        if (total > 40000000) throw Error('Try fewer slides.');
        slides.push(jpg);
      }
      if (!state.isConnected || studioLink !== link) return;
      state.textContent = 'Uploading…';
      await studioRequest(link, 'jobs', { when, caption, slides, account });
      refresh();
    });
    remoteButton(host, 'Refresh scheduled posts', refresh);
    const { jobs } = await studioRequest(link, 'jobs');
    if (!host.isConnected || link !== studioLink) return;
    for (const j of jobs) {
      const label = document.createElement('span');
      label.textContent = new Date(j.when).toLocaleString() + ' · ' + j.status;
      host.append(label);
      if (j.status === 'queued' && /^[a-f0-9-]{36}$/.test(j.id))
        remoteButton(host, 'Cancel this post', async () => {
          await studioRequest(link, 'jobs/' + j.id, null, 'DELETE');
          refresh();
        });
    }
  });
}
