// One muggu idea per day, the same for everyone, worked out on the phone (no server).
export const THEMES = [
  'lotus', 'star', 'diya', 'knot', 'peacock', 'sun',
  'mango', 'butterfly', 'creeper', 'conch', 'fish', 'parrot'
];

// Sunday first: weekday mornings are quick, the weekend is grander.
const GRIDS = [
  { gridPattern: 'sandhu', dotCount: 11 },
  { gridPattern: 'sandhu', dotCount: 5 },
  { gridPattern: 'ner', dotCount: 5 },
  { gridPattern: 'sandhu', dotCount: 7 },
  { gridPattern: 'ner', dotCount: 7 },
  { gridPattern: 'sandhu', dotCount: 9 },
  { gridPattern: 'ner', dotCount: 9 }
];

export function getChallenge(date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const day = Math.floor(Date.UTC(y, m, d) / 86400000);
  // Sankranti follows the solar calendar, so it falls in this window every year.
  const isSankranti = m === 0 && d >= 13 && d <= 16;
  return {
    id: `${y}-${m + 1}-${d}`,
    theme: isSankranti ? 'chariot' : THEMES[day % THEMES.length],
    isSankranti,
    ...GRIDS[date.getDay()]
  };
}

/** Dot positions (0..100) for the small grid preview. */
export function previewDots({ gridPattern, dotCount }) {
  const step = 80 / (dotCount - 1);
  const rows = [];
  for (let r = 0; r < dotCount; r++) {
    const fromMiddle = Math.abs(r - (dotCount - 1) / 2);
    const count = gridPattern === 'ner' ? dotCount : Math.round(dotCount - 2 * fromMiddle);
    for (let c = 0; c < count; c++) {
      rows.push({ x: 50 + (c - (count - 1) / 2) * step, y: 10 + r * step });
    }
  }
  return rows;
}
