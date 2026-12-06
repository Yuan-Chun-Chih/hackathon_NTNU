export const materials = ['metal', 'glass', 'paper-wood', 'plastic', 'fabric', 'unknown'];
export const sizes = ['small', 'medium', 'large', 'unknown'];
export const consumableKinds = ['burst_forge', 'steam_douse', 'ward_veil', 'resonant_lure'];

function clampScore(value, fallback = 50) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, Math.round(value)))
    : fallback;
}

function colorProfile(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) {
    return { hue: 0, sat: 0, light: 0.5, warm: false, cool: false, bright: false };
  }
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const light = (max + min) / 2;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * light - 1));
  let hue = 0;
  if (d !== 0) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue = Math.round(hue * 60);
    if (hue < 0) hue += 360;
  }
  const warm = sat >= 0.18 && (hue <= 65 || hue >= 315);
  const cool = sat >= 0.16 && hue >= 150 && hue <= 265;
  const bright = light >= 0.62;
  return { hue, sat, light, warm, cool, bright };
}

export function itemTraits(item = {}) {
  const color = typeof item.dominantColor === 'string' && /^#[0-9a-f]{6}$/i.test(item.dominantColor) ? item.dominantColor.toUpperCase() : '';
  const material = materials.includes(item.material) ? item.material : 'unknown';
  const sizeClass = sizes.includes(item.sizeClass) ? item.sizeClass : 'unknown';
  const col = colorProfile(color);

  const defaultLum = material === 'metal' || material === 'glass' ? 78
    : item.effect === 'reflect' ? 82
    : material === 'plastic' ? 58
    : 28;
  const defaultSharp = sizeClass === 'small' ? 72
    : material === 'metal' ? 68
    : material === 'fabric' ? 18
    : 46;
  const defaultHeft = sizeClass === 'large' ? 82
    : material === 'metal' ? 74
    : sizeClass === 'small' ? 32
    : 52;

  return {
    material,
    sizeClass,
    dominantColor: color,
    personalItem: item.personalItem === true,
    soundSource: item.soundSource === true,
    opaque: item.opaque === true,
    luminosity: clampScore(item.luminosity, col.bright ? Math.min(100, defaultLum + 12) : defaultLum),
    sharpness: clampScore(item.sharpness, defaultSharp),
    heft: clampScore(item.heft, defaultHeft),
    colorProfile: col,
  };
}

/**
 * Predefined player-exclusive weapon archetypes.
 * Each archetype pairs an element affinity, stat profile, and signature activation feel.
 */
