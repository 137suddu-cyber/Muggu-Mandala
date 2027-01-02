import { SHARE_URL } from '../config.js';
import { loadImage } from '../utils/imageStore.js';
import { shareFile } from '../utils/platform.js';
import { MUGGU_LOGO_SRC, createQrMatrix, drawMugguQrWatermark } from '../components/MobileDraw.jsx';

const SIZE = 1080;

/** Shares a square picture with the muggu badge + QR, so every share can bring someone back. */
export async function shareMuggu(entry, caption) {
  const [img, logo] = await Promise.all([loadImage(entry.imageUrl), loadImage(MUGGU_LOGO_SRC)]);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  const scale = Math.min(SIZE / img.naturalWidth, SIZE / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
  drawMugguQrWatermark(ctx, SIZE, logo, createQrMatrix(SHARE_URL));
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('Could not prepare image');
  return shareFile(`muggu-${entry.id}.jpg`, blob, `${caption} ${SHARE_URL}`);
}
