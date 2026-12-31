// Pure on-device Muggu photo-to-vector tracer, auto symmetry detector,
// wiggle smoother, and tolerance-aware region flood fill.
import { simplifyPoints, smoothPolyline, chaikinSubdivide } from './strokeStabilizer.js';

export const TRACE_SIZE = 280; // Crisp, instant on-device processing resolution
export const VECTOR_CANVAS_SIZE = 500;

// Extract square-cropped grayscale buffer from an HTMLImageElement / HTMLCanvasElement
export function extractSquareGrayscale(img, options = {}) {
  const {
    size = TRACE_SIZE,
    centerX = 0.5,
    centerY = 0.5,
    rotationDeg = 0,
    zoom = 1,
  } = options;

  const work = document.createElement('canvas');
  work.width = size;
  work.height = size;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const srcW = img.naturalWidth || img.width || size;
  const srcH = img.naturalHeight || img.height || size;
  const baseSide = Math.min(srcW, srcH) / Math.max(0.5, zoom);

  // Fill background with average edge tone to prevent artificial borders when rotating
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);

  const scale = size / baseSide;
  const offsetX = -(centerX * srcW) * scale;
  const offsetY = -(centerY * srcH) * scale;
  ctx.drawImage(img, offsetX, offsetY, srcW * scale, srcH * scale);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, size, size);
  const { data } = imgData;
  const gray = new Uint8Array(size * size);
  let borderSum = 0;
  let borderCount = 0;
  let innerSum = 0;
  let innerCount = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const p = idx * 4;
      const lum = Math.round(data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114);
      gray[idx] = lum;
      if (x < 14 || y < 14 || x >= size - 14 || y >= size - 14) {
        borderSum += lum;
        borderCount++;
      } else {
        innerSum += lum;
        innerCount++;
      }
    }
  }

  const borderMean = borderCount ? borderSum / borderCount : 0;
  const innerMean = innerCount ? innerSum / innerCount : 128;
  // Bright chalk on dark floor vs dark ink on light paper
  const autoPolarity = borderMean > 145 && innerMean > 120 ? 'dark-on-light' : 'light-on-dark';

  return { gray, size, autoPolarity, borderMean, innerMean };
}

// Fast integral-image adaptive local threshold to eliminate courtyard shadows & uneven lighting
export function buildBinaryMask(gray, size, options = {}) {
  const {
    thresholdBias = 0, // -0.25 to +0.25
    polarity = 'light-on-dark',
    windowRadius = 15,
  } = options;

  const total = size * size;
  const integral = new Uint32Array((size + 1) * (size + 1));
  const w1 = size + 1;

  for (let y = 0; y < size; y++) {
    let rowSum = 0;
    const rowOff = (y + 1) * w1;
    const prevOff = y * w1;
    const gOff = y * size;
    for (let x = 0; x < size; x++) {
      rowSum += gray[gOff + x];
      integral[rowOff + x + 1] = integral[prevOff + x + 1] + rowSum;
    }
  }

  const mask = new Uint8Array(total);
  // Sensitivity offset: higher thresholdBias captures fainter strokes
  const biasPixels = Math.round(14 - thresholdBias * 56);

  for (let y = 0; y < size; y++) {
    const y0 = Math.max(0, y - windowRadius);
    const y1 = Math.min(size - 1, y + windowRadius);
    for (let x = 0; x < size; x++) {
      const x0 = Math.max(0, x - windowRadius);
      const x1 = Math.min(size - 1, x + windowRadius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * w1 + (x1 + 1)] -
        integral[y0 * w1 + (x1 + 1)] -
        integral[(y1 + 1) * w1 + x0] +
        integral[y0 * w1 + x0];
      const localMean = sum / area;
      const val = gray[y * size + x];
      const isLine =
        polarity === 'dark-on-light'
          ? val < localMean - biasPixels
          : val > localMean + biasPixels;
      mask[y * size + x] = isLine ? 1 : 0;
    }
  }

  // Remove isolated single-pixel speckles (salt noise from rough asphalt/terracotta)
  const cleaned = new Uint8Array(total);
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      if (!mask[idx]) continue;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          neighbors += mask[(y + dy) * size + (x + dx)];
        }
      }
      if (neighbors >= 2) cleaned[idx] = 1;
    }
  }

  return cleaned;
}