export const WEAPON_ARCHETYPES = [
  {
    id: 'prism_wand',
    name: '折鏡光束杖',
    icon: '🪞',
    affinity: 'lightning',
    affinityEmoji: '✌️',
    affinityLabel: '瞬雷裂印',
    style: 'prism_focus',
    styleName: '折光連鎖',
    triggerTag: '✌️ 瞬雷方向 QTE 延長 ＋ 暴擊折光追加傷',
    styleDesc: '瞬雷方向 QTE 時間延長至 4.2 秒（右食指持續 1 秒鎖定）；命中弱點側額外折射 +25% 傷害。',
    chargeMul: 1.18,
    damageMul: 1.12,
    affinityBonus: 0.24,
    interruptOffset: -0.06,
    guardMitigation: 0.74,
    stats: { power: 78, speed: 84, breakPower: 76, guard: 66 },
  },
  {
    id: 'heavy_mallet',
    name: '重擊鎮壓槌',
    icon: '🔨',
    affinity: 'fire',
    affinityEmoji: '🖐️',
    affinityLabel: '星火印',
    style: 'overcharge_echo',
    styleName: '過載二段震',
    triggerTag: '蓄力 ≥90% 引爆二段重擊 ＋ 延長硬直',
    styleDesc: '高蓄力施放自動追加 +35% 二段震盪傷害並延長敵方硬直 0.6s。',
    chargeMul: 0.96,
    damageMul: 1.28,
    affinityBonus: 0.28,
    interruptOffset: -0.08,
    guardMitigation: 0.76,
    stats: { power: 96, speed: 58, breakPower: 94, guard: 78 },
  },
  {
    id: 'gale_blade',
    name: '疾風連發刃',
    icon: '🗡️',
    affinity: 'wind',
    affinityEmoji: '🤟',
    affinityLabel: '割隙風印',
    style: 'swipe_burst',
    styleName: '揮掌瞬斬',
    triggerTag: '免握拳右手揮動瞬發 ＋ 連段增傷',
    styleDesc: '全法術支援免握拳直接以右手揮動施放，連續命中疊加「疾風連段」最高 +35% 傷害。',
    chargeMul: 1.32,
    damageMul: 0.98,
    affinityBonus: 0.25,
    interruptOffset: -0.04,
    guardMitigation: 0.70,
    stats: { power: 74, speed: 96, breakPower: 72, guard: 60 },
  },
  {
    id: 'aegis_ward',
    name: '護幕反擊盾',
    icon: '🛡️',
    affinity: 'stone',
    affinityEmoji: '👍',
    affinityLabel: '鎮壁石印',
    style: 'guard_counter',
    styleName: '盾反充能',
    triggerTag: '左✊ 格擋減傷 84% ＋ 立即充能 +45%',
    styleDesc: '握拳防禦減傷高達 84%，成功格擋立即為下一招注入 +45% 蓄力與反擊增傷。',
    chargeMul: 1.06,
    damageMul: 1.08,
    affinityBonus: 0.26,
    interruptOffset: -0.05,
    guardMitigation: 0.84,
    stats: { power: 76, speed: 68, breakPower: 74, guard: 96 },
  },
  {
    id: 'echo_chime',
    name: '共鳴波動鈴',
    icon: '🔔',
    affinity: 'wind',
    affinityEmoji: '🤟',
    affinityLabel: '割隙風印',
    style: 'resonance_break',
    styleName: '音律破勢',
    triggerTag: '破招門檻 -10% ＋ 右👌 共鳴追加音爆傷',
    styleDesc: '所有法術更容易破招，且每次右👌 實物共鳴追加 36 點音爆傷害並延長破綻。',
    chargeMul: 1.15,
    damageMul: 1.10,
    affinityBonus: 0.22,
    interruptOffset: -0.10,
    guardMitigation: 0.72,
    stats: { power: 80, speed: 82, breakPower: 92, guard: 68 },
  },
  {
    id: 'mist_flask',
    name: '水霧擴散瓶',
    icon: '🧪',
    affinity: 'water',
    affinityEmoji: '☝️',
    affinityLabel: '逆潮水印',
    style: 'mist_synergy',
    styleName: '漫霧潮汐',
    triggerTag: '施法延長浸濕緩速 ＋ 命中浸濕回血',
    styleDesc: '攻擊浸濕目標時回復自身 6 HP 並延長敵方緩速 2 秒，水雷連攜再增傷。',
    chargeMul: 1.14,
    damageMul: 1.06,
    affinityBonus: 0.26,
    interruptOffset: -0.05,
    guardMitigation: 0.74,
    stats: { power: 76, speed: 80, breakPower: 75, guard: 82 },
  },
];

/**
 * Match scanned real-world item attributes & numeric scores to the best-fitting weapon archetype.
 */
