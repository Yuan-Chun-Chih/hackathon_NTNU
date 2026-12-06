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

const activeTips = {
  open: [[8, 30], [17, 15], [28, 8], [39, 11], [50, 19]],
  victory: [[19, 11], [42, 10]],
  point: [[27, 11]],
  thumb: [[13, 13]],
  three: [[20, 12], [32, 7], [45, 12]],
  pinch: [[18, 22]],
  fist: [],
};

/** Crisp high-contrast alchemy ink sketch on illuminated parchment medallion */
export function drawGesture(canvas, pose, direction = '', hand = '') {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / 66, canvas.height / 66);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle inscribed alchemy compass ring in background
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 95, 42, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(33, 35, 25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([2.5, 3.5]);
  ctx.beginPath();
  ctx.arc(33, 35, 21, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  if (direction === 'left' || direction === 'right') {
    ctx.translate(33, 38);
    ctx.rotate(direction === 'left' ? -0.46 : 0.46);
    ctx.translate(-33, -38);
  } else if (hand === 'left') {
    ctx.translate(66, 0);
    ctx.scale(-1, 1);
  }

  const strokes = poses[pose] || poses.open;

  // Warm drop-halo under strokes for legibility
  ctx.strokeStyle = 'rgba(116, 68, 26, 0.28)';
  ctx.lineWidth = 8.4;
  for (const finger of strokes) line(ctx, finger);

  // Inner pale parchment core so fingers feel solid & sculptural
  ctx.strokeStyle = '#efe0be';
  ctx.lineWidth = 5.4;
  for (const finger of strokes) line(ctx, finger);

  // Deep espresso ink outline
  ctx.strokeStyle = '#24150a';
  ctx.lineWidth = 3.1;
  for (const finger of strokes) line(ctx, finger);

  // Sculpted palm silhouette
  ctx.beginPath();
  ctx.ellipse(33, 44.5, 13.5, 11.5, -0.1, 0, 2 * Math.PI);
  ctx.fillStyle = '#e7d2a8';
  ctx.fill();
  ctx.strokeStyle = '#24150a';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Palm alchemy emblem dot
  ctx.beginPath();
  ctx.arc(33, 44.5, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(154, 58, 30, 0.52)';
  ctx.fill();

  // Cuff / wrist lines
  line(ctx, [26, 55, 26, 62, 40, 62, 40, 55]);

  // Highlight active/extended fingertips with luminous vermilion-gold focus rings
  const tips = activeTips[pose] || [];
  for (const [tx, ty] of tips) {
    ctx.beginPath();
    ctx.arc(tx, ty, pose === 'pinch' ? 6.2 : 3.6, 0, Math.PI * 2);
    ctx.fillStyle = pose === 'pinch' ? 'rgba(196, 66, 36, 0.22)' : 'rgba(218, 128, 38, 0.34)';
    ctx.fill();
    ctx.strokeStyle = '#a3331b';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // Bold directional motion arrows with arcs
  ctx.strokeStyle = '#a62b17';
  ctx.fillStyle = '#a62b17';
  ctx.lineWidth = 2.6;
  if (direction === 'left' || direction === 'both') {
    line(ctx, [21, 13, 8, 13]);
    line(ctx, [13, 8.5, 7.5, 13, 13, 17.5]);
  }
  if (direction === 'right' || direction === 'both') {
    line(ctx, [45, 13, 58, 13]);
    line(ctx, [53, 8.5, 58.5, 13, 53, 17.5]);
  }
  if (direction === 'center') {
    ctx.strokeRect(26, 5, 14, 10);
  }
  if (direction === 'down') {
    line(ctx, [57, 16, 57, 48]);
    line(ctx, [51.5, 42, 57, 49, 62.5, 42]);
  }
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
