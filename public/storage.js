export const AUTO_SLOT = 'auto';
export const MANUAL_SLOTS = ['slot-1', 'slot-2', 'slot-3'];
export const ALL_SLOTS = [AUTO_SLOT, ...MANUAL_SLOTS];

export const SLOT_META = {
  auto: { label: '自動檔', pose: 'open', badge: '左', icon: '/assets/casting-hand.webp', alt: '左手張掌', autoOnly: true },
  'slot-1': { label: '存檔 1', pose: 'point', badge: '左', icon: '/assets/hand-left-point.webp', alt: '左手食指', autoOnly: false },
  'slot-2': { label: '存檔 2', pose: 'victory', badge: '左', icon: '/assets/hand-left-victory.webp', alt: '左手比 V', autoOnly: false },
  'slot-3': { label: '存檔 3', pose: 'three', badge: '左', icon: '/assets/hand-left-three.webp', alt: '左手三指', autoOnly: false },
};

const STORAGE_PREFIX = 'mg.save.v1.';

export async function compactDataUrl(dataUrl, maxEdge = 280, preserveAlpha = false) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return '';
  if (dataUrl.length < 42_000) return dataUrl;
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    if (preserveAlpha || dataUrl.startsWith('data:image/png') || dataUrl.startsWith('data:image/webp')) {
      const webp = canvas.toDataURL('image/webp', 0.82);
      if (webp.startsWith('data:image/webp')) return webp;
      return canvas.toDataURL('image/png');
    }
    return canvas.toDataURL('image/jpeg', 0.78);
  } catch {
    return dataUrl.length < 180_000 ? dataUrl : '';
  }
}

export function readSlot(slotId) {
  if (!ALL_SLOTS.includes(slotId)) return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${slotId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function listSlots(ids = ALL_SLOTS) {
  return ids.map((id) => ({ id, meta: SLOT_META[id], data: readSlot(id) }));
}

export async function writeSlot(slotId, snapshot) {
  if (!ALL_SLOTS.includes(slotId)) return false;
  const payload = {
    version: 1,
    savedAt: Date.now(),
    ...snapshot,
  };
  if (payload.artifactPhoto) {
    payload.artifactPhoto = await compactDataUrl(payload.artifactPhoto, 260, Boolean(payload.artifactIsCutout));
  }
  if (payload.equipmentPhoto) {
    payload.equipmentPhoto = await compactDataUrl(payload.equipmentPhoto, 260, false);
  }
  if (Array.isArray(payload.records)) {
    payload.records = await Promise.all(payload.records.map(async (entry) => ({
      name: entry.name,
      uses: Array.isArray(entry.uses) ? entry.uses.slice(0, 4) : [],
      cutout: Boolean(entry.cutout),
      photo: entry.photo ? await compactDataUrl(entry.photo, 200, Boolean(entry.cutout)) : '',
    })));
  }
  const key = `${STORAGE_PREFIX}${slotId}`;
  try {
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    // Quota fallback: drop heavy secondary photos while preserving progress & item metadata
    try {
      const lean = {
        ...payload,
        equipmentPhoto: '',
        records: (payload.records || []).map((r, i) => ({ ...r, photo: i === 0 ? r.photo : '' })),
      };
      localStorage.setItem(key, JSON.stringify(lean));
      return true;
    } catch {
      try {
        const minimal = {
          ...payload,
          equipmentPhoto: '',
          artifactPhoto: '',
          artifactIsCutout: false,
          records: (payload.records || []).map((r) => ({ ...r, photo: '' })),
        };
        localStorage.setItem(key, JSON.stringify(minimal));
        return true;
      } catch {
        return false;
      }
    }
  }
}

export function deleteSlot(slotId) {
  if (!ALL_SLOTS.includes(slotId)) return;
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${slotId}`);
  } catch {
    // Ignore storage errors
  }
}

export function formatSaveTime(ts) {
  if (!Number.isFinite(ts)) return '';
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