export function matchWeaponArchetype(item = {}) {
  const t = itemTraits(item);
  const col = t.colorProfile;
  const scores = {
    prism_wand: 0,
    heavy_mallet: 0,
    gale_blade: 0,
    aegis_ward: 0,
    echo_chime: 0,
    mist_flask: 0,
  };
  const reasons = {
    prism_wand: [],
    heavy_mallet: [],
    gale_blade: [],
    aegis_ward: [],
    echo_chime: [],
    mist_flask: [],
  };
  const add = (id, pts, reason) => {
    scores[id] += pts;
    if (reason && reasons[id].length < 3) reasons[id].push(reason);
  };

  // Luminosity / Reflectivity
  if (item.effect === 'reflect') add('prism_wand', 34, '亮面反光');
  if (t.luminosity >= 68) add('prism_wand', Math.round((t.luminosity - 45) * 0.65), `高光澤 ${t.luminosity}`);
  if (t.material === 'glass') {
    add('prism_wand', 22, '玻璃透光');
    add('mist_flask', 24, '玻璃容器');
  }

  // Heft / Heavy impact
  if (t.heft >= 64) add('heavy_mallet', Math.round((t.heft - 40) * 0.8), `份量厚實 ${t.heft}`);
  if (t.sizeClass === 'large') {
    add('heavy_mallet', 22, '大型輪廓');
    add('aegis_ward', 26, '寬大遮蔽');
  }
  if (t.material === 'metal') {
    add('heavy_mallet', 18, '金屬剛性');
    add('prism_wand', 14);
    add('gale_blade', 16);
  }
  if (item.consumableKind === 'burst_forge') add('heavy_mallet', 18, '衝擊偏轉');
  if (col.warm) add('heavy_mallet', 14, '暖色焰感');

  // Sharpness / Agility
  if (t.sharpness >= 64) add('gale_blade', Math.round((t.sharpness - 40) * 0.85), `外型俐落 ${t.sharpness}`);
  if (t.sizeClass === 'small') {
    add('gale_blade', 24, '輕巧靈活');
    add('echo_chime', 14);
  }
  if (t.heft <= 42) add('gale_blade', 18, '低重量快手');

  // Opaque / Shielding
  if (item.effect === 'veil' || item.consumableKind === 'ward_veil') add('aegis_ward', 38, '遮幕防護');
  if (t.opaque) add('aegis_ward', 24, '寬面不透光');
  if (t.material === 'paper-wood' || t.material === 'fabric') add('aegis_ward', 28, '柔韌／厚面材質');

  // Sound / Personal resonance
  if (t.soundSource) add('echo_chime', 42, '硬質發聲');
  if (item.effect === 'lure' || item.consumableKind === 'resonant_lure') add('echo_chime', 32, '回聲誘導');
  if (t.personalItem) add('echo_chime', 18, '隨身貼身物');

  // Water / Mist / Plastic-Glass container
  if (item.consumableKind === 'steam_douse') add('mist_flask', 46, '水霧特性');
  if (t.material === 'plastic') add('mist_flask', 24, '輕質瓶身');
  if (col.cool) {
    add('mist_flask', 18, '冷色水感');
    add('prism_wand', 10);
  }

  let best = WEAPON_ARCHETYPES[0];
  let bestScore = -1;
  for (const arch of WEAPON_ARCHETYPES) {
    if (scores[arch.id] > bestScore) {
      bestScore = scores[arch.id];
      best = arch;
    }
  }

  // Slight organic stat personalization from item scores (+/- 4)
  const power = Math.min(99, Math.max(55, best.stats.power + Math.round((t.heft - 50) * 0.12)));
  const speed = Math.min(99, Math.max(55, best.stats.speed + Math.round((t.sharpness - 50) * 0.12)));
  const breakPower = Math.min(99, Math.max(55, best.stats.breakPower + Math.round((t.luminosity - 50) * 0.1)));
  const guard = Math.min(99, Math.max(55, best.stats.guard + (t.opaque ? 6 : 0)));

  return {
    ...best,
    stats: { power, speed, breakPower, guard },
    matchScore: Math.max(72, Math.min(99, 68 + Math.round(bestScore * 0.35))),
    matchReasons: reasons[best.id].length ? reasons[best.id] : ['日常實物共鳴'],
    traits: {
      luminosity: t.luminosity,
      sharpness: t.sharpness,
      heft: t.heft,
      material: t.material,
      sizeClass: t.sizeClass,
    },
  };
}

export function battleBonuses(chapter, effect, item, familiar = false) {
  const { material, sizeClass, personalItem, soundSource, opaque } = itemTraits(item);
  const resonant = chapter.id === 'bells' && (material === 'metal' || soundSource);
  const personal = chapter.id === 'archive' && personalItem;
  const broadVeil = effect === 'veil' && sizeClass === 'large' && opaque;
  const smallReflector = effect === 'reflect' && sizeClass === 'small';
  const mirrorReflector = chapter.id === 'mirror' && effect === 'reflect';
  return {
    echoTime: resonant ? 565 : 920,
    openingExtra: (smallReflector ? 180 : 0) + (familiar ? 240 : 0) + (mirrorReflector ? 180 : 0),
    exposedExtra: broadVeil ? 350 : 0,
    aimTime: smallReflector ? 125 : 160,
    resonant,
    personal,
    mirrorReflector,
    hint: resonant ? `${material === 'metal' ? '金屬的顫音' : '實物的聲響'}蓋過了代答到的聲音。七點五十九分魔女的殘影會更早散去。`
      : personal ? '使魔看見貼身物會多核對一眼。閃過抓擊後，反擊窗口會更長。'
      : mirrorReflector ? '反光物能多撐片刻。抓緊時間把補光折向鏡面。'
      : '',
  };
}

