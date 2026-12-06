let segmenterRequest;

function loadSegmenter() {
  segmenterRequest ??= import('/mediapipe/vision_bundle.mjs').then(async ({ FilesetResolver, InteractiveSegmenter }) => {
    const files = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
    return InteractiveSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: '/assets/magic-touch.tflite', delegate: 'CPU' },
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
  }).catch((error) => {
    segmenterRequest = undefined;
    throw error;
  });
  return segmenterRequest;
}

function preparePhoto(bitmap, [top, left, bottom, right]) {
  // Give MagicTouch enough surroundings to distinguish the object from the palm and background.
  const margin = Math.max(.045, Math.max(right - left, bottom - top) * .30);
  const x1 = Math.floor(Math.max(0, left - margin) * bitmap.width);
  const y1 = Math.floor(Math.max(0, top - margin) * bitmap.height);
  const x2 = Math.ceil(Math.min(1, right + margin) * bitmap.width);
  const y2 = Math.ceil(Math.min(1, bottom + margin) * bitmap.height);
  const width = x2 - x1;
  const height = y2 - y1;
  const scale = Math.min(1, 512 / Math.max(width, height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, x1, y1, width, height, 0, 0, canvas.width, canvas.height);
  const box = {
    left: (left * bitmap.width - x1) / width, right: (right * bitmap.width - x1) / width,
    top: (top * bitmap.height - y1) / height, bottom: (bottom * bitmap.height - y1) / height,
  };
  return { canvas, context, box };
}

function measureMask(mask, box) {
  const { width, height } = mask;
  const confidence = mask.getAsFloat32Array();
  const x1 = Math.floor(box.left * width);
  const x2 = Math.ceil(box.right * width);
  const y1 = Math.floor(box.top * height);
  const y2 = Math.ceil(box.bottom * height);
  const boxArea = (x2 - x1) * (y2 - y1);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  let foreground = 0;
  let contained = 0;
  let solid = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = confidence[y * width + x];
      if (!(value >= .52)) continue;
      foreground++;
      if (x >= x1 && x < x2 && y >= y1 && y < y2) contained++;
      if (value >= .72) solid++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  // Reject very small fragments, hands or backgrounds that extend well beyond the object box,
  // and masks that lose a large part of either dimension, even if their remaining pixels are solid.
  if (contained < boxArea * .085 || contained < foreground * .84 || solid < foreground * .55
    || foreground > width * height * .91 || right - left + 1 < (x2 - x1) * .50
    || bottom - top + 1 < (y2 - y1) * .50) return null;
  return { confidence, width, height, left, right, top, bottom };
}

function sampleSilhouette({ data, width, height }) {
  const size = 48;
  const silhouette = new Uint8Array(size * size);
  for (let row = 0; row < size; row++) {
    const y1 = Math.floor(row * height / size);
    const y2 = Math.ceil((row + 1) * height / size);
    for (let column = 0; column < size; column++) {
      const x1 = Math.floor(column * width / size);
      const x2 = Math.ceil((column + 1) * width / size);
      const cell = row * size + column;
      for (let y = y1; y < y2 && !silhouette[cell]; y++) {
        for (let x = x1; x < x2; x++) {
          if (data[(y * width + x) * 4 + 3] < 140) continue;
          silhouette[cell] = 1;
          break;
        }
      }
    }
  }
  return { width, height, mask: silhouette };
}

function applyMask({ canvas, context }, mask) {
  const { confidence, width, height } = mask;
  const edge = Math.max(4, Math.round(Math.max(mask.right - mask.left, mask.bottom - mask.top) * .035));
  const left = Math.floor(Math.max(0, mask.left - edge) * canvas.width / width);
  const right = Math.ceil(Math.min(width, mask.right + 1 + edge) * canvas.width / width);
  const top = Math.floor(Math.max(0, mask.top - edge) * canvas.height / height);
  const bottom = Math.ceil(Math.min(height, mask.bottom + 1 + edge) * canvas.height / height);
  const pixels = context.getImageData(left, top, right - left, bottom - top);
  for (let y = 0; y < pixels.height; y++) {
    const row = Math.min(height - 1, Math.floor((top + y + .5) * height / canvas.height)) * width;
    for (let x = 0; x < pixels.width; x++) {
      const col = Math.min(width - 1, Math.floor((left + x + .5) * width / canvas.width));
      const alpha = Math.max(0, Math.min(1, (confidence[row + col] - .42) / .30));
      pixels.data[(y * pixels.width + x) * 4 + 3] *= alpha;
    }
  }
  const output = new OffscreenCanvas(pixels.width, pixels.height);
  output.getContext('2d').putImageData(pixels, 0, 0);
  return { canvas: output, shape: sampleSilhouette(pixels) };
}

async function cutout(bitmap, bounds) {
  const segmenter = await loadSegmenter();
  const prepared = preparePhoto(bitmap, bounds);
  const { box, canvas } = prepared;
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const offsets = width >= height ? [[.5, .5], [.32, .5], [.68, .5]] : [[.5, .5], [.5, .33], [.5, .68]];
  for (const [u, v] of offsets) {
    const keypoint = { x: box.left + width * u, y: box.top + height * v };
    const result = segmenter.segment(canvas, { keypoint });
    let output;
    try {
      const masks = result.confidenceMasks;
      const foreground = masks?.[1] ?? masks?.[0];
      const mask = foreground && measureMask(foreground, box);
      if (mask) output = applyMask(prepared, mask);
    } finally {
      result.close();
    }
    if (output) {
      const png = await output.canvas.convertToBlob({ type: 'image/png' });
      return { photo: new FileReaderSync().readAsDataURL(png), shape: output.shape };
    }
  }
  return null;
}

self.addEventListener('message', async ({ data: { id, bitmap, bounds } }) => {
  try {
    const result = await cutout(bitmap, bounds);
    if (result) self.postMessage({ id, ...result }, [result.shape.mask.buffer]);
    else self.postMessage({ id, photo: '' });
  } catch {
    self.postMessage({ id, photo: '' });
  } finally {
    bitmap.close();
  }
});
