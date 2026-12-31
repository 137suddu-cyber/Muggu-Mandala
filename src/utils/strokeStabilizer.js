// Adaptive finger-wiggle stabilization for touch & mouse drawing.
// Combines a lightweight velocity-adaptive live filter (One-Euro inspired)
// with corner-preserving post-stroke smoothing so shaky human finger lines
// settle gracefully without lagging or blunting sharp lotus tips.

export function createLiveSmoother(options = {}) {
  const minCutoff = options.minCutoff ?? 0.22; // lower = steadier slow lines
  const speedBeta = options.speedBeta ?? 0.018; // higher = snappier fast sweeps
  let hasState = false;
  let lastX = 0;
  let lastY = 0;
  let lastTime = 0;

  return {
    reset() {
      hasState = false;
      lastX = 0;
      lastY = 0;
      lastTime = 0;
    },
    push(x, y, timestamp = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
      if (!hasState) {
        hasState = true;
        lastX = x;
        lastY = y;
        lastTime = timestamp;
        return { x, y };
      }

      const dt = Math.max(8, Math.min(80, timestamp - lastTime)) / 1000;
      const dx = x - lastX;
      const dy = y - lastY;
      const speed = Math.hypot(dx, dy) / dt; // px / sec

      // Velocity-adaptive alpha: slow finger tremors get heavily filtered,
      // quick sweeping loops track the finger responsively.
      const cutoff = minCutoff + speedBeta * speed * 0.06;
      const tau = 1 / (2 * Math.PI * Math.max(0.05, cutoff));
      const alpha = Math.max(0.16, Math.min(0.88, 1 / (1 + tau / dt)));

      lastX = lastX + alpha * dx;
      lastY = lastY + alpha * dy;
      lastTime = timestamp;

      return { x: lastX, y: lastY };
    },
  };
}

// Compute perpendicular distance from point p to segment a-b
function perpendicularDistance(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// Iterative Ramer-Douglas-Peucker polyline simplification
export function simplifyPoints(points, epsilon = 1.6) {
  if (!Array.isArray(points) || points.length <= 2) return points ? [...points] : [];
  if (epsilon <= 0.05) return [...points];

  const n = points.length;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack = [[0, n - 1]];

  while (stack.length > 0) {
    const [start, end] = stack.pop();
    if (end - start <= 1) continue;
    let maxDist = -1;
    let index = start;
    const a = points[start];
    const b = points[end];

    for (let i = start + 1; i < end; i++) {
      const dist = perpendicularDistance(points[i], a, b);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }

    if (maxDist > epsilon && index !== start && index !== end) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }

  const out = [];
  for (let i = 0; i < n; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}

// Compute turn angle cosine between consecutive segments at index i
function cornerCos(prev, curr, next) {
  const ax = curr.x - prev.x;
  const ay = curr.y - prev.y;
  const bx = next.x - curr.x;
  const by = next.y - curr.y;
  const la = Math.hypot(ax, ay);
  const lb = Math.hypot(bx, by);
  if (la < 1e-4 || lb < 1e-4) return 1;
  return (ax * bx + ay * by) / (la * lb);
}

// Corner-preserving Laplacian smoothing (keeps lotus petal points crisp while removing wobble)
export function smoothPolyline(points, options = {}) {
  const {
    iterations = 2,
    strength = 0.45,
    closed = false,
    preserveCorners = true,
  } = options;

  if (!Array.isArray(points) || points.length <= 2) return points ? [...points] : [];
  let curr = points.map((p) => ({ x: p.x, y: p.y }));
  const n = curr.length;

  for (let iter = 0; iter < iterations; iter++) {
    const next = new Array(n);
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) {
        next[i] = curr[i];
        continue;
      }
      const pPrev = curr[(i - 1 + n) % n];
      const pCurr = curr[i];
      const pNext = curr[(i + 1) % n];

      // If angle is a sharp corner (< ~95 deg), reduce smoothing to keep tips crisp
      let localStrength = strength;
      if (preserveCorners) {
        const c = cornerCos(pPrev, pCurr, pNext);
        if (c < -0.1) {
          localStrength *= 0.18;
        } else if (c < 0.35) {
          localStrength *= 0.52;
        }
      }

      const avgX = (pPrev.x + pNext.x) * 0.5;
      const avgY = (pPrev.y + pNext.y) * 0.5;
      next[i] = {
        x: pCurr.x + (avgX - pCurr.x) * localStrength,
        y: pCurr.y + (avgY - pCurr.y) * localStrength,
      };
    }
    curr = next;
  }

  return curr;
}

// Chaikin corner-cutting subdivision for silky curves
export function chaikinSubdivide(points, iterations = 1, closed = false) {
  if (!Array.isArray(points) || points.length < 3 || iterations <= 0) {
    return points ? [...points] : [];
  }
  let curr = points;
  for (let iter = 0; iter < iterations; iter++) {
    const n = curr.length;
    const out = [];
    if (!closed) out.push(curr[0]);

    const limit = closed ? n : n - 1;
    for (let i = 0; i < limit; i++) {
      const a = curr[i];
      const b = curr[(i + 1) % n];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist < 1.2) {
        out.push(a);
        continue;
      }
      out.push({
        x: 0.75 * a.x + 0.25 * b.x,
        y: 0.75 * a.y + 0.25 * b.y,
      });
      out.push({
        x: 0.25 * a.x + 0.75 * b.x,
        y: 0.25 * a.y + 0.75 * b.y,
      });
    }

    if (!closed) out.push(curr[n - 1]);
    curr = out;
  }
  return curr;
}

// Complete post-stroke stabilization used when finger lifts off the canvas
export function stabilizeStrokePoints(rawPoints, intensity = 0.65) {
  if (!Array.isArray(rawPoints) || rawPoints.length < 3) {
    return rawPoints ? rawPoints.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })) : [];
  }

  const amount = Math.max(0, Math.min(1, intensity));
  if (amount < 0.05) return rawPoints;

  const isClosed =
    rawPoints.length >= 6 &&
    Math.hypot(rawPoints[0].x - rawPoints[rawPoints.length - 1].x, rawPoints[0].y - rawPoints[rawPoints.length - 1].y) < 18;

  // Stage 1: remove tiny jitter vertices
  const simplified = simplifyPoints(rawPoints, 0.7 + amount * 1.4);
  if (simplified.length < 3) return simplified;

  // Stage 2: corner-preserving relaxation
  const relaxed = smoothPolyline(simplified, {
    iterations: amount > 0.6 ? 3 : 2,
    strength: 0.3 + amount * 0.25,
    closed: isClosed,
    preserveCorners: true,
  });

  // Stage 3: gentle curve subdivision (keep point count reasonable for replay/storage)
  const subdivided = relaxed.length < 180 ? chaikinSubdivide(relaxed, 1, isClosed) : relaxed;

  return subdivided.map((p) => ({
    x: Math.round(p.x * 10) / 10,
    y: Math.round(p.y * 10) / 10,
  }));
}
