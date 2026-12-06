// Unified Gesture Sticker System
// Replaces all hand-gesture emojis with magical-girl library hand stickers,
// keeping left/right anatomical orientation and pointing directions accurate.

export const GESTURE_ASSETS = {
  left: {
    open: { src: '/assets/casting-hand.webp', flip: false, alt: '左手張掌' },
    fist: { src: '/assets/hand-left-fist.webp', flip: false, alt: '左手握拳' },
    pinch: { src: '/assets/hand-left-pinch.webp', flip: false, alt: '左手 OK' },
    point: { src: '/assets/hand-left-point.webp', flip: false, alt: '左手食指' },
    victory: { src: '/assets/hand-left-victory.webp', flip: false, alt: '左手比 V' },
    thumb: { src: '/assets/hand-left-thumb.webp', flip: false, alt: '左手比讚' },
    three: { src: '/assets/hand-left-three.webp', flip: false, alt: '左手三指' },
    pointLeft: { src: '/assets/hand-right-point.webp', flip: false, alt: '向左指' },
    pointRight: { src: '/assets/hand-right-point.webp', flip: true, alt: '向右指' },
  },
  right: {
    open: { src: '/assets/hand-right-open.webp', flip: false, alt: '右手張掌' },
    fist: { src: '/assets/hand-right-fist.webp', flip: false, alt: '右手握拳' },
    pinch: { src: '/assets/hand-right-pinch.webp', flip: false, alt: '右手 OK' },
    point: { src: '/assets/hand-left-point.webp', flip: true, alt: '右手食指向上' },
    victory: { src: '/assets/hand-left-victory.webp', flip: true, alt: '右手比 V' },
    thumb: { src: '/assets/hand-left-thumb.webp', flip: true, alt: '右手比讚' },
    three: { src: '/assets/hand-left-three.webp', flip: true, alt: '右手三指' },
    pointLeft: { src: '/assets/hand-right-point.webp', flip: false, alt: '右手向左指' },
    pointRight: { src: '/assets/hand-right-point.webp', flip: true, alt: '右手向右指' },
  },
};

export function getGestureAsset(pose, hand = 'right', direction = '') {
  const key = pose === 'corridor' ? 'open' : pose;
  const side = hand === 'left' ? 'left' : 'right';
  if (key === 'point') {
    if (direction === 'left') return GESTURE_ASSETS[side].pointLeft;
    if (direction === 'right') return GESTURE_ASSETS[side].pointRight;
    return GESTURE_ASSETS[side].point;
  }
  return GESTURE_ASSETS[side][key] || GESTURE_ASSETS[side].open;
}

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function gestureStickerHtml(pose, hand = 'right', { direction = '', extraClass = '' } = {}) {
  const asset = getGestureAsset(pose, hand, direction);
  const flipAttr = asset.flip ? ' data-flip="true"' : '';
  const cls = extraClass ? `gesture-sticker ${extraClass}` : 'gesture-sticker';
  return `<img class="${cls}" src="${asset.src}" alt="${asset.alt}"${flipAttr} decoding="async">`;
}

export function dualGestureStickerHtml(pose, { extraClass = '' } = {}) {
  const cls = extraClass ? `gesture-sticker-pair ${extraClass}` : 'gesture-sticker-pair';
  return `<span class="${cls}">${gestureStickerHtml(pose, 'left')}${gestureStickerHtml(pose, 'right')}</span>`;
}

// Match gesture emojis (including paired 👌👌, 🖐️🖐️ and 🙌)
const GESTURE_TOKEN_RE = /(👌👌|🖐️?🖐️?|🙌|🖐️?|✌️?|✊|👌|☝️?|👍|🤟|👉|👈)/gu;

function inferHandForEmoji(token, before, after, defaultHand) {
  // Check explicit side cue within the current clause (after last major sentence/clause break)
  const clause = before.slice(Math.max(
    before.lastIndexOf('。'),
    before.lastIndexOf('！'),
    before.lastIndexOf('？'),
    before.lastIndexOf('；'),
    before.lastIndexOf('｜'),
    before.lastIndexOf('·'),
    before.lastIndexOf('，'),
    before.lastIndexOf('＋'),
    before.lastIndexOf('+'),
    before.lastIndexOf('→'),
  ) + 1);

  const lastLeft = Math.max(clause.lastIndexOf('左手'), clause.lastIndexOf('左'));
  const lastRight = Math.max(clause.lastIndexOf('右手'), clause.lastIndexOf('右'));
  const hasExplicitSide = lastLeft !== -1 || lastRight !== -1;

  // Guard against false match like "左側" or "右側" or "左右"
  const isLeftRightWord = (idx) => {
    if (idx < 0) return false;
    const ch2 = clause.slice(idx, idx + 2);
    return ch2 === '左右' || ch2 === '左側' || ch2 === '右側' || ch2 === '左邊' || ch2 === '右邊';
  };
  const validLeft = lastLeft !== -1 && !isLeftRightWord(lastLeft);
  const validRight = lastRight !== -1 && !isLeftRightWord(lastRight);

  if (validLeft && (!validRight || lastLeft > lastRight)) return 'left';
  if (validRight && (!validLeft || lastRight > lastLeft)) return 'right';

  // If immediately preceded by 👉 or 👈 in the same slash group (e.g. "👉/👈/☝️"), keep right hand
  if ((token === '☝️' || token === '☝') && /[👉👈][\s/／、或]*$/.test(before)) {
    return 'right';
  }

  // Contextual defaults when no explicit side label is in the clause
  if (token === '👌') return defaultHand === 'left' && !hasExplicitSide ? 'left' : 'right';
  if (token === '✊') {
    if (/^\s*(?:防禦|格擋|完美格擋|護盾|盾)/.test(after)) return 'left';
    return defaultHand || 'right';
  }
  if (token === '🖐️' || token === '🖐') {
    if (/^\s*(?:左右揮掌|向兩側)/.test(after)) return 'both';
    if (/(?:長蓄|蓄|雙手)\s*$/.test(before)) {
      return /雙手\s*$/.test(before) ? 'both' : 'left';
    }
    if (/^\s*(?:星火|長蓄|蓄)/.test(after)) return 'left';
    return defaultHand || 'right';
  }
  if (token === '✌️' || token === '✌') {
    if (/^\s*(?:改用|換物)/.test(after)) return 'right';
    return defaultHand || 'left';
  }
  if (token === '☝️' || token === '☝') {
    if (/^\s*(?:中|中央)/.test(after)) return 'right';
    return defaultHand || 'left';
  }
  if (token === '👍' || token === '🤟') {
    return defaultHand || 'left';
  }
  return defaultHand || 'right';
}

