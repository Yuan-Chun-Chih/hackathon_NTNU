const palette = {
  reflect: '#ffd778',
  left: '#ff964b',
  right: '#ff964b',
  veil: '#8dd8e0',
  strike: '#a8fff0',
  crack: '#ffd38c',
  miss: '#ff5242',
  grab: '#ea4c3d',
  evade: '#d9c297',
  guard: '#8ef0de',
  fire: '#ff7d30',
  lightning: '#6be5ff',
  water: '#3fc2ff',
  stone: '#e8b37b',
  wind: '#8cf4be',
  resist: '#dcecf7',
};

const corePalette = {
  fire: '#fff2b5',
  lightning: '#f3ffff',
  water: '#e4fbff',
  stone: '#fff0cf',
  wind: '#e9fff4',
  reflect: '#fffbe0',
  crack: '#fff7dd',
  guard: '#e4fffb',
  veil: '#e3fbff',
  miss: '#ffd8be',
  grab: '#ffcabd',
};

export const spellTravelMs = { fire: 115, lightning: 0, water: 165, stone: 130, wind: 85 };

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function mix(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function channel(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function spellColor(itemColor, fallback) {
  if (typeof itemColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(itemColor)) return fallback;
  const r = parseInt(itemColor.slice(1, 3), 16);
  const g = parseInt(itemColor.slice(3, 5), 16);
  const b = parseInt(itemColor.slice(5, 7), 16);
  const luminance = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
  const lift = luminance < 0.45 ? (0.55 - luminance) * 185 : 0;
  const mixRatio = 0.62;
  const fr = parseInt(fallback.slice(1, 3), 16);
  const fg = parseInt(fallback.slice(3, 5), 16);
  const fb = parseInt(fallback.slice(5, 7), 16);
  const cr = Math.min(255, Math.round(channel(r, fr) * mixRatio + fr * (1 - mixRatio) + lift));
  const cg = Math.min(255, Math.round(channel(g, fg) * mixRatio + fg * (1 - mixRatio) + lift));
  const cb = Math.min(255, Math.round(channel(b, fb) * mixRatio + fb * (1 - mixRatio) + lift));
  return `#${[cr, cg, cb].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

const reducedMotionQuery = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;

function glowStroke(ctx, points, color, width, opacity, blurMul = 2.6) {
  if (points.length < 2 || opacity <= 0.005) return;
  const alpha = clamp(opacity, 0, 1);
  const baseWidth = Math.max(0.8, width);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  // Multi-pass soft halo replaces expensive Canvas shadowBlur
  if (blurMul > 1.2) {
    ctx.globalAlpha = alpha * 0.22;
    ctx.lineWidth = Math.min(44, baseWidth * (1 + blurMul * 0.72));
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.42;
    ctx.lineWidth = Math.min(28, baseWidth * (1 + blurMul * 0.34));
    ctx.stroke();
  }
  ctx.globalAlpha = alpha;
  ctx.lineWidth = baseWidth;
  ctx.stroke();
  ctx.restore();
}

function drawGlowOrb(ctx, x, y, radius, innerColor, outerColor, alpha) {
  if (radius <= 0.5 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.38, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAlchemyCircle(ctx, x, y, radius, angle, color, coreColor, alpha, sides = 6) {
  if (radius <= 2 || alpha <= 0.01) return;
  const a0 = clamp(alpha, 0, 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;

  // Soft outer halo stroke (replaces shadowBlur)
  ctx.globalAlpha = a0 * 0.28;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Outer engraved double circle
  ctx.globalAlpha = a0;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating runic ticks
  ctx.save();
  ctx.rotate(angle);
  const ticks = sides * 2;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.87, Math.sin(a) * radius * 0.87);
    ctx.lineTo(Math.cos(a) * radius * 0.99, Math.sin(a) * radius * 0.99);
    ctx.stroke();
  }

  // Inscribed star / polygon
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 1.1;
  for (let layer = 0; layer < 2; layer++) {
    ctx.beginPath();
    const rot = layer * (Math.PI / sides);
    for (let i = 0; i <= sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = Math.cos(a) * radius * 0.83;
      const py = Math.sin(a) * radius * 0.83;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Counter-rotating broken outer arc
  ctx.save();
  ctx.rotate(-angle * 1.35);
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 1.4;
  for (let seg = 0; seg < 3; seg++) {
    const start = (seg * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.09, start, start + Math.PI * 0.44);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function buildJaggedBolt(start, end, segments, jitter, seed) {
  const pts = [start];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const wave = Math.sin(seed * 17.3 + i * 11.7) * 0.65 + Math.cos(seed * 31.1 + i * 7.3) * 0.35;
    const offset = wave * jitter * taper;
    pts.push({
      x: start.x + dx * t + nx * offset,
      y: start.y + dy * t + ny * offset,
    });
  }
  pts.push(end);
  return pts;
}

function drawFlareStar(ctx, x, y, size, color, coreColor, alpha, rotation = 0) {
  if (size <= 1 || alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  for (const [len, thick, rot, col] of [
    [size, size * 0.12, 0, color],
    [size, size * 0.12, Math.PI / 2, color],
    [size * 0.62, size * 0.08, Math.PI / 4, coreColor],
    [size * 0.62, size * 0.08, -Math.PI / 4, coreColor],
    [size * 0.72, size * 0.05, 0, coreColor],
    [size * 0.72, size * 0.05, Math.PI / 2, coreColor],
  ]) {
    ctx.save();
    ctx.rotate(rot);
    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, col);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, Math.max(1.2, thick), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export class BattleEffects {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.effects = [];
    this.particles = [];
    this.flight = null;
    this.screenBloom = null;
    this.lastClock = 0;
    this.chargeState = {
      element: 'none',
      charge: 0,
      isCharging: false,
      interruptReady: false,
      guarding: false,
      shieldMs: 0,
      ambient: false,
      itemColor: '#9ad8cc',
      leftPos: null,
      rightPos: null,
    };
  }

  setChargeState(state) {
    this.chargeState = { ...this.chargeState, ...state };
  }

  setMirrorAim(layout, image, ready) {
    this.mirrorAim = layout && { layout, image, ready };
  }

  drawMirrorBeams(ctx, clock) {
    const impact = this.mirrorImpact;
    const age = impact ? (clock - impact.elapsed) / 1000 : 0;
    if (impact && age >= 1.02) this.mirrorImpact = null;
    const shot = this.mirrorImpact;
    const frame = shot || this.mirrorAim;
    if (!frame) return;
    const { eye, beams, object, contacts, width, height } = frame.layout;
    const active = shot && age >= .22;
    const fade = shot ? Math.min(1, (1.02 - age) * 2.3) : frame.ready ? .67 : .40;
    ctx.save();
    if (!active) {
      ctx.globalAlpha = .47;
      if (frame.image?.complete && frame.image.naturalWidth) {
        ctx.drawImage(frame.image, object.left, object.top, object.width, object.height);
      } else {
        ctx.beginPath();
        if (object.round) ctx.ellipse(object.left + object.width / 2, object.top + object.height / 2, object.width / 2, object.height / 2, 0, 0, Math.PI * 2);
        else ctx.rect(object.left, object.top, object.width, object.height);
        ctx.fillStyle = '#6d9ba3';
        ctx.strokeStyle = '#c9f8f1';
        ctx.lineWidth = 1.4;
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const [index, beam] of beams.entries()) {
      const contact = contacts[index];
      const end = contact || { x: beam.x, y: active ? height * .94 : beam.bottom };
      const color = contact ? '#b5ffde' : '#ff8d87';
      const approach = { x: beam.x, y: beam.top };
      ctx.setLineDash(active ? [] : [9, 7]);
      glowStroke(ctx, [eye, approach, end], color, active ? 5 : 2.2, fade, 2.2);
      if (active) glowStroke(ctx, [eye, approach, end], '#fff4d8', 1.7, fade * .75, 1.2);
      ctx.setLineDash([]);
      if (!contact) continue;
      drawGlowOrb(ctx, contact.x, contact.y, active ? 23 + age * 27 : 12, '#eefff4', color, fade);
      if (active) {
        if (shot.reflected) {
          const seam = mix(contact, { x: width * .51, y: height * .45 }, Math.min(1, (age - .22) * 8));
          glowStroke(ctx, [contact, seam], '#e5feff', 4.4, fade, 2.4);
        } else {
          drawAlchemyCircle(ctx, contact.x, contact.y, 11 + (age - .22) * 58, age, color, '#fdffec', fade, 4);
        }
      }
    }
    ctx.restore();
  }

  spawnParticles(origin, count, color, coreColor, options = {}) {
    const {
      minSpeed = 90,
      maxSpeed = 380,
      gravity = 160,
      minLife = 0.42,
      maxLife = 0.96,
      sizeMin = 2,
      sizeMax = 5.5,
      shape = 'spark',
      spread = Math.PI * 2,
      baseAngle = 0,
      drag = 0.95,
    } = options;
    for (let i = 0; i < count; i++) {
      const ratio = count > 1 ? i / count : 0.5;
      const angle = baseAngle + (ratio - 0.5) * spread + (Math.random() - 0.5) * 0.35;
      const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const life = minLife + Math.random() * (maxLife - minLife);
      this.particles.push({
        x: origin.x + (Math.random() - 0.5) * 14,
        y: origin.y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity,
        drag,
        age: 0,
        life,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color: i % 3 === 0 ? coreColor : color,
        coreColor,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
      });
    }
    if (this.particles.length > 160) {
      this.particles.splice(0, this.particles.length - 160);
    }
  }

  trigger(kind, arena, artifact, elapsed, itemColor, { target, presentation, mirrorHit, proof } = {}) {
    const rect = arena.getBoundingClientRect();
    const monster = arena.querySelector('.monster');
    const boss = monster.getBoundingClientRect();
    const object = artifact.getBoundingClientRect();
    const center = (element) => {
      const bounds = element?.getBoundingClientRect();
      return bounds && { x: bounds.x - rect.x + bounds.width / 2, y: bounds.y - rect.y + bounds.height / 2 };
    };
    const presentedAt = center(presentation);
    const eye = center(target) || {
      x: boss.x - rect.x + boss.width * Number(monster.dataset.sourceX || 0.5),
      y: boss.y - rect.y + boss.height * Number(monster.dataset.sourceY || 0.45),
    };
    const rightPos = this.chargeState.rightPos;
    const leftPos = this.chargeState.leftPos;
    const hand = object.width > 0
      ? { x: object.x - rect.x + object.width / 2, y: object.y - rect.y + object.height * 0.42 }
      : rightPos
        ? { x: rightPos[0] * rect.width, y: rightPos[1] * rect.height }
        : { x: rect.width * 0.66, y: rect.height * 0.78 };
    const leftHand = leftPos
      ? { x: leftPos[0] * rect.width, y: leftPos[1] * rect.height }
      : { x: rect.width * 0.24, y: rect.height * 0.74 };
    const side = kind.startsWith('lure-') ? kind.slice(5) : '';
    const pillarElement = side ? arena.querySelector(`.target-${side}`) : null;
    const pillar = pillarElement?.getBoundingClientRect();
    const ground = pillar
      ? { x: pillar.x - rect.x + pillar.width * 0.5, y: pillar.y - rect.y + pillar.height * 0.64 }
      : { x: rect.width / 2, y: rect.height * 0.94 };

    const element = kind.startsWith('cast-') || kind.startsWith('interrupt-') ? kind.split('-')[1] : null;
    const isBreak = kind.startsWith('interrupt-');
    const magical = ['veil', 'reflect', 'strike', 'crack'].includes(kind) || Boolean(side);
    const color = element
      ? palette[element]
      : magical
        ? spellColor(itemColor, palette[side || kind])
        : (palette[kind.split('-')[0]] || '#ff5242');
    const core = corePalette[element || kind.split('-')[0]] || '#fff6dd';

    if (magical || element) arena.style.setProperty('--spell-color', color);
    if (element || isBreak || kind === 'crack' || kind === 'reflect') {
      arena.classList.remove('spell-light');
      void arena.offsetWidth;
      arena.classList.add('spell-light');
    }

    // Subtle heavy-hit micro-recoil on arena (guarded by prefers-reduced-motion in CSS)
    if (isBreak || kind === 'crack' || kind === 'miss' || kind.startsWith('grab-')) {
      arena.classList.remove('hit-heavy');
      void arena.offsetWidth;
      arena.classList.add('hit-heavy');
      this.screenBloom = {
        color,
        elapsed,
        duration: isBreak ? 0.55 : 0.42,
        peak: isBreak ? 0.26 : 0.2,
      };
    } else if (element || kind === 'reflect') {
      this.screenBloom = { color, elapsed, duration: 0.34, peak: 0.14 };
    }

    const photoSource = proof ? proof.photo : !artifact.hidden && artifact.querySelector('img')?.getAttribute('src');
    if (photoSource && ['reflect', 'veil', 'lure-left', 'lure-right'].includes(kind)) {
      const image = arena.querySelector('#flying-artifact');
      if (image) {
        image.src = photoSource;
        image.dataset.cutout = proof ? String(Boolean(proof.cutout)) : artifact.dataset.cutout;
        image.dataset.mirror = String(Boolean(mirrorHit));
        image.hidden = false;
        const projected = mirrorHit?.object;
        this.flight = {
          image, elapsed, hand, kind, presentedAt,
          mirrorDestination: projected && { x: projected.left + projected.width / 2, y: projected.top + projected.height / 2,
            width: projected.width, height: projected.height },
        };
      }
    }

    if (mirrorHit) {
      this.mirrorImpact = { layout: mirrorHit, elapsed, ready: true, reflected: kind === 'reflect',
        image: artifact.dataset.cutout === 'true' ? artifact.querySelector('img') : null };
      return;
    }

    const duration = isBreak || kind === 'crack' || kind === 'reflect' ? 1.28 : 1.08;
    const effect = {
      kind,
      element,
      isBreak,
      side,
      eye,
      hand,
      leftHand,
      ground,
      presentedAt,
      elapsed,
      duration,
      color,
      core,
      seed: Math.random() * 100,
      burstSpawned: false,
    };
    this.effects.push(effect);
    if (this.effects.length > 8) this.effects.shift();

    // Immediate launch sparks from casting hand
    if (element) {
      const dx = eye.x - leftHand.x;
      const dy = eye.y - leftHand.y;
      const baseAngle = Math.atan2(dy, dx);
      this.spawnParticles(hand, isBreak ? 18 : 10, color, core, {
        minSpeed: 120,
        maxSpeed: 340,
        gravity: element === 'fire' ? -120 : 60,
        minLife: 0.28,
        maxLife: 0.62,
        sizeMin: 2,
        sizeMax: 4.5,
        shape: element === 'stone' ? 'shard' : element === 'water' ? 'orb' : 'spark',
        spread: 0.9,
        baseAngle,
      });
    }
  }

  clear() {
    this.effects = [];
    this.particles = [];
    this.screenBloom = null;
    this.mirrorAim = null;
    this.mirrorImpact = null;
    if (this.flight) {
      this.flight.image.hidden = true;
      this.flight.image.removeAttribute('src');
      this.flight = null;
    }
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawAmbientHandsAura(ctx, clock, lx, ly, rx, ry) {
    if (!this.chargeState.ambient) return;
    const t = clock / 1000;
    const pulseL = 0.16 + 0.11 * Math.sin(t * 1.55) + 0.04 * Math.cos(t * 3.1);
    const pulseR = 0.14 + 0.1 * Math.sin(t * 1.35 + 1.4) + 0.04 * Math.sin(t * 2.7);
    const rightAccent = spellColor(this.chargeState.itemColor, '#8ed8ca');

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (this.chargeState.charge <= 0.05) {
      drawGlowOrb(ctx, lx, ly, 62, 'rgba(255, 214, 140, 0.55)', 'rgba(225, 134, 72, 0.18)', pulseL);
      drawAlchemyCircle(ctx, lx, ly, 36 + Math.sin(t * 1.6) * 2.5, t * 0.38, '#f0be74', '#ffe7b3', pulseL * 0.72, 3);
      for (let i = 0; i < 6; i++) {
        const life = (t * 0.42 + i * 0.17) % 1;
        const fade = Math.sin(life * Math.PI);
        const px = lx + Math.sin(t * 1.4 + i * 2.1) * 25;
        const py = ly + 14 - life * 58;
        drawGlowOrb(ctx, px, py, 3.6 + (i % 2), '#fff2c9', i % 2 ? '#ffb96b' : '#8de0d3', fade * 0.34);
      }
    }

    drawGlowOrb(ctx, rx, ry, 58, rightAccent, 'rgba(130, 208, 212, 0.18)', pulseR);
    drawAlchemyCircle(ctx, rx, ry, 31 + Math.cos(t * 1.5) * 2, -t * 0.34, rightAccent, '#e2fff8', pulseR * 0.68, 4);
    for (let i = 0; i < 5; i++) {
      const life = (t * 0.36 + i * 0.22) % 1;
      const fade = Math.sin(life * Math.PI);
      const px = rx + Math.cos(t * 1.5 + i * 1.9) * 22;
      const py = ry + 12 - life * 52;
      drawGlowOrb(ctx, px, py, 3.2, '#ffffff', rightAccent, fade * 0.32);
    }
    ctx.restore();
  }

  drawChargingAura(ctx, width, height, clock) {
    const { element, charge, isCharging, interruptReady, guarding, shieldMs, leftPos, rightPos } = this.chargeState;
    const lx = leftPos ? leftPos[0] * width : width * 0.22;
    const ly = leftPos ? leftPos[1] * height : height * 0.73;
    const rx = rightPos ? rightPos[0] * width : width * 0.78;
    const ry = rightPos ? rightPos[1] * height : height * 0.73;
    const t = clock / 1000;

    this.drawAmbientHandsAura(ctx, clock, lx, ly, rx, ry);

    // Prominent protective alchemy barrier when guarding or item shield is active
    if (shieldMs > 0 || guarding) {
      const active = shieldMs > 0;
      const pulse = 0.78 + 0.22 * Math.sin(t * 5.2);
      const col = active ? '#7bf7e2' : '#7ae8d5';
      const core = active ? '#e9fffb' : '#f4fff8';
      const accent = active ? '#9efcf0' : '#f5d28c';
      const domeX = width * 0.5;
      const domeY = height * 0.96;
      const domeRx = Math.min(width * 0.44, 460);
      const domeRy = Math.min(height * 0.36, 280);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Foreground protective ward dome arc so guard is immediately unmistakable
      const domeGrad = ctx.createRadialGradient(domeX, domeY - domeRy * 0.35, domeRy * 0.12, domeX, domeY, domeRx);
      domeGrad.addColorStop(0, active ? 'rgba(130, 252, 232, 0.24)' : 'rgba(122, 232, 213, 0.16)');
      domeGrad.addColorStop(0.68, active ? 'rgba(100, 224, 214, 0.14)' : 'rgba(122, 232, 213, 0.10)');
      domeGrad.addColorStop(1, 'rgba(122, 232, 213, 0)');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.ellipse(domeX, domeY, domeRx, domeRy, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Double glowing dome rim
      ctx.strokeStyle = col;
      ctx.globalAlpha = (active ? 0.34 : 0.24) * pulse;
      ctx.lineWidth = active ? 13 : 9;
      ctx.beginPath();
      ctx.ellipse(domeX, domeY, domeRx, domeRy, 0, Math.PI * 1.04, Math.PI * 1.96);
      ctx.stroke();

      ctx.strokeStyle = core;
      ctx.globalAlpha = (active ? 0.85 : 0.68) * pulse;
      ctx.lineWidth = active ? 2.8 : 2.1;
      ctx.beginPath();
      ctx.ellipse(domeX, domeY, domeRx, domeRy, 0, Math.PI * 1.04, Math.PI * 1.96);
      ctx.stroke();

      // Hexagonal ward runes shimmering along the barrier crest
      const crests = 5;
      for (let i = 0; i < crests; i++) {
        const ang = Math.PI * (1.18 + (i / (crests - 1)) * 0.64);
        const hx = domeX + Math.cos(ang) * domeRx * 0.92;
        const hy = domeY + Math.sin(ang) * domeRy * 0.92;
        drawAlchemyCircle(ctx, hx, hy, active ? 24 : 18, t * (i % 2 ? 1.1 : -1.1), col, core, 0.42 * pulse, 6);
      }

      // Strong ward seal around left guarding fist + resonant halo on right
      drawGlowOrb(ctx, lx, ly, active ? 76 : 66, core, col, (active ? 0.56 : 0.42) * pulse);
      drawAlchemyCircle(ctx, lx, ly, active ? 58 : 50, t * 1.1, col, core, (active ? 0.84 : 0.68) * pulse, 6);
      drawAlchemyCircle(ctx, lx, ly, active ? 40 : 34, -t * 1.5, accent, core, (active ? 0.62 : 0.48) * pulse, 3);
      if (active) {
        drawGlowOrb(ctx, rx, ry, 58, core, col, 0.42 * pulse);
        drawAlchemyCircle(ctx, rx, ry, 46, -t * 1.1, col, core, 0.68 * pulse, 6);
      }
      ctx.restore();
    }

    if (element === 'none') return;

    const baseCol = palette[element] || palette.lightning;
    const coreCol = corePalette[element] || '#ffffff';
    const sidesMap = { fire: 3, lightning: 4, water: 5, stone: 6, wind: 3 };
    const sides = sidesMap[element] || 6;

    // Subtle element seal on left hand whenever a skill is selected (even before right fist charges)
    if (charge <= 0.02 && !isCharging) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlowOrb(ctx, lx, ly, 46, coreCol, baseCol, 0.28);
      drawAlchemyCircle(ctx, lx, ly, 34, t * 1.1, baseCol, coreCol, 0.44, sides);
      ctx.restore();
      return;
    }

    const radius = 32 + charge * 58;
    // Charge focuses in the right charging fist while left hand anchors the skill seal
    const cx = rx;
    const cy = ry;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Left skill anchor seal + subtle channeling filament to right fist
    drawGlowOrb(ctx, lx, ly, 44 + charge * 18, coreCol, baseCol, 0.28 + charge * 0.24);
    drawAlchemyCircle(ctx, lx, ly, 34 + charge * 10, t * 1.4, baseCol, coreCol, 0.42 + charge * 0.28, sides);

    // Core luminous nebula bloom on right charging fist
    drawGlowOrb(ctx, cx, cy, radius * 1.48, coreCol, baseCol, 0.38 + charge * 0.48);

    // Rotating geometric alchemy circle scaled by charge
    drawAlchemyCircle(ctx, cx, cy, radius * 0.96, -t * (1.4 + charge * 2.8), baseCol, coreCol, 0.42 + charge * 0.52, sides);

    if (element === 'fire') {
      // Swirling solar flame tongues & rising sparks
      for (let i = 0; i < 12; i++) {
        const ang = t * (3.2 + charge * 3.6) + (i * Math.PI * 2) / 12;
        const wobble = 0.62 + 0.22 * Math.sin(t * 6.5 + i * 1.7);
        const px = cx + Math.cos(ang) * radius * wobble;
        const py = cy + Math.sin(ang) * radius * 0.56 - Math.abs(Math.sin(t * 4.8 + i)) * 32 * charge;
        drawGlowOrb(ctx, px, py, 5 + charge * 8, '#fff4bf', i % 2 ? '#ff6a24' : '#ffaa38', 0.42 + charge * 0.48);
      }
      drawFlareStar(ctx, cx, cy, 26 + charge * 38, baseCol, coreCol, 0.35 + charge * 0.45, t * 1.4);
    } else if (element === 'lightning') {
      // Crackling multi-arc lightning cage
      const arcs = interruptReady ? 6 : 4;
      for (let a = 0; a < arcs; a++) {
        const baseA = t * 7.5 + a * ((Math.PI * 2) / arcs);
        const p1 = { x: cx + Math.cos(baseA) * radius * 0.25, y: cy + Math.sin(baseA) * radius * 0.25 };
        const p2 = { x: cx + Math.cos(baseA + 0.95) * radius * 1.15, y: cy + Math.sin(baseA + 0.95) * radius * 1.15 };
        const bolt = buildJaggedBolt(p1, p2, 5, 14 + charge * 10, Math.floor(t * 16) + a * 3.7);
        glowStroke(ctx, bolt, baseCol, 2.2 + charge * 2.4, 0.65 + charge * 0.35, 3);
        glowStroke(ctx, bolt, coreCol, 1.1, 0.9, 1.2);
      }
    } else if (element === 'water') {
      // Orbiting luminous water ribbons & dew spheres
      for (let i = 0; i < 10; i++) {
        const ang = t * (2.6 + charge * 2.4) + (i * Math.PI * 2) / 10;
        const px = cx + Math.cos(ang) * radius * 0.85;
        const py = cy + Math.sin(ang) * radius * 0.52;
        drawGlowOrb(ctx, px, py, 5 + charge * 6, '#e6fcff', baseCol, 0.45 + charge * 0.45);
      }
    } else if (element === 'stone') {
      // Orbiting faceted runic stone shards
      for (let i = 0; i < 6; i++) {
        const ang = t * 2.1 + (i * Math.PI * 2) / 6;
        const px = cx + Math.cos(ang) * radius * 0.92;
        const py = cy + Math.sin(ang) * radius * 0.68;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang + t * 2);
        ctx.fillStyle = coreCol;
        ctx.strokeStyle = baseCol;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.55 + charge * 0.4;
        ctx.beginPath();
        ctx.moveTo(0, -(5 + charge * 6));
        ctx.lineTo(4 + charge * 4, 0);
        ctx.lineTo(0, 5 + charge * 6);
        ctx.lineTo(-(4 + charge * 4), 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (element === 'wind') {
      // Spinning emerald gale crescents
      for (let i = 0; i < 3; i++) {
        const start = t * (4.4 + charge * 3.5) + (i * Math.PI * 2) / 3;
        ctx.strokeStyle = i === 0 ? coreCol : baseCol;
        ctx.lineWidth = 2.4 + charge * 2.2;
        ctx.globalAlpha = 0.45 + charge * 0.45;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * (0.72 + i * 0.14), start, start + Math.PI * 0.68);
        ctx.stroke();
      }
    }

    // Overcharge Interrupt-Ready Resonance Pulse + Energy Bridge linking Left skill hand -> Right charging fist
    if (interruptReady) {
      const pulse = 0.72 + 0.28 * Math.sin(t * 10);
      const ringR = radius + 12 + Math.sin(t * 10) * 5;
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = 9;
      ctx.globalAlpha = pulse * 0.26;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = coreCol;
      ctx.lineWidth = 2.8;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      const bridge = buildJaggedBolt({ x: lx, y: ly }, { x: rx, y: ry }, 9, 12, Math.floor(t * 14));
      glowStroke(ctx, bridge, baseCol, 2.8, 0.32 * pulse, 2.5);
      glowStroke(ctx, bridge, coreCol, 1.1, 0.55 * pulse, 1.2);
    }

    ctx.restore();
  }

  updateAndDrawParticles(ctx, dt) {
    if (!this.particles.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const progress = p.age / p.life;
      const alpha = Math.sin(Math.min(1, progress * 4) * (Math.PI / 2)) * (1 - progress);
      if (alpha <= 0.01) continue;

      if (p.shape === 'spark') {
        const speed = Math.hypot(p.vx, p.vy);
        const tailLen = Math.min(28, Math.max(5, speed * 0.055));
        const ang = Math.atan2(p.vy, p.vx);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * (1 - progress * 0.55);
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(ang) * tailLen, p.y - Math.sin(ang) * tailLen);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        const s = p.size * (1 - progress * 0.35);
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.4);
        ctx.lineTo(s * 0.9, s * 0.2);
        ctx.lineTo(-s * 0.2, s * 1.1);
        ctx.lineTo(-s, -s * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawGlowOrb(ctx, p.x, p.y, p.size * 2.1 * (1 - progress * 0.35), p.coreColor, p.color, alpha);
      }
    }
    ctx.restore();
  }

  drawSingleEffect(ctx, width, height, eff, clock) {
    const { kind, element, isBreak, side, eye, hand, leftHand, ground, elapsed, duration, color, core, seed, presentedAt } = eff;
    const age = Math.max(0, (clock - elapsed) / 1000);
    if (age > duration) return false;

    const norm = age / duration;
    const fade = Math.max(0, 1 - norm);
    const easeFade = fade * fade;
    const intercept = { x: width * (kind === 'reflect' ? 0.51 : 0.5), y: height * (kind === 'reflect' ? 0.57 : 0.61) };
    const flightTime = 0.23;
    const progress = Math.min(1, age / flightTime);
    const travelMs = spellTravelMs[element] || 0;
    const spellProgress = travelMs ? Math.min(1, (age * 1000) / travelMs) : 1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    let impact = eye;
    let shouldSpawnBurst = spellProgress >= 1;

    if (element === 'fire') {
      const tip = mix(hand, eye, spellProgress);
      // Twin spiralling solar-flame ribbons + incandescent core
      for (const phase of [-1, 1]) {
        const pts = [];
        const steps = 16;
        const dx = tip.x - leftHand.x;
        const dy = tip.y - leftHand.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const swirl = Math.sin(t * Math.PI * 3 - age * 22) * (isBreak ? 28 : 18) * phase * Math.sin(t * Math.PI);
          pts.push({
            x: leftHand.x + dx * t + nx * swirl,
            y: leftHand.y + dy * t + ny * swirl,
          });
        }
        glowStroke(ctx, pts, phase === 1 ? '#ff5518' : '#ffa43c', (isBreak ? 16 : 10) * fade + 2, fade * 0.9, 2.8);
      }
      glowStroke(ctx, [hand, tip], core, (isBreak ? 7 : 4) * fade + 1, fade, 2);

      if (spellProgress >= 1) {
        const hitAge = Math.max(0, age - travelMs / 1000);
        drawGlowOrb(ctx, eye.x, eye.y, (isBreak ? 145 : 95) * (0.4 + hitAge * 0.9), core, color, easeFade * 0.85);
        drawAlchemyCircle(ctx, eye.x, eye.y, 26 + hitAge * (isBreak ? 185 : 120), hitAge * 2.5, color, core, easeFade * 0.85, 3);
        drawFlareStar(ctx, eye.x, eye.y, (isBreak ? 135 : 85) * fade, color, core, easeFade, hitAge * 1.6);
        if (isBreak) {
          ctx.strokeStyle = '#ffcf78';
          ctx.lineWidth = 4.5 * easeFade;
          ctx.globalAlpha = easeFade;
          ctx.beginPath();
          ctx.arc(eye.x, eye.y, 24 + hitAge * 230, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      impact = eye;
    } else if (element === 'lightning') {
      const flickSeed = seed + Math.floor(age * 28) * 1.37;
      // Primary high-voltage trunk from left hand to boss eye
      const mainBolt = buildJaggedBolt(leftHand, eye, 11, isBreak ? 36 : 24, flickSeed);
      const rightBolt = buildJaggedBolt(hand, eye, 9, isBreak ? 26 : 18, flickSeed + 7.1);
      glowStroke(ctx, mainBolt, '#3acbff', (isBreak ? 18 : 11) * fade + 2, fade * 0.9, 3.2);
      glowStroke(ctx, mainBolt, core, (isBreak ? 5.5 : 3) * fade + 1, fade, 1.4);
      glowStroke(ctx, rightBolt, '#b99cff', (isBreak ? 9 : 6) * fade + 1, fade * 0.8, 2.6);
      glowStroke(ctx, rightBolt, core, 2 * fade + 0.8, fade, 1.2);

      // Forked offshoot branches
      const branches = isBreak ? 5 : 3;
      for (let b = 0; b < branches; b++) {
        const idx = 2 + (b * 2) % (mainBolt.length - 3);
        const start = mainBolt[idx];
        const ang = Math.atan2(eye.y - start.y, eye.x - start.x) + (b % 2 ? 0.65 : -0.65);
        const dist = 55 + (b % 3) * 32;
        const end = { x: start.x + Math.cos(ang) * dist, y: start.y + Math.sin(ang) * dist };
        const fork = buildJaggedBolt(start, end, 4, 14, flickSeed + b * 4.3);
        glowStroke(ctx, fork, color, 4 * fade + 1, fade * 0.85, 2.4);
        glowStroke(ctx, fork, core, 1.4, fade, 1);
      }

      // Electric discharge corona + double plasma shockwave
      drawGlowOrb(ctx, eye.x, eye.y, (isBreak ? 155 : 100) * (0.35 + age * 0.8), core, color, easeFade * 0.9);
      drawFlareStar(ctx, eye.x, eye.y, (isBreak ? 150 : 95) * fade, color, core, easeFade, age * 4);
      if (isBreak) {
        drawAlchemyCircle(ctx, eye.x, eye.y, 22 + age * 210, -age * 3.8, color, core, easeFade * 0.88, 4);
        ctx.strokeStyle = core;
        ctx.lineWidth = 4 * easeFade;
        ctx.globalAlpha = easeFade;
        ctx.beginPath();
        ctx.arc(eye.x, eye.y, 18 + age * 260, 0, Math.PI * 2);
        ctx.stroke();
      }
      impact = eye;
    } else if (element === 'water') {
      const tip = mix(hand, eye, spellProgress);
      for (let wave = -1; wave <= 1; wave++) {
        const stream = Array.from({ length: 16 }, (_, idx) => {
          const t = idx / 15;
          const pt = mix(hand, tip, t);
          const sway = Math.sin(t * 10 - age * 22 + wave * 1.4) * (16 + Math.abs(wave) * 8) * Math.sin(t * Math.PI);
          return { x: pt.x + wave * 12 + sway, y: pt.y + wave * 5 };
        });
        glowStroke(ctx, stream, wave === 0 ? core : color, wave === 0 ? 5 * fade + 1 : 12 * fade + 2, fade * 0.9, 2.6);
      }
      if (spellProgress >= 1) {
        const hitAge = Math.max(0, age - travelMs / 1000);
        for (let r = 0; r < 3; r++) {
          const ringR = 16 + hitAge * (130 + r * 55);
          ctx.strokeStyle = r === 0 ? core : color;
          ctx.lineWidth = (3.4 - r * 0.8) * easeFade;
          ctx.globalAlpha = easeFade * (0.9 - r * 0.22);
          ctx.beginPath();
          ctx.ellipse(eye.x, eye.y, ringR, ringR * 0.56, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        drawGlowOrb(ctx, eye.x, eye.y, 105 * fade, core, color, easeFade * 0.72);
      }
      impact = tip;
    } else if (element === 'stone') {
      const tip = mix(hand, eye, spellProgress);
      for (let shard = 1; shard <= 6; shard++) {
        const pt = mix(hand, tip, shard / 6);
        const radius = (9 + shard * 2.5) * (0.5 + fade * 0.7);
        const shape = Array.from({ length: 7 }, (_, idx) => {
          const a = (idx % 6) * (Math.PI / 3) + age * (shard + 1.5);
          return { x: pt.x + Math.cos(a) * radius * 1.35, y: pt.y + Math.sin(a) * radius };
        });
        glowStroke(ctx, shape, shard % 2 ? color : core, 4.5 * fade + 1, fade, 2.2);
      }
      if (spellProgress >= 1) {
        const hitAge = Math.max(0, age - travelMs / 1000);
        drawAlchemyCircle(ctx, eye.x, eye.y, 24 + hitAge * 155, hitAge * 1.6, color, core, easeFade * 0.92, 6);
        // Radial fracture lines
        for (let f = 0; f < 8; f++) {
          const a = (f / 8) * Math.PI * 2 + seed * 0.1;
          const len = (40 + (f % 3) * 28) * Math.min(1, hitAge * 4.5);
          const end = { x: eye.x + Math.cos(a) * len, y: eye.y + Math.sin(a) * len };
          glowStroke(ctx, buildJaggedBolt(eye, end, 4, 8, seed + f), core, 2.8 * easeFade, easeFade, 2);
        }
      }
      impact = tip;
    } else if (element === 'wind') {
      const tip = mix(hand, eye, spellProgress);
      for (let blade = -1; blade <= 1; blade++) {
        const spin = blade * 0.55 + age * 2.4;
        const arc = Array.from({ length: 14 }, (_, idx) => {
          const a = -1.15 + (idx / 13) * 2.3 + spin;
          return {
            x: tip.x + blade * 22 + Math.cos(a) * (58 + Math.abs(blade) * 18),
            y: tip.y + Math.sin(a) * (92 + Math.abs(blade) * 16),
          };
        });
        glowStroke(ctx, arc, blade === 0 ? core : color, (isBreak ? 8 : 5) * fade + 2, fade, 2.8);
      }
      if (spellProgress >= 1) {
        const hitAge = Math.max(0, age - travelMs / 1000);
        const slashLen = (isBreak ? 145 : 105) * Math.min(1, hitAge * 8);
        glowStroke(ctx, [{ x: eye.x - slashLen, y: eye.y - slashLen * 0.52 }, { x: eye.x + slashLen, y: eye.y + slashLen * 0.52 }], core, 6 * easeFade + 1, easeFade, 3);
        glowStroke(ctx, [{ x: eye.x + slashLen * 0.85, y: eye.y - slashLen * 0.62 }, { x: eye.x - slashLen * 0.85, y: eye.y + slashLen * 0.62 }], color, 7 * easeFade + 1, easeFade, 3);
        drawAlchemyCircle(ctx, eye.x, eye.y, 30 + hitAge * 170, hitAge * 4.2, color, core, easeFade * 0.78, 3);
      }
      impact = tip;
    } else if (kind === 'resist') {
      const radius = 32 + age * 88;
      drawAlchemyCircle(ctx, eye.x, eye.y, radius, age * 1.5, color, '#ffffff', easeFade * 0.92, 6);
      drawGlowOrb(ctx, eye.x, eye.y, radius * 0.9, '#ffffff', color, easeFade * 0.35);
    } else if (kind === 'reflect') {
      const beamTip = mix(eye, intercept, progress);
      glowStroke(ctx, [eye, beamTip], '#ffab61', 12 * fade + 2, fade * 0.82, 2.6);
      glowStroke(ctx, [eye, beamTip], '#fff4d4', 3.2 * fade + 1, fade, 1.5);
      impact = beamTip;
      shouldSpawnBurst = progress >= 1;
      if (progress >= 1) {
        const reboundT = Math.min(1, (age - flightTime) * 7.5);
        const rebound = mix(intercept, eye, reboundT);
        drawAlchemyCircle(ctx, intercept.x, intercept.y, 44 + (age - flightTime) * 65, age * 3.2, color, core, easeFade * 0.95, 6);
        glowStroke(ctx, [intercept, rebound], color, 24 * fade + 2, fade, 3.2);
        glowStroke(ctx, [intercept, rebound], '#ffffff', 5 * fade + 1, fade, 1.8);
        drawFlareStar(ctx, rebound.x, rebound.y, 125 * easeFade, color, '#ffffff', easeFade, age * 2.5);
        impact = rebound;
      }
    } else if (side) {
      const targetTip = mix(eye, ground, Math.min(1, age * 9));
      glowStroke(ctx, [eye, targetTip], color, 14 * fade + 2, fade, 3);
      glowStroke(ctx, [eye, targetTip], '#fff6da', 3.5 * fade + 1, fade, 1.5);
      for (let r = 0; r < 3; r++) {
        ctx.strokeStyle = r === 0 ? '#fff6da' : color;
        ctx.lineWidth = (3.6 - r) * easeFade;
        ctx.globalAlpha = easeFade * (0.9 - r * 0.25);
        ctx.beginPath();
        ctx.arc(ground.x, ground.y, 20 + age * (140 + r * 60), 0, Math.PI * 2);
        ctx.stroke();
      }
      impact = ground;
    } else if (kind === 'guard') {
      const shield = { x: width * 0.36, y: height * 0.68 };
      glowStroke(ctx, [eye, shield], '#f6be82', 8 + 10 * fade, fade * 0.8, 2.8);
      drawAlchemyCircle(ctx, shield.x, shield.y, 46 + age * 95, age * 2.4, color, core, easeFade * 0.95, 6);
      drawGlowOrb(ctx, shield.x, shield.y, 85 + age * 70, core, color, easeFade * 0.42);
      impact = shield;
    } else if (presentedAt) {
      const { x, y } = presentedAt;
      drawGlowOrb(ctx, x, y, 58 + age * 55, core, color, easeFade * .54);
      drawAlchemyCircle(ctx, x, y, 32 + age * 48, age * 2, color, core, fade, 5);
      impact = presentedAt;
      shouldSpawnBurst = progress >= 1;
    } else if (kind === 'veil') {
      const beamTip = mix(eye, intercept, progress);
      glowStroke(ctx, [eye, beamTip], '#f38c61', 10 * fade + 2, fade, 2.5);
      if (progress >= 1) {
        const spread = (age - flightTime) * 260 + 50;
        drawGlowOrb(ctx, intercept.x, intercept.y, spread * 1.1, core, color, easeFade * 0.55);
        drawAlchemyCircle(ctx, intercept.x, intercept.y, spread * 0.72, -age * 1.8, color, core, easeFade * 0.85, 5);
      }
      impact = beamTip;
    } else if (kind === 'crack') {
      glowStroke(ctx, [hand, eye], color, 20 * fade + 2, fade, 3.2);
      glowStroke(ctx, [hand, eye], '#ffffff', 5 * fade + 1, fade, 1.6);
      drawFlareStar(ctx, eye.x, eye.y, 175 * easeFade, color, '#ffffff', easeFade, age * 1.2);
      for (let f = 0; f < 10; f++) {
        const a = (f / 10) * Math.PI * 2 + 0.2;
        const len = (90 + (f % 3) * 52) * Math.min(1, age * 4.5);
        const end = { x: eye.x + Math.cos(a) * len, y: eye.y + Math.sin(a) * len };
        glowStroke(ctx, buildJaggedBolt(eye, end, 5, 13, seed + f * 2.1), f % 2 ? '#ffffff' : color, 3.2 * easeFade, easeFade, 2.2);
      }
    } else if (kind === 'strike') {
      const tip = mix(hand, eye, Math.min(1, age * 10));
      glowStroke(ctx, [hand, tip], color, 16 * fade + 2, fade, 2.8);
      glowStroke(ctx, [hand, tip], '#ffffff', 4 * fade + 1, fade, 1.4);
      drawFlareStar(ctx, tip.x, tip.y, 90 * easeFade, color, '#ffffff', easeFade, age * 3);
    } else if (kind.startsWith('grab-') || kind.startsWith('evade-')) {
      const grabbed = kind.startsWith('grab-');
      const direction = kind.endsWith('left') ? -1 : 1;
      const target = { x: width * (0.5 + direction * 0.28 * (grabbed ? 1 : -1)), y: height * 0.91 };
      for (let index = -1; index <= 1; index++) {
        const start = { x: eye.x + index * 34, y: eye.y + 46 };
        const tip = { x: target.x + index * 36, y: target.y - Math.abs(index) * 34 };
        const extent = Math.min(1, age * 6.5);
        const curr = mix(start, tip, extent);
        const mid = { x: (start.x + curr.x) * 0.5 + direction * 24, y: (start.y + curr.y) * 0.5 };
        glowStroke(ctx, [start, mid, curr], color, (grabbed ? 14 : 7) * fade + 1, fade * 0.92, 3);
        glowStroke(ctx, [start, mid, curr], core, (grabbed ? 3.5 : 1.8) * fade, fade, 1.2);
      }
      impact = target;
    } else if (kind === 'miss') {
      glowStroke(ctx, [eye, ground], color, 20 * fade + 2, fade, 3.2);
      glowStroke(ctx, [eye, ground], '#ffe3b4', 5 * fade + 1, fade, 1.6);
      drawGlowOrb(ctx, ground.x, ground.y, 130 * easeFade, '#ffe3b4', color, easeFade * 0.65);
      impact = ground;
    }

    // Spawn rich impact burst once projectile reaches target
    if (shouldSpawnBurst && !eff.burstSpawned) {
      eff.burstSpawned = true;
      const burstCount = isBreak || kind === 'crack' || kind === 'reflect' ? 46 : 28;
      const shape = element === 'stone' || kind === 'crack'
        ? 'shard'
        : element === 'water' || kind === 'veil'
          ? 'orb'
          : 'spark';
      this.spawnParticles(impact, burstCount, color, core, {
        minSpeed: isBreak ? 130 : 80,
        maxSpeed: isBreak ? 520 : 370,
        gravity: element === 'fire' ? -80 : element === 'wind' ? 20 : 210,
        minLife: 0.36,
        maxLife: isBreak ? 1.05 : 0.78,
        sizeMin: 2.2,
        sizeMax: isBreak ? 6.2 : 4.6,
        shape,
      });
    }

    ctx.restore();
    return true;
  }

  draw(clock) {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    if (this.canvas.width !== Math.round(width * scale) || this.canvas.height !== Math.round(height * scale)) {
      this.canvas.width = Math.round(width * scale);
      this.canvas.height = Math.round(height * scale);
    }
    const ctx = this.context;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const dt = this.lastClock ? clamp((clock - this.lastClock) / 1000, 0, 0.05) : 0.016;
    this.lastClock = clock;

    // Gentle non-strobing screen bloom for major spell/interrupt impacts
    if (this.screenBloom) {
      const bAge = (clock - this.screenBloom.elapsed) / 1000;
      if (bAge >= this.screenBloom.duration) {
        this.screenBloom = null;
      } else {
        const bFade = 1 - bAge / this.screenBloom.duration;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(width * 0.5, height * 0.42, width * 0.08, width * 0.5, height * 0.46, width * 0.72);
        grad.addColorStop(0, this.screenBloom.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.globalAlpha = this.screenBloom.peak * bFade * bFade;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }

    // Real-time hand charging alchemy aura
    this.drawChargingAura(ctx, width, height, clock);
    this.drawMirrorBeams(ctx, clock);

    // Flying real-world artifact overlay
    if (this.flight) {
      const { image, elapsed: launched, hand: origin, kind: spell, presentedAt, mirrorDestination } = this.flight;
      const duration = Math.max(0, (clock - launched) / 1000);
      if (duration > 1.08) {
        image.hidden = true;
        image.removeAttribute('src');
        this.flight = null;
      } else {
        const travel = Math.min(1, duration / 0.23);
        const destination = mirrorDestination || (presentedAt ? { x: presentedAt.x, y: presentedAt.y - Math.min(65, height * .075) }
          : { x: width * (spell === 'reflect' ? 0.51 : 0.5), y: height * (spell === 'reflect' ? 0.57 : 0.61) });
        const reduced = Boolean(reducedMotionQuery?.matches);
        const position = mix(origin, destination, reduced ? 1 : 1 - (1 - travel) ** 2);
        const size = mirrorDestination?.width || Math.min(width * 0.29, presentedAt ? 155 : spell === 'veil' ? 245 : 150);
        image.style.left = `${position.x}px`;
        image.style.top = `${position.y}px`;
        const scale = .48 + travel * .52;
        image.style.width = `${size * scale}px`;
        image.style.height = mirrorDestination ? `${mirrorDestination.height * scale}px` : '';
        image.style.opacity = String(Math.max(0, Math.min(1, (1.03 - duration) * 3.4)));
        image.style.rotate = `${spell === 'reflect' && !mirrorDestination ? -19 * travel : 0}deg`;
      }
    }

    // Active concurrent battle bursts
    for (let i = this.effects.length - 1; i >= 0; i--) {
      if (!this.drawSingleEffect(ctx, width, height, this.effects[i], clock)) {
        this.effects.splice(i, 1);
      }
    }

    // Persistent spark / shard / orb particle field
    this.updateAndDrawParticles(ctx, dt);
  }
}
