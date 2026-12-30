// Render only audio provided by the editor user. No network or microphone.
function soundOptions() {
  return (
    '<select aria-label="Soundtrack" id="sound"><option value="mute">No sound</option>' +
    clipLayers()
      .map((_, i) => '<option value="' + i + '">Audio from clip ' + (i + 1) + '</option>')
      .join('') +
    '<option value="file">Choose an audio file</option></select>' +
    '<div id="soundTools" hidden><input type="file" id="musicFile" accept="audio/*" hidden><div class="row fill"><label>Volume<input type="range" id="level" min="0" max="100" value="90"></label><label id="offsetLabel">Start (seconds)<input type="number" id="musicStart" min="0" max="600" step=".1" value="0"></label></div><label><input type="checkbox" checked id="fade"> Fade out</label><p>Audio loops to fill the video. File selection applies to this export only.</p></div>'
  );
}
function soundEvents() {
  const choose = $('#sound'),
    input = $('#musicFile');
  choose.onchange = () => {
    $('#soundTools').hidden = choose.value === 'mute';
    $('#offsetLabel').hidden = choose.value !== 'file';
    if (choose.value === 'file') {
      input.hidden = false;
      input.click();
    } else input.hidden = true;
  };
}
async function makeAudio(secs) {
  const id = $('#sound')?.value || 'mute';
  if (id === 'mute') return null;
  const o = id === 'file' ? null : clipLayers()[+id];
  const file = o ? await data('get', o.src) : $('#musicFile').files[0];
  if (!file) throw Error('Choose an audio file first.');
  if (!o && file.size > 25 * 1024 * 1024) throw Error('Choose an audio file under 25 MB.');
  const ctx = new OfflineAudioContext(2, secs * 48000, 48000);
  let buffer;
  try {
    buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw Error('No readable audio track. Select a different clip or audio file.');
  }
  const start = o ? clipStart(o) : Math.max(0, Number($('#musicStart').value)),
    end = o ? Math.min(buffer.duration, clipEnd(o)) : buffer.duration;
  if (start >= end) throw Error('Audio starts after the end of the track.');
  const track = ctx.createBufferSource(),
    gain = ctx.createGain();
  track.buffer = buffer;
  track.loop = true;
  track.loopStart = start;
  track.loopEnd = end;
  track.playbackRate.value = o ? (o.speed || 100) / 100 : 1;
  const level = Number($('#level').value) / 100;
  gain.gain.setValueAtTime(level, 0);
  if ($('#fade').checked) {
    gain.gain.setValueAtTime(level, Math.max(0, secs - 0.45));
    gain.gain.linearRampToValueAtTime(0, secs);
  }
  track.connect(gain);
  gain.connect(ctx.destination);
  track.start(0, start);
  const mix = await ctx.startRendering();
  const config = { sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 };
  for (const codec of ['mp4a.40.2', 'opus']) {
    try {
      if ((await AudioEncoder.isConfigSupported({ ...config, codec })).supported)
        return { mix, config: { ...config, codec } };
    } catch {}
  }
  return { mix };
}
async function encodeMix(audio, writer) {
  const { mix, config } = audio;
  let error;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => writer.addAudioChunk(chunk, meta),
    error: (e) => (error = e),
  });
  try {
    encoder.configure(config);
    const hop = config.codec === 'opus' ? 960 : 1024;
    for (let i = 0; i < mix.length; i += hop) {
      if (cancelExport) throw Error('Export cancelled');
      if (error) throw error;
      const size = Math.min(hop, mix.length - i),
        data = new Float32Array(size * 2);
      for (let ch = 0; ch < 2; ch++) data.set(mix.getChannelData(ch).subarray(i, i + size), size * ch);
      const frame = new AudioData({
        data,
        format: 'f32-planar',
        numberOfFrames: size,
        numberOfChannels: 2,
        sampleRate: 48000,
        timestamp: Math.round((i * 1e6) / 48000),
      });
      try {
        encoder.encode(frame);
      } finally {
        frame.close();
      }
      if (encoder.encodeQueueSize > 32) {
        await encoder.flush();
        await tick();
      }
    }
    await encoder.flush();
    if (error) throw error;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}
