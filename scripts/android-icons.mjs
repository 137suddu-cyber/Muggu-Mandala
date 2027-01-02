// Regenerates Android launcher icons, splash and notification icon from the muggu logo.
// Run: node scripts/android-icons.mjs
import fs from 'fs';
import sharp from 'sharp';

const RES = 'android/app/src/main/res';
const SRC = 'public/pwa-512x512.png';
const { data } = await sharp(SRC).extract({ left: 2, top: 2, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
const bg = { r: data[0], g: data[1], b: data[2] };
const hex = '#' + [bg.r, bg.g, bg.b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

const square = (size, art, background) =>
  sharp(SRC).resize(art, art).png().toBuffer().then((input) =>
    sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input }]).png().toBuffer());

const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, k] of Object.entries(densities)) {
  const dir = `${RES}/mipmap-${name}`;
  const size = 48 * k;
  const legacy = await square(size, size, bg);
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`);
  fs.writeFileSync(`${dir}/ic_launcher.png`, legacy);
  await sharp(legacy).composite([{ input: mask, blend: 'dest-in' }]).png().toFile(`${dir}/ic_launcher_round.png`);
  // Adaptive icon canvas is 108dp; launchers only guarantee the middle 66dp.
  fs.writeFileSync(`${dir}/ic_launcher_foreground.png`, await square(108 * k, Math.round(74 * k), bg));
}
fs.writeFileSync(`${RES}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${hex}</color>\n</resources>\n`);

// Old template splash images are replaced by one plain colour; Android shows the app icon itself.
for (const d of fs.readdirSync(RES)) {
  const f = `${RES}/${d}/splash.png`;
  if (fs.existsSync(f)) fs.rmSync(f);
  if (/^drawable-(land|port)-/.test(d) && fs.readdirSync(`${RES}/${d}`).length === 0) fs.rmdirSync(`${RES}/${d}`);
}
fs.writeFileSync(`${RES}/drawable/splash.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android">\n    <solid android:color="#050507" />\n</shape>\n`);
// Status-bar icons must be a flat silhouette: a four-petal muggu with dots.
fs.writeFileSync(`${RES}/drawable/ic_stat_muggu.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="2" android:strokeLineJoin="round" android:pathData="M12,12 C6,7 9,2 12,2 C15,2 18,7 12,12 C17,6 22,9 22,12 C22,15 17,18 12,12 C18,17 15,22 12,22 C9,22 6,17 12,12 C7,18 2,15 2,12 C2,9 7,6 12,12 Z" />
</vector>
`);
console.log('icons done, background', hex);