// Compute rotational self-similarity correlation to auto-detect 4-way vs 8-way Muggu symmetry
export function detectSymmetryOrder(mask, size) {
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const maxR = size * 0.44;
  const minR = size * 0.08;

  const sampleScore = (angleRad) => {
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);
    let both = 0;
    let totalOn = 0;
    const step = 3;

    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r < minR || r > maxR) continue;
        if (!mask[y * size + x]) continue;
        totalOn++;
        const rx = Math.round(cx + dx * cosA - dy * sinA);
        const ry = Math.round(cy + dx * sinA + dy * cosA);
        if (rx >= 0 && rx < size && ry >= 0 && ry < size) {
          // Allow 1-pixel tolerance for slightly hand-skewed floor art
          if (
            mask[ry * size + rx] ||
            (rx + 1 < size && mask[ry * size + rx + 1]) ||
            (rx - 1 >= 0 && mask[ry * size + rx - 1]) ||
            (ry + 1 < size && mask[(ry + 1) * size + rx]) ||
            (ry - 1 >= 0 && mask[(ry - 1) * size + rx])
          ) {
            both++;
          }
        }
      }
    }
    return totalOn > 20 ? both / totalOn : 0;
  };

  const score90 = sampleScore(Math.PI / 2); // 4-way
  const score45 = sampleScore(Math.PI / 4); // 8-way

  // Favor 8-way when 45-degree correlation is close to 90-degree correlation
  if (score45 >= score90 * 0.82 && score45 > 0.24) {
    return 8;
  }
  return 4;
}

// Fast 1-pass centerline thinning (keeps strokes sleek for vector polyline extraction)
function thinMask(src, size) {
  const out = new Uint8Array(src);
  const toRemove = [];
  const maxPasses = 5;

  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (let sub = 0; sub < 2; sub++) {
      toRemove.length = 0;
      for (let y = 1; y < size - 1; y++) {
        const row = y * size;
        for (let x = 1; x < size - 1; x++) {
          const idx = row + x;
          if (!out[idx]) continue;

          const p2 = out[idx - size];
          const p3 = out[idx - size + 1];
          const p4 = out[idx + 1];
          const p5 = out[idx + size + 1];
          const p6 = out[idx + size];
          const p7 = out[idx + size - 1];
          const p8 = out[idx - 1];
          const p9 = out[idx - size - 1];

          const neighbors = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (neighbors < 2 || neighbors > 6) continue;

          let transitions = 0;
          if (p2 === 0 && p3 === 1) transitions++;
          if (p3 === 0 && p4 === 1) transitions++;
          if (p4 === 0 && p5 === 1) transitions++;
          if (p5 === 0 && p6 === 1) transitions++;
          if (p6 === 0 && p7 === 1) transitions++;
          if (p7 === 0 && p8 === 1) transitions++;
          if (p8 === 0 && p9 === 1) transitions++;
          if (p9 === 0 && p2 === 1) transitions++;
          if (transitions !== 1) continue;

          if (sub === 0) {
            if (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) continue;
          } else {
            if (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0) continue;
          }
          toRemove.push(idx);
        }
      }
      if (toRemove.length > 0) {
        changed = true;
        for (let i = 0; i < toRemove.length; i++) {
          out[toRemove[i]] = 0;
        }
      }
    }
    if (!changed) break;
  }

  return out;
}

const NEIGHBORS_8 = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

