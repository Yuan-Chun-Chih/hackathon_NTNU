const fingers = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]];
const links = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [17, 0]];
const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);
const depthDistance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y, (first.z || 0) - (second.z || 0));

function swipeDirection(samples, palmWidth, aspect) {
  if (samples.length < 3) return null;
  const origin = samples[0];
  const end = samples.at(-1);
  const dx = end.x - origin.x;
  const dy = (end.y - origin.y) / aspect;
  const elapsed = end.time - origin.time;
  const threshold = Math.max(.064, Math.min(.155, palmWidth * 1.12));
  if (elapsed < 95 || Math.abs(dx) < threshold || Math.abs(dx) / elapsed < .0002
    || Math.abs(dy) > Math.max(.031, Math.abs(dx) * .62)) return null;
  const sign = Math.sign(dx);
  let forwardSteps = 0;
  let backtrack = 0;
  for (let index = 1; index < samples.length; index++) {
    const step = (samples[index].x - samples[index - 1].x) * sign;
    if (step > .008) forwardSteps++;
    else if (step < 0) backtrack -= step;
  }
  if (forwardSteps < 2 || backtrack > Math.abs(dx) * .35) return null;
  return sign < 0 ? 'left' : 'right';
}

export function handPose(points) {
  const wrist = points[0];
  const palm = distance(wrist, points[9]);
  if (palm < 0.012) return 'neutral';
  const extended = fingers.map(([base, joint, tip]) => {
    const firstX = points[joint].x - points[base].x;
    const firstY = points[joint].y - points[base].y;
    const nextX = points[tip].x - points[joint].x;
    const nextY = points[tip].y - points[joint].y;
    const alignment = (firstX * nextX + firstY * nextY)
      / (Math.hypot(firstX, firstY) * Math.hypot(nextX, nextY));
    return alignment > .65 && distance(wrist, points[tip]) > 1.13 * distance(wrist, points[joint]);
  });
  const curled = fingers.map(([base, joint, tip]) =>
    distance(wrist, points[tip]) < distance(wrist, points[joint]) * 1.04
    && distance(points[base], points[tip]) < palm * .77);
  if (extended.every(Boolean)) return 'open';
  // Victory / Scissors (Index + Middle extended, Ring + Pinky curled) -> Lightning charge
  if (extended[0] && extended[1] && curled[2] && curled[3]) return 'victory';
  if (extended[0] && extended[1] && extended[2] && curled[3]) return 'three';
  const thumb = points[4];
  const pinching = distance(thumb, points[8]) < palm * .30;
  if (pinching && distance(points[5], points[8]) > palm * .48) return 'pinch';
  if (curled.slice(1).filter(Boolean).length >= 2 && !extended.slice(1).some(Boolean)) {
    // A finger directed toward the camera can look shortened in 2D.
    const firstDepth = (points[5].z || 0) - (points[6].z || 0);
    const lastDepth = (points[6].z || 0) - (points[8].z || 0);
    const forwardIndex = firstDepth > palm * .14 && lastDepth > palm * .19
      && depthDistance(points[5], points[8]) > palm * .66;
    if (extended[0] || forwardIndex) return 'point';
  }
  if (curled.filter(Boolean).length >= 3) {
    if (curled.every(Boolean) && points[2].y - thumb.y > palm * .62 && distance(points[2], thumb) > palm * .70
      && distance(thumb, points[8]) > palm * .42) return 'thumb';
    return 'fist';
  }
  if (pinching) return 'pinch';
  return 'neutral';
}

export function pointingTarget(hand, aspect = 1) {
  if (hand?.pose !== 'point') return null;
  const [knuckle, tip] = [hand.landmarks[5], hand.landmarks[8]];
  const dx = (knuckle.x - tip.x) * aspect;
  const dy = tip.y - knuckle.y;
  const forward = ((knuckle.z || 0) - (tip.z || 0)) * aspect;
  const palm = Math.hypot((hand.landmarks[0].x - hand.x) * aspect, hand.landmarks[0].y - hand.y);
  if (-dy > Math.max(.04, palm * .45, Math.abs(dx) * 1.25, forward * .8)) return 'up';
  if (Math.abs(dx) > Math.max(.043 * aspect, palm * .40, Math.abs(dy) * .68, forward * .65)) {
    return dx < 0 ? 'left' : 'right';
  }
  if (forward > Math.max(.035 * aspect, palm * .38) && forward > Math.abs(dy)) return 'center';
  const x = 1 - tip.x;
  return x < .35 ? 'left' : x > .65 ? 'right' : 'center';
}

