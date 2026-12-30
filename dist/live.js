// Optional direct two-editor session. There is no signaling service, STUN
// server or relay. The user transfers the invitation and answer explicitly.
// Source files never enter the channel. Each editor opens the same .fliq first.
let link = null;
const numericFields = [
  'x',
  'y',
  'w',
  'h',
  'angle',
  'alpha',
  'font',
  'px',
  'py',
  'zoom',
  'light',
  'contrast',
  'sat',
  'radius',
  'border',
  'mask',
  'blend',
  'exposure','hue','warmth','speed',
  'trim',
  'end',
];
const flagFields = ['fit','hidden', 'bold', 'shadow', 'flip', 'torn', 'polaroid', 'outline', 'locked'];
const textFields = ['text', 'color', 'look', 'label'];
const liveFields = [...numericFields, ...flagFields, ...textFields];
function projectStructure() {
  return JSON.stringify([P.n, P.ratio, P.layers.map((o) => [o.id, o.kind, o.src, o.shape])]);
}
function peerData() {
  const view = {
    bg: P.bg,
    ...cleanExtras({...P,caption:null,scheduled:null}),
    layers: P.layers.map((o) =>
      Object.fromEntries(liveFields.filter((f) => Object.hasOwn(o, f)).map((k) => [k, o[k]])),
    ),
  };
  return view;
}
async function sessionKey() {
  const basis = [
    P.name,
    P.n,
    P.ratio,
    P.layers.map((o) => [
      o.kind,
      o.shape,
      typeof o.src === 'string' ? [media[o.src]?.width, media[o.src]?.height] : o.src,
    ]),
    peerData(),
  ];
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(basis)));
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('');
}
function endSession(reason = '') {
  const old = link;
  link = null;
  if (old) {
    clearTimeout(old.timeout);
    clearTimeout(old.pendingTimer);
    old.channel?.close();
    old.pc.close();
  }
  $('#liveMark')?.remove();
  if (reason) toast(reason);
}
function sendEdit() {
  if (!link) return;
  if (link.struct !== projectStructure()) {
    endSession('Live session ended · Layer list changed');
    return;
  }
  if (!link.active) return;
  const next = peerData(),
    prev = link.prev,
    ops = [];
  next.layers.forEach((o, i) => {
    for (const k of liveFields) if (prev.layers[i][k] !== o[k]) ops.push([i, k, o[k] ?? null]);
  });
  for (const key of ['bg', 'tone', 'direction', 'radial', 'notes']) {
    if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) ops.push([-1, key, next[key] ?? null]);
  }
  if (!ops.length) return;
  const packet = JSON.stringify({ ops, clock: ++link.clock });
  if (new TextEncoder().encode(packet).length > 60000) {
    endSession('Change too large. Share an editable copy.');
    return;
  }
  try {
    link.channel.send(packet);
    for (const [i, k] of ops) link.versions.set(i + ':' + k, [link.clock, link.host]);
    link.prev = next;
  } catch {
    endSession('Live session disconnected.');
  }
}
function remoteValue(field, v) {
  if (v === null)
    return [
      'tone',
      'direction',
      'radial',
      'notes',
      'label',
      'blend',
      'mask',
      'exposure','hue','warmth','speed',
      'trim',
      'end',
      ...flagFields,
    ].includes(field);
  if (numericFields.includes(field) || field === 'direction') {
    if (!Number.isFinite(v) || Math.abs(v) > 50000) return false;
    if (['w', 'h', 'zoom', 'speed'].includes(field)) return v > 0;
    if (field === 'font') return Number.isInteger(v) && !!fonts[v];
    if (field === 'radius' || field === 'border') return v >= 0 && v < 2000;
    return true;
  }
  if (flagFields.includes(field) || field === 'radial') return typeof v === 'boolean';
  if (field === 'look') return typeof v === 'string' && Object.hasOwn(looks, v);
  if (field === 'notes') return Array.isArray(v) && v.length <= 200;
  if (field === 'text') return typeof v === 'string' && v.length <= 20000;
  if (field === 'label' && !v) return true;
  return ['bg', 'tone', 'color', 'label'].includes(field) && isHex(v);
}
function receiveEdit(peer, raw) {
  if (link !== peer) return;
  if (typeof raw !== 'string' || raw.length > 60000) throw Error();
  const packet = JSON.parse(raw);
  if (!peer.active) {
    if (
      !packet.key ||
      packet.key !== peer.key ||
      peer.struct !== projectStructure() ||
      JSON.stringify(peer.prev) !== JSON.stringify(peerData())
    )
      throw Error('Mismatch');
    peer.active = true;
    clearTimeout(peer.timeout);
    if ($('#pairing')) dialog.close();
    $('#file').insertAdjacentHTML('afterend', '<button id="liveMark" data-act="live">● Live</button>');
    toast('Connected · Edits to existing layers are shared');
    return;
  }
  if (
    !Array.isArray(packet.ops) ||
    packet.ops.length > 5000 ||
    !Number.isSafeInteger(packet.clock) ||
    packet.clock < 1
  )
    throw Error();
  peer.queue.push(packet);
  if (peer.queue.length > 100) throw Error();
  flushRemote(peer);
}
function flushRemote(peer) {
  if (link !== peer) return;
  clearTimeout(peer.pendingTimer);
  if (
    drag ||
    busy ||
    (window.FliqDevice && writing) ||
    document.activeElement?.matches('input,textarea,select') ||
    (dialog.open && !$('#notes') && !$('#pairing'))
  ) {
    peer.pendingTimer = setTimeout(() => flushRemote(peer), 250);
    return;
  }
  if (peer.struct !== projectStructure()) {
    endSession('Project changed · Live session ended');
    return;
  }
  let dirty = false;
  for (const { ops, clock } of peer.queue.splice(0)) {
    peer.clock = Math.max(clock, peer.clock);
    for (const [i, k, v] of ops) {
      if (
        !Number.isInteger(i) ||
        typeof k !== 'string' ||
        (i === -1
          ? !['bg', 'tone', 'direction', 'radial', 'notes'].includes(k)
          : !P.layers[i] || !liveFields.includes(k)) ||
        !remoteValue(k, v)
      )
        continue;
      if (k === 'text' && P.layers[i].kind !== 'text') continue;
      const key = i + ':' + k,
        [last, host] = peer.versions.get(key) || [0, false];
      if (clock < last || (clock === last && host)) continue;
      peer.versions.set(key, [clock, !peer.host]);
      const target = i === -1 ? P : P.layers[i];
      if (v === null) delete target[k];
      else target[k] = k === 'notes' ? cleanExtras({ notes: v, n: P.n }).notes : v;
      dirty = true;
    }
  }
  if (dirty) {
    peer.prev = peerData();
    commit(false, true);
    if ($('#notes') && dialog.open && !$('#note').value) review();
  }
}
function attachChannel(peer, ch) {
  if (peer.channel) {
    ch.close();
    return;
  }
  peer.channel = ch;
  ch.onopen = () => {
    if (link === peer) ch.send(JSON.stringify({ key: peer.key }));
  };
  ch.onclose = () => {
    if (link === peer) endSession('Peer disconnected.');
  };
  ch.onmessage = (e) => {
    try {
      receiveEdit(peer, e.data);
    } catch (err) {
      endSession(
        err.message === 'Mismatch'
          ? 'Open the same saved design on both devices.'
          : 'Live session stopped.',
      );
    }
  };
}
function pairing() {
  const info =
    '<p>Open the same project on two devices on a trusted Wi-Fi network. Share codes privately. They include local connection details. No server or file upload.</p><p>Sync existing layer positions, text, colors, adjustments and review notes. Adding or removing layers ends the session.</p>';
  modal(
    'Live editing',
    '<div id="pairing" class="stack">' +
      info +
      (link?.active
        ? '<p>Connected to one editor.</p>'
        : !link
          ? btn('hostPeer', 'Create invitation', 'plus', 'wide primary') +
            '<textarea id="remoteCode" placeholder="Paste an invitation here"></textarea>' +
            btn('joinPeer', 'Join with invitation', '', 'wide outline')
          : '<label>' +
            (link.host ? 'Send invitation to the other editor' : 'Send answer back to the host') +
            '</label><textarea readonly id="localCode"></textarea>' +
            btn('copyCode', 'Copy code', 'copy', 'wide soft') +
            (link.host
              ? '<textarea id="remoteCode" placeholder="Paste their answer here"></textarea>' +
                btn('finishPeer', 'Connect', '', 'wide primary')
              : '<p>Waiting for the host…</p>')) +
      (link ? btn('stopPeer', 'End session', '', 'wide outline') : '') +
      '<p id="peerStatus"></p></div>',
  );
  if ($('#localCode')) $('#localCode').value = link.code || '';
}
function parseInvite(raw, type) {
  if (!raw.startsWith('FLIQ3-') || raw.length > 30000) throw Error();
  const sdp = atob(raw.slice(6));
  if (
    !sdp.includes('m=application ') ||
    /^m=(audio|video)/m.test(sdp) ||
    !sdp.includes('a=fingerprint:')
  )
    throw Error();
  return { type, sdp };
}
async function startPeer(host) {
  const code = $('#remoteCode')?.value.trim();
  endSession();
  try {
    const pc = new RTCPeerConnection({ iceServers: [] });
    const peer = (link = {
      pc,
      host,
      prev: peerData(),
      struct: projectStructure(),
      versions: new Map(),
      queue: [],
      clock: 0,
    });
    peer.timeout = setTimeout(() => {
      if (link === peer) {
        endSession('Invitation expired.');
        if ($('#pairing')) pairing();
      }
    }, 240000);
    peer.key = await sessionKey();
    if (link !== peer) return;
    if (host) attachChannel(peer, pc.createDataChannel('layout'));
    else {
      pc.ondatachannel = (e) => attachChannel(peer, e.channel);
      await pc.setRemoteDescription(parseInvite(code, 'offer'));
    }
    await pc.setLocalDescription(host ? await pc.createOffer() : await pc.createAnswer());
    if (pc.iceGatheringState !== 'complete')
      await new Promise((ok) => {
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') ok();
        };
        setTimeout(ok, 3500);
      });
    if (link !== peer) return;
    if (!pc.localDescription.sdp.includes('a=candidate:')) throw Error();
    peer.code = 'FLIQ3-' + btoa(pc.localDescription.sdp);
    pairing();
  } catch {
    endSession();
    pairing();
    $('#peerStatus').textContent =
      'Check the invitation and Wi-Fi. If pairing is unavailable, share an editable copy.';
  }
}
function liveAction(a) {
  switch (a) {
    case 'live':
      pairing();
      break;
    case 'hostPeer':
    case 'joinPeer':
      startPeer(a === 'hostPeer');
      break;
    case 'copyCode': {
      const t = $('#localCode');
      t.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {}
      $('#peerStatus').textContent = ok ? 'Code copied' : 'Long press the selected code to copy.';
      break;
    }
    case 'finishPeer': {
      try {
        const answer = parseInvite($('#remoteCode').value.trim(), 'answer');
        $('#peerStatus').textContent = 'Connecting…';
        link.pc.setRemoteDescription(answer).catch(() => {
          if ($('#peerStatus')) $('#peerStatus').textContent = 'Check the answer.';
        });
      } catch {
        $('#peerStatus').textContent = 'Paste the answer from your collaborator.';
      }
      break;
    }
    case 'stopPeer':
      endSession();
      dialog.close();
      break;
    default:
      return false;
  }
  return true;
}
window.addEventListener('pagehide', () => endSession());