function tokenToHtml(token, before, after, defaultHand) {
  if (token === '👌👌') return dualGestureStickerHtml('pinch');
  if (token === '🖐️🖐️' || token === '🖐🖐' || token === '🙌') return dualGestureStickerHtml('open');
  if (token === '👈') return gestureStickerHtml('point', 'right', { direction: 'left' });
  if (token === '👉') return gestureStickerHtml('point', 'right', { direction: 'right' });

  const hand = inferHandForEmoji(token, before, after, defaultHand);
  if (token === '🖐️' || token === '🖐') {
    return hand === 'both' ? dualGestureStickerHtml('open') : gestureStickerHtml('open', hand);
  }
  if (token === '✌️' || token === '✌') return gestureStickerHtml('victory', hand);
  if (token === '✊') return gestureStickerHtml('fist', hand);
  if (token === '👌') return gestureStickerHtml('pinch', hand);
  if (token === '☝️' || token === '☝') return gestureStickerHtml('point', hand);
  if (token === '👍') return gestureStickerHtml('thumb', hand);
  if (token === '🤟') return gestureStickerHtml('three', hand);
  return escapeHtml(token);
}

/**
 * Convert a plain text string containing hand gesture emojis into safe HTML
 * with library gesture sticker <img> elements in proper left/right orientation.
 */
export function renderGestureMarkup(text, { defaultHand = '' } = {}) {
  const str = String(text ?? '');
  if (!str) return '';
  let out = '';
  let lastIndex = 0;
  GESTURE_TOKEN_RE.lastIndex = 0;
  let match;
  while ((match = GESTURE_TOKEN_RE.exec(str)) !== null) {
    const idx = match.index;
    const token = match[0];
    out += escapeHtml(str.slice(lastIndex, idx));
    const before = str.slice(0, idx);
    const after = str.slice(idx + token.length);
    out += tokenToHtml(token, before, after, defaultHand);
    lastIndex = idx + token.length;
  }
  out += escapeHtml(str.slice(lastIndex));
  return out;
}

/**
 * Convert an HTML string (trusted internal markup) by replacing hand gesture emojis
 * inside text segments (outside HTML tags) with gesture stickers.
 */
export function replaceEmojisInHtml(html, { defaultHand = '' } = {}) {
  const str = String(html ?? '');
  // Split into HTML tags vs text chunks
  const parts = str.split(/(<[^>]+>)/g);
  let plainSoFar = '';
  return parts.map((part, i) => {
    if (part.startsWith('<')) return part;
    // Build full plain text after this chunk for context
    const plainAfter = parts.slice(i + 1).filter((p) => !p.startsWith('<')).join('');
    let out = '';
    let lastIndex = 0;
    GESTURE_TOKEN_RE.lastIndex = 0;
    let match;
    while ((match = GESTURE_TOKEN_RE.exec(part)) !== null) {
      const idx = match.index;
      const token = match[0];
      out += part.slice(lastIndex, idx);
      const before = plainSoFar + part.slice(0, idx);
      const after = part.slice(idx + token.length) + plainAfter;
      out += tokenToHtml(token, before, after, defaultHand);
      lastIndex = idx + token.length;
    }
    out += part.slice(lastIndex);
    plainSoFar += part;
    return out;
  }).join('');
}

/**
 * Tokenize a text string into atomic display tokens for typewriter effects
 * so gesture emojis render as intact sticker <img> elements rather than split UTF-16 code units.
 */
export function tokenizeForTypewriter(text, { defaultHand = '' } = {}) {
  const str = String(text ?? '');
  const tokens = [];
  let lastIndex = 0;
  GESTURE_TOKEN_RE.lastIndex = 0;
  let match;
  while ((match = GESTURE_TOKEN_RE.exec(str)) !== null) {
    const idx = match.index;
    const emoji = match[0];
    for (const ch of str.slice(lastIndex, idx)) {
      tokens.push(escapeHtml(ch));
    }
    const before = str.slice(0, idx);
    const after = str.slice(idx + emoji.length);
    tokens.push(tokenToHtml(emoji, before, after, defaultHand));
    lastIndex = idx + emoji.length;
  }
  for (const ch of str.slice(lastIndex)) {
    tokens.push(escapeHtml(ch));
  }
  return tokens;
}

/**
 * Set an element's contents with gesture emojis converted to library stickers.
 * Uses a cache key on dataset to avoid unnecessary DOM thrashing on 60fps HUD updates.
 */
export function setGestureText(el, text, options = {}) {
  if (!el) return;
  const raw = String(text ?? '');
  const sig = `${options.defaultHand || ''}|${raw}`;
  if (el.dataset.gestureSig === sig) return;
  el.dataset.gestureSig = sig;
  el.innerHTML = renderGestureMarkup(raw, options);
}
