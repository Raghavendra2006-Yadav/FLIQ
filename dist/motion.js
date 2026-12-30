// Video layers use the same geometry and compositing code as stills.
const clipURLs = new Map();
const isClip = (id) => media[id]?.tagName === 'VIDEO';
const clipLayers = () => P.layers.filter((o) => o.kind === 'photo' && !o.hidden && isClip(o.src));
let animating = false,
  encoding = false,
  cancelExport = false;
const clipStart = (o) => clamp((o.trim || 0) / 10, 0, Math.max(0.01, media[o.src].duration - 0.05));
const clipEnd = (o) =>
  clamp(
    (o.end || Math.round(media[o.src].duration * 10)) / 10,
    clipStart(o) + 0.05,
    media[o.src].duration,
  );
function eventOnce(el, event, timeout = 12000) {
  return new Promise((yes, no) => {
    const clean = () => {
      clearTimeout(timer);
      el.removeEventListener(event, ok);
      el.removeEventListener('error', fail);
    };
    const ok = () => {
        clean();
        yes();
      },
      fail = () => {
        clean();
        no(Error('Unsupported clip. Try a shorter H.264 MP4.'));
      };
    const timer = setTimeout(fail, timeout);
    el.addEventListener(event, ok);
    el.addEventListener('error', fail);
  });
}
async function videoAsset(blob, id) {
  const video = document.createElement('video'),
    url = URL.createObjectURL(blob);
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.loop = false;
  const loaded = eventOnce(video, 'loadeddata');
  video.src = url;
  try {
    await loaded;
    if (!video.videoWidth || !isFinite(video.duration) || video.duration <= 0)
      throw Error('Invalid video');
    video.width = video.videoWidth;
    video.height = video.videoHeight;
    clipURLs.set(id, url);
    media[id] = video;
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
async function loadAsset(id, blob) {
  if (/^video\//.test(blob.type)) return videoAsset(blob, id);
  const url = URL.createObjectURL(blob);
  try {
    media[id] = await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function importClip(file) {
  if (!file || busy) return;
  if (file.size > 80 * 1024 * 1024) return toast('Pick a clip under 80 MB.');
  const id = 'u' + crypto.randomUUID(),
    target = clipNew ? null : get();
  busy = true;
  try {
    toast('Opening video…');
    const source = /^video\/(mp4|webm|quicktime|3gpp|x-m4v)$/.test(file.type)
      ? file
      : new Blob([file], {
          type: file.name.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4',
        });
    await videoAsset(source, id);
    await data('put', id, source);
    uploads.unshift(id);
    if (clipNew) openNew('Video collage');
    if (target?.kind === 'photo' && !target.locked) {
      replace(target, id);
      commit(false, true);
      if (mobile()) collapse();
    } else {
      const full = !P.layers.some((o) => Math.floor(geom(o, P).x / 1000) === page);
      add(full ? photo(id, 1000 * page, 0, 1000, 1250) : photo(id, 1000 * page + 80, 205, 840, 840));
    }
    toast('Clip added · Adjust to trim or change speed');
  } catch (e) {
    toast(e.message || 'Could not open that clip.');
  } finally {
    busy = false;
  }
}
$('#clipFile').onchange = (e) => importClip(e.target.files[0]);
function clipTools(o) {
  const duration = Math.max(1, Math.floor(media[o.src].duration * 10));
  return (
    '<div class="row fill">' +
    btn('playClip', animating ? 'Pause' : 'Play', 'video', 'primary') +
    btn('addClip', 'Replace', '', 'soft') +
    '</div>' +
    '<p>Clip length ' +
    (duration / 10).toFixed(1) +
    ' s · Choose audio during export</p>' +
    range({ ...o, trim: o.trim || 0 }, 'trim', 'Start (0.1 s)', 0, duration - 1) +
    range({ ...o, end: o.end || duration }, 'end', 'End (0.1 s)', 1, duration) +
    range({ ...o, speed: o.speed || 100 }, 'speed', 'Speed %', 25, 250)
  );
}
function stopMotion() {
  animating = false;
  for (const im of Object.values(media)) if (im.tagName === 'VIDEO') im.pause();
  const b = $('[data-act=playClip]');
  if (b) b.innerHTML = icon('video') + 'Play';
}
function playClips() {
  if (animating) {
    stopMotion();
    return;
  }
  const clips = clipLayers();
  if (!clips.length) return;
  animating = true;
  const seen = new Set();
  for (const o of clips) {
    if (seen.has(o.src)) continue;
    seen.add(o.src);
    const v = media[o.src];
    v.currentTime = clipStart(o);
    v.playbackRate = (o.speed || 100) / 100;
    v.play().catch(() => {
      stopMotion();
      toast('Cannot play this clip.');
    });
  }
  const b = $('[data-act=playClip]');
  if (b) b.innerHTML = icon('video') + 'Pause';
  let last = 0;
  function frame(t) {
    if (!animating) return;
    if (t - last >= 42) {
      last = t;
      for (const o of clips) {
        const v = media[o.src];
        if (v.currentTime >= clipEnd(o) || v.ended) {
          v.currentTime = clipStart(o);
          if (v.paused) v.play().catch(stopMotion);
        }
      }
      if ($('#view')) $$('#view canvas').forEach((c, i) => render(c, P, i, c.width));
      else
        $$('#board canvas').forEach((c, i) => {
          const r = c.getBoundingClientRect();
          if (r.left < innerWidth && r.right > 0) render(c, P, i, c.width);
        });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopMotion();
});
dialog.addEventListener('close', () => {
  if (!dialog.open) stopMotion();
});
async function seekClips(t) {
  const seen = new Set();
  await Promise.all(
    clipLayers().map(async (o) => {
      if (seen.has(o.src)) return;
      seen.add(o.src);
      const v = media[o.src],
        a = clipStart(o),
        b = clipEnd(o),
        next = a + (((t * (o.speed || 100)) / 100) % Math.max(0.05, b - a));
      if (Math.abs(v.currentTime - next) < 0.001 && !v.seeking) return;
      const done = eventOnce(v, 'seeked', 6500);
      v.currentTime = next;
      await done;
    }),
  );
}
function motionOptions() {
  stopMotion();
  modal(
    'Motion export',
    '<div class="stack"><select id="move" aria-label="Movement">' +
      (P.n > 1
        ? '<option value="pan">Continuous swipe</option><option value="cuts">Slideshow</option>'
        : '') +
      Array.from(
        { length: P.n },
        (_, i) => '<option value="' + i + '">Slide ' + num(i) + '</option>',
      ).join('') +
      '</select><select id="quality" aria-label="Resolution"><option value="720">720 px wide</option><option value="1080">1080 px wide</option></select>' +
      '<label>Duration <output>6 s</output><input type="range" id="length" min="1" max="30" value="6"></label>' +
      soundOptions() +
      '<p>24 fps. MP4 where supported, otherwise WebM. Keep the editor open while rendering.</p>' +
      btn('record', 'Export video', 'video', 'wide primary') +
      (window.FliqDevice ? btn('shareMovie', 'Save & share video', 'upload', 'wide soft') : '') +
      btn('stopExport', 'Cancel', '', 'wide outline') +
      '<p id="movieStatus"></p></div>',
  );
  soundEvents();
  $('#length').oninput = (e) => (e.target.previousElementSibling.textContent = e.target.value + ' s');
}
async function muxer() {
  if (!window.Mp4Muxer)
    await new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'vendor/mux.js';
      s.onload = ok;
      s.onerror = no;
      document.head.append(s);
    });
  return window.Mp4Muxer;
}
function motionFrame(c, mode, width, fraction) {
  const index =
    mode === 'pan'
      ? fraction * (P.n - 1)
      : mode === 'cuts'
        ? Math.min(P.n - 1, Math.floor(fraction * P.n))
        : Number(mode);
  render(c, P, index, width, 1, true);
}
async function movie(mode, width, secs, status) {
  const c = bitmap(width, Math.round((width * H(P)) / 2000) * 2),
    fps = 24,
    frames = secs * fps;
  const config = {
    codec: 'avc1.420028',
    width,
    height: c.height,
    bitrate: width === 720 ? 4500000 : 8500000,
    framerate: fps,
    avc: { format: 'avc' },
  };
  let videoConfig = false;
  try {
    videoConfig = (await VideoEncoder.isConfigSupported(config)).supported;
  } catch {}
  const audio = await makeAudio(secs);
  if (!videoConfig || (audio && !audio.config))
    return realtimeMovie(c, mode, width, secs, status, audio);
  const { Muxer, ArrayBufferTarget } = await muxer();
  const target = new ArrayBufferTarget(),
    writer = new Muxer({
      target,
      video: { codec: 'avc', width, height: config.height },
      ...(audio
        ? {
            audio: {
              codec: audio.config.codec === 'opus' ? 'opus' : 'aac',
              numberOfChannels: 2,
              sampleRate: 48000,
            },
            firstTimestampBehavior: 'offset',
          }
        : {}),
      fastStart: 'in-memory',
    });
  let error;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => writer.addVideoChunk(chunk, meta),
    error: (e) => (error = e),
  });
  try {
    encoder.configure(config);
    for (let f = 0; f < frames; f++) {
      if (cancelExport) throw Error('Export cancelled');
      if (error) throw error;
      if (f % 5 === 0) {
        status.textContent = 'Rendering ' + Math.round((f * 100) / frames) + '%';
        await tick();
      }
      await seekClips(f / fps);
      motionFrame(c, mode, width, f / (frames - 1));
      const frame = new VideoFrame(c, {
        timestamp: Math.round((f * 1e6) / fps),
        duration: Math.round(1e6 / fps),
      });
      try {
        encoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
      } finally {
        frame.close();
      }
      if (encoder.encodeQueueSize > 5) await encoder.flush();
    }
    await encoder.flush();
    if (error) throw error;
    if (audio) await encodeMix(audio, writer);
    writer.finalize();
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}
async function realtimeMovie(c, mode, width, secs, status, audio) {
  if (!window.MediaRecorder || !c.captureStream)
    throw Error('Video export needs a newer System WebView.');
  let failure = Error('No supported video encoder.');
  for (const type of ['video/mp4', 'video/webm']) {
    if (!MediaRecorder.isTypeSupported(type)) continue;
    if (cancelExport) throw Error('Export cancelled');
    try {
      const file = await captureMovie(c, mode, width, secs, status, type, audio);
      // Some WebViews advertise support but finalize an empty video.
      // Decode the first frame before committing the file to MediaStore.
      const probe = document.createElement('video');
      const url = URL.createObjectURL(file);
      try {
        probe.muted = true;
        probe.preload = 'auto';
        probe.playsInline = true;
        const ready = eventOnce(probe, 'loadeddata', 8000);
        probe.src = url;
        await ready;
        if (probe.videoWidth && probe.videoHeight) return file;
        throw Error('No video frame');
      } finally {
        probe.removeAttribute('src');
        probe.load();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      if (cancelExport) throw Error('Export cancelled');
      console.warn('Recording failed', type, err);
      failure = Error('Video could not be recorded. Try 720 px with a shorter duration.');
    }
  }
  throw failure;
}
async function captureMovie(c, mode, width, secs, status, type, audio) {
  await seekClips(0);
  motionFrame(c, mode, width, 0);
  const stream = c.captureStream(24),
    parts = [];
  let recorder, ctx, soundtrack;
  try {
    if (audio) {
      ctx = new AudioContext({ sampleRate: 48000 });
      await ctx.resume();
      const output = ctx.createMediaStreamDestination();
      soundtrack = ctx.createBufferSource();
      soundtrack.buffer = audio.mix;
      soundtrack.connect(output);
      stream.addTrack(output.stream.getAudioTracks()[0]);
    }
    recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5500000 });
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    recorder.start();
    soundtrack?.start();
    stream.getVideoTracks()[0]?.requestFrame?.();
    if (clipLayers().length) playClips();
    const start = performance.now();
    for (;;) {
      if (cancelExport) throw Error('Export cancelled');
      const f = Math.min(1, (performance.now() - start) / 1000 / secs);
      motionFrame(c, mode, width, f);
      status.textContent = 'Recording ' + Math.round(100 * f) + '%';
      if (f === 1) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    const done = eventOnce(recorder, 'stop');
    recorder.stop();
    await done;
    if (!parts.length) throw Error('Empty recording. Try a shorter video.');
    return new Blob(parts, { type });
  } finally {
    stopMotion();
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    stream.getTracks().forEach((t) => t.stop());
    if (ctx) await ctx.close();
  }
}
async function recordMotion(share = false) {
  if (encoding || busy) return;
  busy = encoding = true;
  cancelExport = false;
  const controls = $$('dialog button:not([data-act=stopExport]),dialog input,dialog select'),
    status = $('#movieStatus');
  controls.forEach((b) => (b.disabled = true));
  status.textContent = 'Preparing video…';
  try {
    const blob = await movie($('#move').value, +$('#quality').value, +$('#length').value, status);
    if (cancelExport) throw Error('Export cancelled');
    const filename = nameBase() + '.' + blob.type.split('/')[1];
    if (window.FliqDevice) {
      FliqDevice.reset();
      await sendBlob(blob, filename, blob.type);
    } else download(blob, filename);
    dialog.close();
    toast(window.FliqDevice ? 'Saved to Movies/FLIQ' : 'Video exported');
    if (share && window.FliqDevice && !FliqDevice.share()) toast('Share from Movies/FLIQ.');
  } catch (err) {
    status.textContent = err.message || 'Try 720 px or a shorter video.';
  } finally {
    stopMotion();
    busy = encoding = false;
    controls.forEach((b) => (b.disabled = false));
    paint();
  }
}
dialog.addEventListener('cancel', (e) => {
  if (encoding) {
    e.preventDefault();
    cancelExport = true;
  }
});
