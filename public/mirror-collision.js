const maskSize = 48;
const objectScales = { small: .13, medium: .21, large: .32 };

function contactAt(beam, object, shape) {
  const u = (beam.x - object.left) / object.width;
  if (u < 0 || u >= 1) return null;
  const start = Math.max(beam.top, object.top);
  const end = Math.min(beam.bottom, object.top + object.height);
  if (start >= end) return null;
  const size = shape ? Math.sqrt(shape.mask.length) : maskSize;
  const column = Math.floor(u * size);
  for (let row = 0; row < size; row++) {
    const v = (row + .5) / size;
    const y = object.top + object.height * v;
    if (y < start || y > end) continue;
    const occupied = shape ? shape.mask[row * size + column] > 0
      : object.round ? ((u - .5) * 2) ** 2 + ((v - .5) * 2) ** 2 <= 1 : true;
    if (occupied) return { x: beam.x, y };
  }
  return null;
}

export function mirrorCollision({ width, height, eye, shape, item, aim, alternate }) {
  const unit = Math.min(width, height * 1.5);
  const y = height * .65;
  const center = width / 2;
  const spacing = unit * .082;
  const top = y - unit * .125;
  const bottom = y + unit * .125;
  const beams = [-1, 1].map((side) => ({ x: center + spacing * side, top, bottom }));
  const round = item.effect !== 'veil';
  const aspect = shape ? shape.width / shape.height : round ? .68 : 1.18;
  const length = unit * (objectScales[item.sizeClass] ?? (round ? .17 : .26));
  const w = length * Math.min(1, aspect);
  const h = length * Math.min(1, 1 / aspect);
  const project = (x) => {
    const object = { left: x - w / 2, top: y - h / 2, width: w, height: h, round };
    const contacts = beams.map((beam) => contactAt(beam, object, shape));
    return { width, height, eye, beams, object, contacts, count: contacts.filter(Boolean).length };
  };
  if (Number.isFinite(aim)) return project(center + (aim - .5) * unit * .66);
  // With keyboard, mouse, or no tracked hand, snap to a valid lane automatically.
  const first = beams[alternate === 'right' ? 1 : 0].x;
  const second = beams[alternate === 'right' ? 0 : 1].x;
  const candidates = [center, first, second, first - w * .2, first + w * .2, second - w * .2, second + w * .2];
  return candidates.map(project).reduce((best, next) => next.count > best.count ? next : best);
}