export class PointLock {
  target = null;
  since = 0;
  spent = false;

  update(target, now, dwell = 160) {
    if (target !== this.target) {
      this.target = target;
      this.since = now;
      this.spent = false;
    }
    return Boolean(target && !this.spent && now - this.since >= dwell);
  }
}

export class GestureReader {
  tracks = new Map();

  read(result, now, aspect = 1, openPalmTravel = false) {
    const hands = [];
    const gestures = [];
    const active = new Set();

    for (const [index, landmarks] of result.landmarks.entries()) {
      const handedEntry = result.handedness?.[index]?.[0] || result.handednesses?.[index]?.[0];
      const rawHanded = handedEntry?.categoryName;
      const handedScore = handedEntry?.score ?? 0;
      const palm = landmarks[9];
      // MediaPipe HandLandmarker labels the person's anatomical hand ('Left' = user's left hand at raw palm.x >= 0.5)
      const side = (handedScore >= 0.65 && (rawHanded === 'Left' || rawHanded === 'Right'))
        ? rawHanded.toLowerCase()
        : (palm.x >= 0.5 ? 'left' : 'right');
      const label = rawHanded || side;
      const id = active.has(label) ? `${label}/${index}` : label;
      active.add(id);
      const pose = handPose(landmarks.map((point) => ({ x: point.x * aspect, y: point.y, z: (point.z || 0) * aspect })));
      const x = 1 - palm.x;
      const y = palm.y;
      const track = this.tracks.get(id) || { pose, since: now, emitted: false, samples: [], swiped: -Infinity };
      this.tracks.set(id, track);
      if (pose !== track.pose) {
        if (openPalmTravel) track.samples = [];
        track.pose = pose;
        track.since = now;
        track.emitted = false;
      }
      if (!track.emitted && pose !== 'neutral' && now - track.since >= 110) {
        gestures.push(pose);
        track.emitted = true;
      }
      const handEntry = { id, side, x: palm.x, y, landmarks, pose, stablePose: now - track.since >= 110 ? pose : null, swipe: null };
      hands.push(handEntry);
      const canSwipe = openPalmTravel ? pose === 'open' && palm.y <= .78 : !['fist', 'pinch', 'point', 'thumb', 'three'].includes(pose);
      if (!canSwipe) {
        track.samples = [];
        continue;
      }
      if (track.samples.length && now - track.samples.at(-1).time > 170) track.samples = [];
      track.samples = track.samples.filter((sample) => now - sample.time <= 410);
      track.samples.push({ x, y, time: now });
      const palmWidth = Math.hypot(landmarks[5].x - landmarks[17].x, (landmarks[5].y - landmarks[17].y) / aspect);
      const direction = now - track.swiped > 280 && swipeDirection(track.samples, palmWidth, aspect);
      if (direction) {
        handEntry.swipe = direction;
        gestures.push(direction);
        track.swiped = now;
        track.samples = [{ x, y, time: now }];
      }
    }
    for (const id of this.tracks.keys()) {
      if (!active.has(id)) this.tracks.delete(id);
    }
    return { hands, gestures };
  }
}

export async function loadHandTracker() {
  const { FilesetResolver, HandLandmarker } = await import('/mediapipe/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  const create = (delegate) => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/assets/hand-landmarker.task', delegate },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: .46,
    minHandPresenceConfidence: .46,
    minTrackingConfidence: .46,
  });
  try {
    return await create('GPU');
  } catch {
    return await create('CPU');
  }
}

export function mirrorPoint(video, point) {
  const width = video.clientWidth;
  const height = video.clientHeight;
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  return {
    x: width / 2 + (.5 - point.x) * video.videoWidth * scale,
    y: height / 2 + (point.y - .5) * video.videoHeight * scale,
  };
}

export function drawHands(canvas, video, hands) {
  const width = video.clientWidth;
  const height = video.clientHeight;
  const ratio = Math.min(window.devicePixelRatio, 2);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.strokeStyle = '#f6cf8b9e';
  context.lineWidth = 1.3;
  for (const hand of hands) {
    const points = hand.landmarks.map((point) => mirrorPoint(video, point));
    for (const link of links) {
      context.beginPath();
      const first = points[link[0]];
      context.moveTo(first.x, first.y);
      for (const index of link.slice(1)) context.lineTo(points[index].x, points[index].y);
      context.stroke();
    }
    context.fillStyle = '#ffe3a6cf';
    for (const point of points) {
      context.beginPath();
      context.arc(point.x, point.y, 1.8, 0, 2 * Math.PI);
      context.fill();
    }
  }
}
