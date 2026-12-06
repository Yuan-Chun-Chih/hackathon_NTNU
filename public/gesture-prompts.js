const poses = {
  open: [
    [21, 46, 12, 34, 8, 30], [23, 37, 17, 15], [30, 35, 28, 8],
    [37, 36, 39, 11], [44, 41, 50, 19],
  ],
  victory: [
    [22, 48, 14, 38, 18, 32], [25, 37, 19, 11], [34, 35, 42, 10],
    [38, 38, 40, 26, 44, 29], [43, 42, 47, 32, 47, 39],
  ],
  fist: [
    [21, 48, 15, 38, 18, 32, 29, 37], [23, 39, 20, 24, 25, 20],
    [30, 35, 29, 18, 34, 17], [36, 36, 36, 18, 41, 20], [42, 39, 46, 24, 49, 28, 46, 37],
  ],
  pinch: [
    [22, 49, 10, 37, 10, 28, 18, 22], [28, 39, 27, 27, 24, 20, 18, 22],
    [33, 39, 36, 24, 41, 26], [39, 40, 43, 29, 47, 31], [44, 45, 48, 36, 52, 39],
  ],
  point: [
    [22, 49, 15, 41, 18, 35, 29, 39], [26, 39, 27, 11],
    [32, 38, 34, 29, 39, 30], [38, 39, 43, 32, 46, 34], [43, 44, 49, 37, 49, 43],
  ],
  thumb: [
    [23, 47, 14, 32, 13, 13], [24, 39, 26, 24, 33, 22], [31, 38, 35, 24, 41, 25],
    [37, 40, 43, 30, 49, 32], [44, 44, 51, 38, 49, 47],
  ],
  three: [
    [22, 48, 14, 38, 21, 35], [25, 37, 20, 12], [32, 35, 32, 7],
    [39, 38, 45, 12], [44, 43, 49, 33, 50, 40],
  ],
};

const sketchMemory = new Map();
const pendingSketches = new Map();

function line(ctx, [x, y, ...coordinates]) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let index = 0; index < coordinates.length; index += 2) {
    ctx.lineTo(coordinates[index], coordinates[index + 1]);
  }
  ctx.stroke();
}

/** Crisp dark-sepia ink sketch on aged parchment (instant fallback before/alongside AI sketch) */
export function drawGesture(canvas, pose, direction = '', hand = '') {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / 66, canvas.height / 66);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.save();
  if (direction === 'left' || direction === 'right') {
    ctx.translate(33, 38);
    ctx.rotate(direction === 'left' ? -0.53 : 0.53);
    ctx.translate(-33, -38);
  } else if (hand === 'left') {
    ctx.translate(66, 0);
    ctx.scale(-1, 1);
  }
  const strokes = poses[pose] || poses.open;
  ctx.strokeStyle = 'rgba(72, 46, 24, 0.25)';
  ctx.lineWidth = 8;
  for (const finger of strokes) line(ctx, finger);
  ctx.strokeStyle = '#332113';
  ctx.lineWidth = 3.6;
  for (const finger of strokes) line(ctx, finger);
  ctx.beginPath();
  ctx.ellipse(33, 45, 14, 12, -0.13, 0, 2 * Math.PI);
  ctx.fillStyle = 'rgba(130, 92, 52, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#332113';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  line(ctx, [27, 56, 27, 62, 39, 62, 39, 56]);
  if (pose === 'pinch') {
    ctx.beginPath();
    ctx.arc(18, 22, 5.6, 0, 2 * Math.PI);
    ctx.strokeStyle = '#963a23';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = '#7e2a1b';
  ctx.lineWidth = 2.4;
  if (direction === 'left' || direction === 'both') line(ctx, [13, 14, 6, 19, 13, 24]);
  if (direction === 'right' || direction === 'both') line(ctx, [53, 14, 60, 19, 53, 24]);
  if (direction === 'center') ctx.strokeRect(24, 4, 8, 8);
  if (direction === 'down') line(ctx, [58, 20, 58, 47, 53, 41, 58, 47, 63, 41]);
  ctx.restore();
}

/** Render Gemini-generated vector ink sketch onto an SVG element inside the parchment card */
export function renderAiSketchSvg(svgEl, sketchData) {
  if (!svgEl || !sketchData?.strokes?.length) return false;
  svgEl.replaceChildren();
  const ns = 'http://www.w3.org/2000/svg';

  for (const stroke of sketchData.strokes) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', stroke.d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#2e1e12');
    path.setAttribute('stroke-width', String(stroke.width || 2.4));
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svgEl.append(path);
  }
  if (sketchData.arrow) {
    const arrow = document.createElementNS(ns, 'path');
    arrow.setAttribute('d', sketchData.arrow);
    arrow.setAttribute('fill', 'none');
    arrow.setAttribute('stroke', '#8c2d19');
    arrow.setAttribute('stroke-width', '2.6');
    arrow.setAttribute('stroke-linecap', 'round');
    arrow.setAttribute('stroke-linejoin', 'round');
    svgEl.append(arrow);
  }
  return true;
}

export function getCachedAiSketch(pose, direction = '', hand = '') {
  const key = `${pose}:${direction}:${hand}`;
  if (sketchMemory.has(key)) return sketchMemory.get(key);
  try {
    const saved = localStorage.getItem(`abyssal.sketch.${key}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      sketchMemory.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage issues
  }
  return null;
}

export async function requestAiSketch(pose, direction = '', hand = '', label = '') {
  const key = `${pose}:${direction}:${hand}`;
  const cached = getCachedAiSketch(pose, direction, hand);
  if (cached) return cached;
  if (pendingSketches.has(key)) return pendingSketches.get(key);

  const req = fetch('/api/gesture-sketch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pose, direction, hand, label }),
    signal: AbortSignal.timeout(10_000),
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.strokes?.length) return null;
      sketchMemory.set(key, data);
      try {
        localStorage.setItem(`abyssal.sketch.${key}`, JSON.stringify(data));
      } catch {
        // Ignore storage quota
      }
      return data;
    })
    .catch(() => null)
    .finally(() => pendingSketches.delete(key));

  pendingSketches.set(key, req);
  return req;
}