// Trace thinned mask pixels into clean vector polylines
export function traceVectorPaths(mask, size, options = {}) {
  const {
    smoothing = 0.65,
    symmetryFold = 8, // 0, 2, 4, 6, 8, 12
    outputSize = VECTOR_CANVAS_SIZE,
    minPathLength = 7,
  } = options;

  const thinned = thinMask(mask, size);
  const visited = new Uint8Array(size * size);
  const scale = outputSize / size;
  const cx = outputSize / 2;
  const cy = outputSize / 2;
  const sectorHalf = symmetryFold > 0 ? Math.PI / symmetryFold : Math.PI;
  const paths = [];

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const startIdx = y * size + x;
      if (!thinned[startIdx] || visited[startIdx]) continue;

      const chain = [];
      let curX = x;
      let curY = y;
      let prevDx = 1;
      let prevDy = 0;

      while (true) {
        const idx = curY * size + curX;
        visited[idx] = 1;
        chain.push({ x: curX * scale, y: curY * scale });

        // Pick unvisited neighbor closest to current heading for fluid continuous loops
        let bestX = -1;
        let bestY = -1;
        let bestScore = -999;

        for (let k = 0; k < 8; k++) {
          const [dx, dy] = NEIGHBORS_8[k];
          const nx = curX + dx;
          const ny = curY + dy;
          if (nx < 1 || ny < 1 || nx >= size - 1 || ny >= size - 1) continue;
          const nIdx = ny * size + nx;
          if (!thinned[nIdx] || visited[nIdx]) continue;
          const score = dx * prevDx + dy * prevDy;
          if (score > bestScore) {
            bestScore = score;
            bestX = nx;
            bestY = ny;
          }
        }

        if (bestX === -1) break;
        prevDx = bestX - curX;
        prevDy = bestY - curY;
        curX = bestX;
        curY = bestY;
        if (chain.length > 1800) break;
      }

      if (chain.length < minPathLength) continue;

      const closed =
        chain.length >= 10 &&
        Math.hypot(chain[0].x - chain[chain.length - 1].x, chain[0].y - chain[chain.length - 1].y) < 16;

      // Simplify + smooth wiggles using corner-preserving algorithms
      const eps = 0.8 + smoothing * 2.4;
      let processed = simplifyPoints(chain, eps);
      if (processed.length >= 3 && smoothing > 0.05) {
        processed = smoothPolyline(processed, {
          iterations: smoothing > 0.55 ? 3 : 2,
          strength: 0.25 + smoothing * 0.35,
          closed,
          preserveCorners: true,
        });
        if (processed.length < 120) {
          processed = chaikinSubdivide(processed, 1, closed);
        }
      }

      if (processed.length < 2) continue;

      // If radial symmetry folding is active, keep strokes whose centroid falls inside the primary wedge
      // (with slight overlap margin so lines crossing the symmetry axis never leave gaps)
      if (symmetryFold > 0) {
        let sumX = 0;
        let sumY = 0;
        for (let i = 0; i < processed.length; i++) {
          sumX += processed[i].x - cx;
          sumY += processed[i].y - cy;
        }
        const avgAngle = Math.atan2(sumY / processed.length, sumX / processed.length);
        // Primary wedge spans [-sectorHalf, +sectorHalf] around 0 rad
        const distFromCenter = Math.hypot(sumX / processed.length, sumY / processed.length);
        if (distFromCenter > 10 && Math.abs(avgAngle) > sectorHalf * 1.15) {
          continue;
        }
      }

      paths.push({
        points: processed,
        closed,
      });
    }
  }

  // Fallback: if strict primary wedge had too few lines (e.g. off-center design), return full-canvas paths
  if (symmetryFold > 0 && paths.length < 4) {
    return traceVectorPaths(mask, size, { ...options, symmetryFold: 0 });
  }

  return paths;
}

