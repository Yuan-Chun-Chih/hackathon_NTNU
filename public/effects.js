const palette = {
  reflect: '#ffd375',
  left: '#fb934c',
  right: '#fb934c',
  veil: '#93c9d0',
  strike: '#b3fff0',
  crack: '#e8b879',
  miss: '#ff614b',
  grab: '#dd614f',
  evade: '#bba781',
  guard: '#91e2d5',
  fire: '#ff8a3d',
  lightning: '#7ce7ff',
  water: '#48b8f3',
  stone: '#dfa878',
  wind: '#abf0c9',
  resist: '#dbe7f0',
};

export const spellTravelMs = { fire: 110, lightning: 0, water: 165, stone: 125, wind: 85 };

function path(context, points, color, width, opacity) {
  if (!points.length) return;
  context.strokeStyle = color;
  context.shadowColor = color;
  context.shadowBlur = width * 2.4;
  context.lineWidth = width;
  context.globalAlpha = opacity;
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) context.lineTo(point.x, point.y);
  context.stroke();
}

function mix(a, b, amount) {
  return { x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount };
}

function channel(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function spellColor(itemColor, fallback) {
  if (typeof itemColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(itemColor)) return fallback;
  const r = parseInt(itemColor.slice(1, 3), 16);
  const g = parseInt(itemColor.slice(3, 5), 16);
  const b = parseInt(itemColor.slice(5, 7), 16);
  const luminance = (r * .299 + g * .587 + b * .114) / 255;
  const lift = luminance < .45 ? (.55 - luminance) * 185 : 0;
  const mixRatio = .62;
  const fr = parseInt(fallback.slice(1, 3), 16);
  const fg = parseInt(fallback.slice(3, 5), 16);
  const fb = parseInt(fallback.slice(5, 7), 16);
  const cr = Math.min(255, Math.round(channel(r, fr) * mixRatio + fr * (1 - mixRatio) + lift));
  const cg = Math.min(255, Math.round(channel(g, fg) * mixRatio + fg * (1 - mixRatio) + lift));
  const cb = Math.min(255, Math.round(channel(b, fb) * mixRatio + fb * (1 - mixRatio) + lift));
  return `#${[cr, cg, cb].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

export class BattleEffects {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.active = null;
    this.flight = null;
    this.chargeState = {
      element: 'none',
      charge: 0,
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

  trigger(kind, arena, artifact, elapsed, itemColor) {
    const rect = arena.getBoundingClientRect();
    const monster = arena.querySelector('.monster');
    const boss = monster.getBoundingClientRect();
    const object = artifact.getBoundingClientRect();
    const eye = {
      x: boss.x - rect.x + boss.width * Number(monster.dataset.sourceX || .5),
      y: boss.y - rect.y + boss.height * Number(monster.dataset.sourceY || .45),
    };
    const hand = object.width > 0
      ? { x: object.x - rect.x + object.width / 2, y: object.y - rect.y + object.height * .42 }
      : { x: rect.width * .62, y: rect.height * .79 };
    const leftHand = { x: rect.width * .21, y: rect.height * .74 };
    const side = kind.startsWith('lure-') ? kind.slice(5) : '';
    const pillarElement = side ? arena.querySelector(`.target-${side}`) : null;
    const pillar = pillarElement?.getBoundingClientRect();
    const ground = pillar
      ? { x: pillar.x - rect.x + pillar.width * .5, y: pillar.y - rect.y + pillar.height * .64 }
      : { x: rect.width / 2, y: rect.height * .96 };
    const particles = Array.from({ length: 42 }, (_, index) => {
      const angle = index * 2.4;
      const speed = 15 + (index % 10) * 9;
      return { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed, size: 1.5 + index % 4 };
    });

    const element = kind.startsWith('cast-') || kind.startsWith('interrupt-') ? kind.split('-')[1] : null;
    const magical = ['veil', 'reflect', 'strike', 'crack'].includes(kind) || Boolean(side);
    const color = element ? palette[element] : magical ? spellColor(itemColor, palette[side || kind]) : (palette[kind.split('-')[0]] || '#ff614b');
    if (magical || element) arena.style.setProperty('--spell-color', color);
    if (element) {
      arena.classList.remove('spell-light');
      void arena.offsetWidth;
      arena.classList.add('spell-light');
    }

    const photoSource = !artifact.hidden && artifact.querySelector('img')?.getAttribute('src');
    if (photoSource && ['reflect', 'veil', 'lure-left', 'lure-right'].includes(kind)) {
      const image = arena.querySelector('#flying-artifact');
      if (image) {
        image.src = photoSource;
        image.hidden = false;
        this.flight = { image, elapsed, hand, kind };
      }
    }
    this.active = { kind, element, side, eye, hand, leftHand, ground, particles, elapsed, color };
  }

  clear() {
    this.active = null;
    if (this.flight) {
      this.flight.image.hidden = true;
      this.flight.image.removeAttribute('src');
      this.flight = null;
    }
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawAmbientHandsAura(ctx, width, height, clock, lx, ly, rx, ry) {
    if (!this.chargeState.ambient) return;
    const t = clock / 1000;
    const pulseL = 0.14 + 0.11 * Math.sin(t * 1.55) + 0.05 * Math.cos(t * 3.1);
    const pulseR = 0.12 + 0.10 * Math.sin(t * 1.35 + 1.4) + 0.04 * Math.sin(t * 2.7);
    const rightAccent = spellColor(this.chargeState.itemColor, '#8ed8ca');

    ctx.save();
    // Soft dormant alchemy aura around Left casting hand
    if (this.chargeState.charge <= 0.05) {
      const gradL = ctx.createRadialGradient(lx, ly, 4, lx, ly, 58);
      gradL.addColorStop(0, 'rgba(255, 206, 128, 0.72)');
      gradL.addColorStop(0.45, 'rgba(225, 134, 72, 0.28)');
      gradL.addColorStop(1, 'rgba(225, 134, 72, 0)');
      ctx.fillStyle = gradL;
      ctx.globalAlpha = pulseL;
      ctx.beginPath();
      ctx.arc(lx, ly, 58, 0, Math.PI * 2);
      ctx.fill();

      // Slow drifting latent rune ring + flickering embers
      ctx.strokeStyle = '#f5c77e';
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = pulseL * 0.72;
      ctx.beginPath();
      ctx.arc(lx, ly, 31 + Math.sin(t * 1.8) * 3, t * 0.45, t * 0.45 + Math.PI * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lx, ly, 39 - Math.cos(t * 1.4) * 2, -t * 0.35 + 1.2, -t * 0.35 + 2.7);
      ctx.stroke();

      for (let i = 0; i < 5; i++) {
        const life = (t * 0.42 + i * 0.21) % 1;
        const fade = Math.sin(life * Math.PI);
        const px = lx + Math.sin(t * 1.4 + i * 2.1) * 22;
        const py = ly + 12 - life * 54;
        ctx.fillStyle = i % 2 ? '#ffe1a6' : '#8de0d3';
        ctx.globalAlpha = fade * (0.14 + 0.14 * Math.sin(t * 2.6 + i));
        ctx.beginPath();
        ctx.arc(px, py, 1.5 + (i % 2) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft dormant resonance aura around Right hand / held relic
    const gradR = ctx.createRadialGradient(rx, ry, 4, rx, ry, 54);
    gradR.addColorStop(0, rightAccent);
    gradR.addColorStop(0.5, 'rgba(130, 208, 212, 0.22)');
    gradR.addColorStop(1, 'rgba(130, 208, 212, 0)');
    ctx.fillStyle = gradR;
    ctx.globalAlpha = pulseR;
    ctx.beginPath();
    ctx.arc(rx, ry, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rightAccent;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = pulseR * 0.75;
    ctx.beginPath();
    ctx.arc(rx, ry, 28 + Math.cos(t * 1.6) * 2.5, -t * 0.4, -t * 0.4 + Math.PI * 1.1);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const life = (t * 0.36 + i * 0.27) % 1;
      const fade = Math.sin(life * Math.PI);
      const px = rx + Math.cos(t * 1.5 + i * 1.9) * 20;
      const py = ry + 10 - life * 48;
      ctx.fillStyle = rightAccent;
      ctx.globalAlpha = fade * (0.14 + 0.12 * Math.cos(t * 2.2 + i));
      ctx.beginPath();
      ctx.arc(px, py, 1.4 + (i % 2) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawChargingAura(ctx, width, height, clock) {
    const { element, charge, interruptReady, guarding, shieldMs, leftPos, rightPos } = this.chargeState;
    const lx = leftPos ? leftPos[0] * width : width * .21;
    const ly = leftPos ? leftPos[1] * height : height * .73;
    const rx = rightPos ? rightPos[0] * width : width * .78;
    const ry = rightPos ? rightPos[1] * height : height * .73;
    const t = clock / 1000;

    this.drawAmbientHandsAura(ctx, width, height, clock, lx, ly, rx, ry);

    // Active protective shield bubble around hands
    if (shieldMs > 0 || guarding) {
      const alpha = shieldMs > 0 ? .55 : .24;
      const col = shieldMs > 0 ? '#93f2e3' : '#d5b98e';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = shieldMs > 0 ? 3.5 : 2;
      ctx.globalAlpha = alpha + Math.sin(t * 4) * .06;
      ctx.beginPath();
      ctx.arc(lx, ly, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (element === 'none' || charge <= 0.02) return;

    const isFire = element === 'fire';
    const baseCol = palette[element] || palette.lightning;
    const coreCol = isFire ? '#ffe28a' : '#e6ffff';
    const radius = 26 + charge * 52;

    ctx.save();
    // Swirling outer charge ring
    const grad = ctx.createRadialGradient(lx, ly, 4, lx, ly, radius * 1.3);
    grad.addColorStop(0, coreCol);
    grad.addColorStop(0.45, baseCol + 'bb');
    grad.addColorStop(1, baseCol + '00');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.45 + charge * 0.45;
    ctx.beginPath();
    ctx.arc(lx, ly, radius * 1.25, 0, Math.PI * 2);
    ctx.fill();

    if (isFire) {
      // Rising fire wisps & rotating solar ring
      for (let i = 0; i < 8; i++) {
        const ang = t * (3.2 + charge * 3) + (i * Math.PI) / 4;
        const px = lx + Math.cos(ang) * radius * (0.65 + 0.15 * Math.sin(t * 7 + i));
        const py = ly + Math.sin(ang) * radius * 0.55 - Math.abs(Math.sin(t * 5 + i)) * 24 * charge;
        ctx.fillStyle = i % 2 ? '#ffe596' : '#ff6b2b';
        ctx.globalAlpha = 0.4 + charge * 0.55;
        ctx.beginPath();
        ctx.arc(px, py, 3 + charge * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Crackling jagged lightning arcs around left hand
      ctx.strokeStyle = coreCol;
      ctx.shadowColor = baseCol;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 1.6 + charge * 1.8;
      ctx.globalAlpha = 0.55 + charge * 0.45;
      const arcs = interruptReady ? 5 : 3;
      for (let a = 0; a < arcs; a++) {
        const baseA = t * 8 + a * 2.1;
        const x1 = lx + Math.cos(baseA) * radius * 0.35;
        const y1 = ly + Math.sin(baseA) * radius * 0.35;
        const xm = lx + Math.cos(baseA + 0.5) * radius * 0.85 + Math.sin(t * 37 + a) * 14;
        const ym = ly + Math.sin(baseA + 0.5) * radius * 0.85 + Math.cos(t * 31 + a) * 14;
        const x2 = lx + Math.cos(baseA + 0.9) * radius * 1.1;
        const y2 = ly + Math.sin(baseA + 0.9) * radius * 1.1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(xm, ym);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    // Overcharge Interrupt-Ready Pulse Ring
    if (interruptReady) {
      ctx.strokeStyle = coreCol;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 14);
      ctx.beginPath();
      ctx.arc(lx, ly, radius + 8 + Math.sin(t * 14) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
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

    // Always draw real-time Left-Hand charging aura when active
    this.drawChargingAura(ctx, width, height, clock);

    if (!this.active) return;
    const { kind, element, side, eye, hand, leftHand, ground, particles, elapsed, color } = this.active;
    const age = Math.max(0, (clock - elapsed) / 1000);
    if (age > 1.08) {
      this.clear();
      return;
    }

    const fade = Math.max(0, 1 - age);
    const intercept = { x: width * (kind === 'reflect' ? .51 : .50), y: height * (kind === 'reflect' ? .57 : .61) };
    const flightTime = .23;
    const progress = Math.min(1, age / flightTime);
    if (this.flight) {
      const { image, elapsed: launched, hand: origin, kind: spell } = this.flight;
      const duration = Math.max(0, (clock - launched) / 1000);
      const travel = Math.min(1, duration / flightTime);
      const destination = { x: width * (spell === 'reflect' ? .51 : .50), y: height * (spell === 'reflect' ? .57 : .61) };
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const position = mix(origin, destination, reduced ? 1 : 1 - (1 - travel) ** 2);
      const size = Math.min(width * .29, spell === 'veil' ? 245 : 150);
      image.style.left = `${position.x}px`;
      image.style.top = `${position.y}px`;
      image.style.width = `${size * (.48 + travel * .52)}px`;
      image.style.opacity = String(Math.max(0, Math.min(1, (1.03 - duration) * 3.4)));
      image.style.rotate = `${spell === 'reflect' ? -19 * travel : 0}deg`;
    }

    let impact = eye;
    const travelMs = spellTravelMs[element] || 0;
    const spellProgress = travelMs ? Math.min(1, age * 1000 / travelMs) : 1;
    ctx.lineCap = 'round';
    if (kind === 'cast-fire' || kind === 'interrupt-fire') {
      const isBreak = kind.startsWith('interrupt');
      const tip = mix(hand, eye, spellProgress);
      const ctrl = { x: (leftHand.x + eye.x) * 0.5, y: (leftHand.y + eye.y) * 0.5 + 22 };
      path(ctx, [leftHand, ctrl, tip], '#ff7c38', (isBreak ? 22 : 13) * fade + 2, fade);
      path(ctx, [hand, tip], '#ffe694', (isBreak ? 6 : 3) * fade + 1, fade);
      if (isBreak && spellProgress === 1) {
        ctx.save();
        ctx.strokeStyle = '#ffbf6b';
        ctx.lineWidth = 4 * fade;
        ctx.globalAlpha = fade;
        ctx.beginPath();
        ctx.arc(eye.x, eye.y, 18 + age * 150, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      impact = eye;
    } else if (kind === 'cast-lightning' || kind === 'interrupt-lightning') {
      const isBreak = kind.startsWith('interrupt');
      const mid1 = { x: mix(leftHand, eye, 0.35).x + (Math.sin(age * 90) * 28), y: mix(leftHand, eye, 0.35).y - 16 };
      const mid2 = { x: mix(hand, eye, 0.72).x - (Math.cos(age * 95) * 24), y: mix(hand, eye, 0.72).y + 12 };
      path(ctx, [leftHand, mid1, mid2, eye], '#6de4ff', (isBreak ? 16 : 9) * fade + 2, fade);
      path(ctx, [hand, mid2, eye], '#f4e8ff', (isBreak ? 4.5 : 2.2), fade);
      if (isBreak) {
        ctx.save();
        ctx.strokeStyle = '#9cf0ff';
        ctx.lineWidth = 4 * fade;
        ctx.globalAlpha = fade;
        ctx.beginPath();
        ctx.arc(eye.x, eye.y, 15 + age * 165, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      impact = eye;
    } else if (element === 'water') {
      impact = mix(hand, eye, spellProgress);
      for (let wave = -1; wave <= 1; wave++) {
        const stream = Array.from({ length: 11 }, (_, index) => {
          const point = mix(hand, impact, index / 10);
          return { x: point.x + wave * 11 + Math.sin(index * .72 - age * 17) * 19, y: point.y };
        });
        path(ctx, stream, wave === 0 ? '#d3f6ff' : color, wave === 0 ? 4 : 11, fade);
      }
    } else if (element === 'stone') {
      impact = mix(hand, eye, spellProgress);
      for (let shard = 1; shard <= 5; shard++) {
        const point = mix(hand, impact, shard / 5);
        const radius = (8 + shard * 2) * fade;
        const shape = Array.from({ length: 6 }, (_, index) => {
          const angle = (index % 5) * Math.PI * .4 + age * shard;
          return { x: point.x + Math.cos(angle) * radius * 1.4, y: point.y + Math.sin(angle) * radius };
        });
        path(ctx, shape, color, 4, fade);
      }
    } else if (element === 'wind') {
      impact = mix(hand, eye, spellProgress);
      for (let blade = -1; blade <= 1; blade++) {
        const arc = Array.from({ length: 10 }, (_, index) => {
          const angle = -.95 + index / 9 * 1.9;
          return { x: impact.x + blade * 15 + Math.cos(angle) * 42, y: impact.y + Math.sin(angle) * 77 };
        });
        path(ctx, arc, color, 4 + fade * 4, fade);
      }
    } else if (kind === 'resist') {
      const radius = 24 + age * 74;
      const ward = Array.from({ length: 7 }, (_, index) => {
        const angle = index * Math.PI / 3 + .5;
        return { x: eye.x + Math.cos(angle) * radius, y: eye.y + Math.sin(angle) * radius };
      });
      path(ctx, ward, color, 5, fade);
    } else if (kind === 'reflect') {
      path(ctx, [eye, mix(eye, intercept, progress)], '#ffab61', 9 * fade + 1, fade * .75);
      impact = mix(eye, intercept, progress);
      if (progress === 1) {
        const rebound = mix(intercept, eye, Math.min(1, (age - flightTime) * 8));
        path(ctx, [intercept, rebound], color, 18 * fade + 1, fade);
        path(ctx, [intercept, rebound], '#fffbe4', 2.3, fade);
        impact = rebound;
      }
    } else if (side) {
      path(ctx, [eye, mix(eye, ground, Math.min(1, age * 9))], color, 11 * fade + 2, fade);
      path(ctx, [eye, ground], '#fff1ca', 2.5, fade);
      impact = ground;
    } else if (kind === 'guard') {
      const shield = { x: width * .29, y: height * .71 };
      path(ctx, [eye, shield], '#f6be82', 5 + 8 * fade, fade * .75);
      ctx.beginPath();
      ctx.ellipse(shield.x, shield.y, 37 + age * 80, 46 + age * 88, -.2, 0, Math.PI * 2);
      ctx.lineWidth = 6 * fade + 1;
      ctx.globalAlpha = fade;
      ctx.strokeStyle = color;
      ctx.stroke();
      impact = shield;
    } else if (kind === 'veil') {
      path(ctx, [eye, mix(eye, intercept, progress)], '#f38c61', 8 * fade + 1, fade);
      if (progress === 1) {
        path(ctx, [mix(intercept, { x: intercept.x - 95, y: intercept.y }, age), intercept,
          mix(intercept, { x: intercept.x + 95, y: intercept.y }, age)], color, 14 * fade + 1, fade);
      }
      impact = mix(eye, intercept, progress);
    } else if (kind === 'crack') {
      path(ctx, [hand, eye], color, 16 * fade + 1, fade);
    } else if (kind === 'strike') {
      const tip = mix(hand, eye, Math.min(1, age * 10));
      path(ctx, [hand, tip], color, 12 * fade + 1, fade);
      path(ctx, [hand, tip], '#eafff4', 3, fade);
    } else if (kind.startsWith('grab-') || kind.startsWith('evade-')) {
      const grabbed = kind.startsWith('grab-');
      const direction = kind.endsWith('left') ? -1 : 1;
      const target = { x: width * (.50 + direction * .28 * (grabbed ? 1 : -1)), y: height * .91 };
      for (let index = -1; index <= 1; index++) {
        const start = { x: eye.x + index * 32, y: eye.y + 55 };
        const tip = { x: target.x + index * 31, y: target.y - Math.abs(index) * 38 };
        const extent = Math.min(1, age * 6);
        path(ctx, [start, mix(start, tip, extent)], color, (grabbed ? 11 : 5) * fade + 1, fade * .8);
      }
      impact = target;
    } else if (kind === 'miss') {
      path(ctx, [eye, ground], color, 16 * fade + 1, fade);
      path(ctx, [eye, ground], '#ffe3b4', 4, fade);
      impact = ground;
    }

    if (spellProgress < 1) return;
    ctx.fillStyle = color;
    ctx.shadowBlur = 0;
    ctx.globalAlpha = fade;
    for (const particle of particles) {
      const x = impact.x + particle.x * age * 3;
      const y = impact.y + particle.y * age * 3 + 64 * age ** 2;
      const size = side ? particle.size * 2.4 : particle.size;
      ctx.fillRect(x, y, size, size * (side ? 1.6 : 1));
    }
    ctx.globalAlpha = 1;
  }
}
