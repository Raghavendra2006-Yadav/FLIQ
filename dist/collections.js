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

// 16 art directions × 4 cover systems × 12 different layout sequences.
// Existing template indexes stay stable so that saved projects and favorites survive.
const editionOffset = covers.length;
const editions = [
  ['Off duty', 'Photo dump', 'The weekend', 'Unfiltered', '#feecbe', '#422a22', 17, 2],
  ['Daily log', 'Story', 'Lately', '24 HOURS', '#ef9f98', '#392029', 8, 11],
  ['Monograph', 'Portfolio', 'Selected work', 'PHOTOGRAPHS', '#f3f1ec', '#111110', 11, 6],
  ['Late summer', 'Seasonal', 'SUMMER', 'UNDER THE SUN', '#f4e945', '#163d32', 9, 0],
  ['Powder', 'Outdoor', 'Elevation', 'FIELD REPORT', '#dee9e3', '#1a3a38', 16, 9],
  ['In rotation', 'Trending', 'On repeat', 'CURRENT MOOD', '#d9fc59', '#1d1527', 10, 13],
  ['Slow rituals', 'Wellness', 'Breathe', 'SLOW MORNINGS', '#e5e6d2', '#525a39', 12, 10],
  ['Dew', 'Beauty', 'Skin notes', 'THE ROUTINE', '#fde2db', '#802a3d', 8, 6],
  ['New drop', 'Campaign', 'JUST IN', 'THE COLLECTION', '#ff4d31', '#1b120d', 9, 8],
  ['Spaces', 'Business', 'Open house', 'PROPERTY TOUR', '#f7f0e7', '#254642', 11, 4],
  ['Twelve months', 'Recap', 'My year', 'HIGHLIGHTS', '#221b32', '#f2d8ff', 17, 13],
  ['Together', 'Lifestyle', 'Coffee dates', 'GOOD TIMES', '#542f21', '#ffeecf', 13, 11],
  ['Coastal route', 'Travel', 'A long weekend', 'TRAVEL DIARY', '#ccebea', '#09385b', 8, 5],
  ['A little magic', 'Seasonal', 'Holidays', 'FAMILY ALBUM', '#90213c', '#fff6d9', 12, 13],
  ['Field camera', 'Portfolio', 'CONTACTS', 'THE ARCHIVE', '#23242a', '#ffb15b', 4, 7],
  ['Afterglow', 'Story', 'Last light', 'AFTER HOURS', '#fbc490', '#5b132d', 18, 4],
];
const editionCategories = [...new Set(editions.map((e) => e[1]))].filter((c) => c !== 'Travel');
for (const e of editions)
  for (let i = 1; i <= 48; i++) covers.push([e[0] + ' ' + String(i).padStart(2, '0'), e[1]]);
function editionDesign(index, ratio) {
  const n = index - editionOffset,
    k = n % 12,
    m = Math.floor(n / 12) % 4,
    theme = Math.floor(n / 48);
  const [name, category, title, label, bg, ink, font, start] = editions[theme];
  const p = { name: covers[index][0], template: index, n: 3, ratio, bg, layers: [] };
  const put = (...layers) => p.layers.push(...layers);
  let serial = 0;
  for (let page = 0; page < 3; page++) {
    const left = page * 1000,
      head = page === 0;
    const type = (k + page * (3 + m) + theme * 5) % 12;
    const margin = [42, 18, 69, 36][m],
      gap = 12 + (theme % 3) * 5;
    const top = head ? [306, 0, 121, 223][m] : m === 2 ? 116 : 64;
    const bottom = head ? [68, 279, 258, 100][m] : 93;
    const pool =
      category === 'Beauty'
        ? [6, 2, 13, 3, 11, 4]
        : category === 'Outdoor'
          ? [9, 10, 7, 8, 4, 12]
          : [start, (start + 5) % 15, (start + 8) % 15, (start + 4) % 15, (start + 12) % 15];
    for (const [x, y, w, h] of arrangements[type]) {
      const pos = serial++,
        inset = type === 10 && x > 0;
      const opts = {
        angle: inset ? 6 : 0,
        border: inset ? 14 : 0,
        shadow: inset,
        radius: m === 3 ? 26 : 0,
      };
      if (m === 2 && theme % 2 === 0) opts.look = 'Mono';
      if (type === 0 && m === 3) opts.mask = 2;
      put(
        photo(
          pool[pos % pool.length],
          left + margin + x * (1000 - margin * 2) + gap / 2,
          top + y * (1250 - top - bottom) + gap / 2,
          w * (1000 - margin * 2) - gap,
          h * (1250 - top - bottom) - gap,
          opts,
        ),
      );
    }
    if (head) {
      const y = [169, 1078, 1068, 105][m];
      put(
        words(title, 500, y, 866, [173, 181, 132, 145][m], font, ink, { angle: m === 3 ? -4 : 0 }),
        words(label, 500, m === 0 ? 50 : 1191, 670, 30, 19, ink, { bold: true }),
      );
      if (m === 2) put(words(name.toUpperCase(), 500, 63, 750, 45, 6, ink));
      if (m === 3) put(decor('Star', 829, 144, 82, 82, ink, 12));
    } else {
      put(
        words(label, left + 250, 1191, 385, 28, 19, ink),
        words('0' + (page + 1) + '  /  03', left + 846, 1191, 200, 28, 6, ink),
      );
      if (m === 2) put(words(title, left + 500, 64, 780, 61, font, ink));
    }
    if (m === 0) put(decor('Square', left + 50, head ? 278 : 45, 900, 3, ink));
    if (m === 1 && page < 2) put(decor('Tape', left + 883, 576, 232, 62, '#ebd9a8', -13));
  }
  return p;
}