// Render traced vector paths onto a target canvas with optional radial/mirror symmetry
export function renderVectorPathsToCanvas(ctx, paths, options = {}) {
  const {
    size = VECTOR_CANVAS_SIZE,
    symmetryFold = 0, // 0, 2, 4, 6, 8, 12
    lineColor = '#ffffff',
    lineWidth = 3,
    mirrorWithinWedge = true,
  } = options;

  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = lineWidth;

  const folds = symmetryFold > 0 ? symmetryFold : 1;

  for (let f = 0; f < folds; f++) {
    const angle = (f * 2 * Math.PI) / folds;
    const mirrorPasses = symmetryFold > 0 && mirrorWithinWedge ? [1, -1] : [1];

    for (const flipY of mirrorPasses) {
      ctx.save();
      if (symmetryFold > 0) {
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.scale(1, flipY);
        ctx.translate(-cx, -cy);
      }

      for (let p = 0; p < paths.length; p++) {
        const pathObj = paths[p];
        const pts = pathObj.points;
        if (!pts || pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) * 0.5;
          const midY = (pts[i].y + pts[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        if (pathObj.closed) ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

// Generate clean SVG string for vector download / metadata export
export function buildVectorSvgString(paths, options = {}) {
  const {
    size = VECTOR_CANVAS_SIZE,
    symmetryFold = 0,
    lineColor = '#ffffff',
    lineWidth = 3,
    bgColor = '#09090b',
  } = options;

  const cx = size / 2;
  const cy = size / 2;
  const folds = symmetryFold > 0 ? symmetryFold : 1;

  const dStrings = paths
    .map((pathObj) => {
      const pts = pathObj.points;
      if (!pts || pts.length < 2) return '';
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
      }
      if (pathObj.closed) d += ' Z';
      return d;
    })
    .filter(Boolean);

  const groups = [];
  for (let f = 0; f < folds; f++) {
    const deg = (f * 360) / folds;
    if (symmetryFold > 0) {
      groups.push(
        `<g transform="translate(${cx} ${cy}) rotate(${deg.toFixed(2)}) translate(${-cx} ${-cy})">${dStrings
          .map((d) => `<path d="${d}" />`)
          .join('')}</g>`
      );
      groups.push(
        `<g transform="translate(${cx} ${cy}) rotate(${deg.toFixed(2)}) scale(1 -1) translate(${-cx} ${-cy})">${dStrings
          .map((d) => `<path d="${d}" />`)
          .join('')}</g>`
      );
    } else {
      groups.push(`<g>${dStrings.map((d) => `<path d="${d}" />`).join('')}</g>`);
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="${bgColor}"/><g fill="none" stroke="${lineColor}" stroke-width="${lineWidth}" stroke-linecap="round" stroke-linejoin="round">${groups.join('')}</g></svg>`;
}

// Parse hex color string to [r, g, b, a]
function hexToRgba(hex) {
  const clean = (hex || '#f5c518').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [245, 197, 24, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

// Fast queue-based tap-to-fill bounded by vector line barrier mask
export function floodFillOnLayer(fillCtx, barrierCtx, startX, startY, fillHex, size = VECTOR_CANVAS_SIZE) {
  const x0 = Math.floor(startX);
  const y0 = Math.floor(startY);
  if (x0 < 0 || y0 < 0 || x0 >= size || y0 >= size) return false;

  const barrierData = barrierCtx.getImageData(0, 0, size, size).data;
  const fillImg = fillCtx.getImageData(0, 0, size, size);
  const fillData = fillImg.data;
  const [fr, fg, fb, fa] = hexToRgba(fillHex);

  const startPos = (y0 * size + x0) * 4;
  // Don't fill directly on top of a hard vector line stroke
  if (barrierData[startPos + 3] > 140) return false;

  const targetR = fillData[startPos];
  const targetG = fillData[startPos + 1];
  const targetB = fillData[startPos + 2];
  const targetA = fillData[startPos + 3];

  if (
    targetA === fa &&
    Math.abs(targetR - fr) < 6 &&
    Math.abs(targetG - fg) < 6 &&
    Math.abs(targetB - fb) < 6
  ) {
    return false;
  }

  const visited = new Uint8Array(size * size);
  const stack = [x0, y0];
  let filledPixels = 0;

  while (stack.length > 0) {
    const y = stack.pop();
    const x = stack.pop();
    if (x < 0 || x >= size || y < 0 || y >= size) continue;
    const idx = y * size + x;
    if (visited[idx]) continue;

    const p = idx * 4;
    // Stop cleanly at crisp vector line boundaries
    if (barrierData[p + 3] > 95) continue;

    const matchesTarget =
      Math.abs(fillData[p] - targetR) < 18 &&
      Math.abs(fillData[p + 1] - targetG) < 18 &&
      Math.abs(fillData[p + 2] - targetB) < 18 &&
      Math.abs(fillData[p + 3] - targetA) < 28;
    if (!matchesTarget) continue;

    visited[idx] = 1;
    fillData[p] = fr;
    fillData[p + 1] = fg;
    fillData[p + 2] = fb;
    fillData[p + 3] = fa;
    filledPixels++;

    // Expand 4-connected neighbors
    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  if (filledPixels > 0) {
    fillCtx.putImageData(fillImg, 0, 0);
    return true;
  }
  return false;
}

// Helper to downscale an uploaded image file to a clean JPEG base64 for optional AI cleanup
export function prepareImageForAiCleanup(img, maxDim = 960) {
  const srcW = img.naturalWidth || img.width || maxDim;
  const srcH = img.naturalHeight || img.height || maxDim;
  const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(64, Math.round(srcW * ratio));
  const h = Math.max(64, Math.round(srcH * ratio));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = c.toDataURL('image/jpeg', 0.82);
  return {
    dataUrl,
    base64: dataUrl.replace(/^data:image\/jpeg;base64,/, ''),
    mimeType: 'image/jpeg',
  };
}
