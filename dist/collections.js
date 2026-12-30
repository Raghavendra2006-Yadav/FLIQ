// Each series pairs an editorial treatment with twelve editable layouts.
const series = [
  ['Saffron', 'Travel', 'INDIA', '#feefd3', '#9d3314', 4, 4],
  ['At the altar', 'Wedding', 'Forever', '#fff8f4', '#613634', 3, 6],
  ['Wildflower', 'Wedding', 'our day', '#fff6e0', '#5c642e', 2, 3],
  ['The birthday edit', 'Party', 'Birthday', '#f197a3', '#451535', 1, 13],
  ['House party', 'Party', 'AFTER DARK', '#2c1430', '#fff687', 4, 14],
  ['Archive', 'Film', 'NEGATIVES', '#181818', '#e8ae62', 6, 8],
  ['35 mm', 'Film', 'on film', '#262320', '#efe0c8', 2, 12],
  ['Paper notes', 'Scrapbook', 'remember', '#e8d6c3', '#4a2e13', 2, 11],
  ['Field notes', 'Scrapbook', 'Field notes', '#dee3ca', '#304534', 3, 9],
  ['Souvenir', 'Travel', 'POSTCARDS', '#cee0ed', '#07344e', 0, 2],
  ['Sun club', 'Travel', 'SUMMER', '#fee473', '#6c2908', 4, 1],
  ['Night market', 'Food', 'TASTE', '#ab3320', '#fff6df', 4, 11],
  ['Sunday brunch', 'Food', 'Brunch', '#ffead5', '#772c17', 1, 11],
  ['Runway', 'Fashion', 'MODE', '#ebe9e4', '#131313', 1, 6],
  ['Collection', 'Fashion', 'THE EDIT', '#151518', '#ffffff', 0, 8],
  ['Quiet', 'Minimal', 'slow days', '#f3f0ec', '#48433f', 3, 5],
  ['Yearbook', 'Memories', 'best days', '#ebe5fa', '#513781', 2, 13],
  ['Recap', 'Memories', 'RECAP', '#1a2b35', '#c1f2d0', 4, 10],
];
const originalCount = covers.length;
for (const [name, cat] of series)
  for (let j = 0; j < 12; j++) covers.push([name + ' ' + numCollection(j), cat]);
function numCollection(j) {
  return String(j + 1).padStart(2, '0');
}
const arrangements = [
  [[0, 0, 1, 1]],
  [
    [0, 0, 0.58, 1],
    [0.58, 0, 0.42, 0.5],
    [0.58, 0.5, 0.42, 0.5],
  ],
  [
    [0, 0, 1, 0.6],
    [0, 0.6, 0.5, 0.4],
    [0.5, 0.6, 0.5, 0.4],
  ],
  [
    [0, 0, 1, 0.5],
    [0, 0.5, 1, 0.5],
  ],
  [
    [0, 0, 0.5, 1],
    [0.5, 0, 0.5, 1],
  ],
  [
    [0, 0, 0.5, 0.5],
    [0.5, 0, 0.5, 0.5],
    [0, 0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5, 0.5],
  ],
  [
    [0, 0, 0.37, 0.63],
    [0.37, 0, 0.63, 0.63],
    [0, 0.63, 1, 0.37],
  ],
  [
    [0, 0, 0.65, 0.69],
    [0.32, 0.39, 0.68, 0.61],
  ],
  [
    [0, 0, 0.45, 0.4],
    [0, 0.4, 0.45, 0.6],
    [0.45, 0, 0.55, 1],
  ],
  [
    [0, 0, 1, 0.33],
    [0, 0.33, 1, 0.34],
    [0, 0.67, 1, 0.33],
  ],
  [
    [0, 0, 1, 1],
    [0.43, 0.38, 0.48, 0.53],
  ],
  [
    [0, 0.09, 0.31, 0.76],
    [0.31, 0, 0.38, 1],
    [0.69, 0.09, 0.31, 0.76],
  ],
];
function editorialDesign(index, ratio) {
  const v = index - originalCount,
    n = Math.floor(v / 12),
    k = v % 12;
  const [name, cat, label, bg, ink, font, start] = series[n];
  const layers = [],
    add = (o) => layers.push(o);
  let seq = 0;
  for (let j = 0; j < 3; j++) {
    const x = j * 1000,
      method = (k + j * (3 + (n % 4))) % 12,
      layout = arrangements[method];
    const m = [42, 65, 25, 56, 50, 72][n % 6],
      gap = cat === 'Film' ? 21 : 13;
    const bottom = n % 3 === 1,
      title = j === 0,
      area = title ? 895 : 1090;
    const top = title ? (bottom ? 55 : 284) : 72;
    for (const [l, t, w, h] of layout) {
      const inset = (method === 10 || method === 7) && l > 0,
        tilt = cat === 'Scrapbook' || inset;
      let src = (start + seq++ * 7) % 15;
      if (cat === 'Food') src = [11, 3, 4, 11, 5][(seq - 1) % 5];
      add(
        photo(
          src,
          x + m + l * (1000 - 2 * m) + gap / 2,
          top + t * area + gap / 2,
          w * (1000 - 2 * m) - gap,
          h * area - gap,
          {
            border: tilt ? 16 : 0,
            angle: tilt ? ((j + seq) % 2 ? -4 : 4) : 0,
            shadow: tilt,
            look: cat === 'Film' ? 'Film' : n === 13 ? 'Mono' : 'Original',
            radius: cat === 'Party' ? 32 : 0,
            polaroid: inset,
          },
        ),
      );
    }
    if (title) add(words(label, 500, bottom ? 1070 : 139, 875, 178, font, ink));
    if (cat === 'Scrapbook') add(decor('Tape', x + 337, top - 24, 267, 72, '#e0be87', -5));
    if (cat === 'Wedding') add(decor('Heart', x + 831, top - 32, 115, 104, '#c25b50', 12));
    if (cat === 'Party') add(decor('Star', x + 40, top - 34, 133, 133, '#ffdf85', 14));
    if (cat === 'Film') add(decor('Film', x, 0, 1000, 1250, ink));
  }
  return { name: covers[index][0], template: index, ratio, n: 3, bg, layers };
}
