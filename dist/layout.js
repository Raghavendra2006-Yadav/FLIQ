// Use the same allow-list before upload, in the gallery and on receipt.
// Never reuse project identifiers, personal text, notes, fonts or image bytes.
function publicLayout(p, title) {
  const color = (s) => typeof s === 'string' && /^#[a-f0-9]{6}$/i.test(s);
  const valid = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
  if (
    !p ||
    !valid(p.n, 1, 20) ||
    !valid(p.ratio, 0, 5) ||
    !color(p.bg) ||
    !Array.isArray(p.layers) ||
    p.layers.length > 600
  )
    throw Error('Invalid design.');
  const q = {
    name: String(title || 'Shared layout')
      .trim()
      .slice(0, 60),
    n: p.n,
    ratio: p.ratio,
    bg: p.bg,
    template: -1,
    layers: [],
  };
  if (color(p.tone))
    Object.assign(q, {
      tone: p.tone,
      direction: valid(p.direction, 0, 360) ? p.direction : 0,
      radial: !!p.radial,
    });
  let idx = 0;
  for (const o of p.layers) {
    if (o.role === 'Logo' || o.hidden) continue;
    if (
      !['text', 'element', 'photo'].includes(o.kind) ||
      !['x', 'y', 'w', 'h', 'angle', 'alpha'].every(
        (k) => Number.isFinite(o[k]) && Math.abs(o[k]) <= 50000,
      ) ||
      o.w <= 0 ||
      o.h <= 0
    )
      throw Error('Invalid layer.');
    const r = {
      kind: o.kind,
      id: q.layers.length + 1,
      x: o.x,
      y: o.y,
      w: o.w,
      h: o.h,
      angle: o.angle,
      alpha: o.alpha,
    };
    if (o.kind === 'photo')
      Object.assign(r, {
        src: idx++ % 15,
        zoom: 100,
        px: 0,
        py: 0,
        look: 'Original',
        light: 100,
        sat: 100,
        contrast: 100,
        border: 0,
        radius: 0,
      });
    if (o.kind === 'text')
      Object.assign(r, { text: 'Your story', font: valid(o.font, 0, 19) ? o.font : 0 });
    if (o.kind === 'element')
      r.shape =
        typeof o.shape === 'string' && /^[A-Za-z0-9 -]{1,50}$/.test(o.shape) ? o.shape : 'Square';
    for (const k of ['border', 'radius', 'tracking', 'spacing'])
      if (Number.isFinite(o[k]) && Math.abs(o[k]) <= 1500) r[k] = Math.abs(o[k]);
    for (const k of ['color', 'frame', 'label', 'stroke']) if (color(o[k])) r[k] = o[k];
    for (const k of ['bold', 'italic', 'shadow', 'torn', 'polaroid', 'circle', 'flip'])
      if (o[k] === true) r[k] = true;
    q.layers.push(r);
  }
  if (!q.layers.length) throw Error('Add a layer before sharing.');
  return q;
}
if (typeof module !== 'undefined') module.exports = publicLayout;