const itemTactics = {
  bells: {
    phases: ['echo', 'windup', 'counter'],
    spells: ['fire'],
    fx: 'lure',
    title: '全班只有本人回頭',
    detail: '實物蓋過假鐘。魔女轉頭找鬧鐘，趁殘影散開補一發星火印。',
    reply: '「哪一個我把鬧鐘設成上課鈴？那是犯法的吧？」',
    matches: ({ material, soundSource }, effect) => material === 'metal' || soundSource || effect === 'lure',
  },
  flood: {
    phases: ['tide-cue', 'windup', 'counter'],
    spells: ['lightning', 'fire', 'water'],
    fx: 'lure',
    title: '組員已離線',
    detail: '水霧抹掉倒影，魔女打向空位。趁本體浸濕鎖定瞬雷裂印！',
    reply: '「你把他們都弄離線了？太好了，報告又只剩我做。」',
    matches: (traits, effect, kind) => kind === 'steam_douse',
  },
  mirror: {
    phases: ['windup', 'counter'],
    spells: ['stone', 'lightning', 'water'],
    fx: 'reflect',
    title: '補光中斷',
    detail: '實物截住補光，鏡牆露出接縫。用鎮壁石印敲開它！',
    reply: '「請先把補光裝回去。等等……牆後面的是我嗎？」',
    matches: ({ opaque }, effect) => effect === 'reflect' || effect === 'veil' && opaque,
  },
  archive: {
    phases: ['sidestep-cue', 'sidestep'],
    spells: ['wind'],
    fx: 'veil',
    title: '抓擊改為驗件',
    detail: '使魔收手查驗貼身物。用割隙風印切開牠掌心的受理印記！',
    reply: '「正本一件，影本零件。請稍等，我先影印一下你。」',
    matches: ({ personalItem }) => personalItem,
  },
};

export function itemTactic(chapter, effect, item, spec) {
  const tactic = itemTactics[chapter.id];
  if (tactic?.matches(itemTraits(item), effect, spec.kind)) return tactic;
  return null;
}

/**
 * Set the combat effects of a scanned item from its recognized traits and use.
 */
export function consumableSpec(item = {}, chapter = {}) {
  const traits = itemTraits(item);
  let kind = consumableKinds.includes(item.consumableKind) ? item.consumableKind : null;

  if (!kind) {
    if (item.effect === 'veil' || traits.material === 'paper-wood' || traits.material === 'fabric') {
      kind = 'ward_veil';
    } else if (item.effect === 'lure' || traits.soundSource) {
      kind = 'resonant_lure';
    } else if (traits.material === 'plastic' || traits.material === 'glass') {
      kind = 'steam_douse';
    } else {
      kind = 'burst_forge';
    }
  }

  const aiHeal = typeof item.consumableHeal === 'number' && Number.isFinite(item.consumableHeal)
    ? Math.max(0, Math.min(40, Math.round(item.consumableHeal)))
    : null;

  const baseName = item.objectName || '臨時魔杖';

  switch (kind) {
    case 'steam_douse':
      return {
        kind,
        maxUses: 2,
        heal: aiHeal ?? 24,
        shieldMs: 0,
        chargeBoostMs: 3200,
        interrupts: true,
        stunMs: 1850,
        fxKind: 'veil',
        badge: '回血・浸濕・打斷',
        actionLabel: item.consumableSummary || `引爆「${baseName}」湧出護身霧氣`,
      };
    case 'ward_veil':
      return {
        kind,
        maxUses: 2,
        heal: aiHeal ?? 12,
        shieldMs: 4200,
        chargeBoostMs: 4000,
        interrupts: false,
        stunMs: 0,
        fxKind: 'veil',
        badge: '4.2s 護盾・蓄力加速',
        actionLabel: item.consumableSummary || `展開「${baseName}」遮幕護體並加速蓄力`,
      };
    case 'resonant_lure':
      return {
        kind,
        maxUses: 2,
        heal: aiHeal ?? 0,
        shieldMs: 0,
        chargeBoostMs: 2800,
        interrupts: true,
        stunMs: 2500,
        fxKind: chapter?.id === 'archive' ? 'lure-left' : 'lure-right',
        badge: '強制打斷・2.5s 硬直',
        actionLabel: item.consumableSummary || `敲響「${baseName}」的回音打亂敵方姿勢`,
      };
    case 'burst_forge':
    default:
      return {
        kind: 'burst_forge',
        maxUses: 2,
        heal: aiHeal ?? 0,
        shieldMs: 0,
        chargeBoostMs: 0,
        interrupts: true,
        stunMs: 2000,
        fxKind: 'reflect',
        badge: '偏轉攻擊・打斷',
        actionLabel: item.consumableSummary || `用「${baseName}」偏轉敵人的攻擊`,
      };
  }
}
