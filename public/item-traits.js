export const materials = ['metal', 'glass', 'paper-wood', 'plastic', 'fabric', 'unknown'];
export const sizes = ['small', 'medium', 'large', 'unknown'];
export const consumableKinds = ['burst_forge', 'steam_douse', 'ward_veil', 'resonant_lure'];

export function itemTraits(item = {}) {
  const color = typeof item.dominantColor === 'string' && /^#[0-9a-f]{6}$/i.test(item.dominantColor) ? item.dominantColor.toUpperCase() : '';
  return {
    material: materials.includes(item.material) ? item.material : 'unknown',
    sizeClass: sizes.includes(item.sizeClass) ? item.sizeClass : 'unknown',
    dominantColor: color,
    personalItem: item.personalItem === true,
    soundSource: item.soundSource === true,
    opaque: item.opaque === true,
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
    hint: resonant ? `${material === 'metal' ? '金屬的顫音' : '實物的聲響'}蓋過了鐘裡的假嗓音。誦名人的殘影提早散去。`
      : personal ? '「這是你的？」歸物者盯著物品一愣。閃過抓擊後，牠會多露出半拍破綻。'
      : mirrorReflector ? '「別照我。」鏡眼怕自己的光。反光物能讓你多一點時間把光折回去。'
      : '',
  };
}

const itemTactics = {
  bells: {
    phases: ['echo', 'windup', 'counter'],
    spells: ['fire'],
    fx: 'lure',
    title: '假鐘失聲',
    detail: '實物的共鳴蓋過了假鐘。誦名人轉向側柱，本體失去殘影的掩護。',
    reply: '「鐘裡那個聲音是誰的……為什麼我聽不見自己的名字？」',
    matches: ({ material, soundSource }, effect) => material === 'metal' || soundSource || effect === 'lure',
  },
  flood: {
    phases: ['tide-cue', 'windup', 'counter'],
    spells: ['lightning', 'fire', 'water'],
    fx: 'lure',
    title: '倒影改道',
    detail: '水霧打散倒影。司書追著錯側出手，本體浸在水裡。',
    reply: '「那邊才是我的倒影……等等，這具也是？」',
    matches: (traits, effect, kind) => kind === 'steam_douse',
  },
  mirror: {
    phases: ['windup', 'counter'],
    spells: ['stone', 'lightning', 'water'],
    fx: 'reflect',
    title: '鏡殼露縫',
    detail: '實物截住鏡光。守衛回身護住鏡面，背後的接縫暴露了。',
    reply: '「它從來不讓我照自己的背面……你在那裡看見了誰？」',
    matches: ({ opaque }, effect) => effect === 'reflect' || effect === 'veil' && opaque,
  },
  archive: {
    phases: ['sidestep-cue', 'sidestep'],
    spells: ['wind'],
    fx: 'veil',
    title: '抓擊改為驗物',
    detail: '歸物者認出貼身物的溫度，收回抓擊，攤開手掌驗物。',
    reply: '「等一下。清冊說這件東西已經被領走了……你手上怎麼還有原件？」',
    matches: ({ personalItem }) => personalItem,
  },
};

export function itemTactic(chapter, effect, item, spec) {
  const tactic = itemTactics[chapter.id];
  if (tactic?.matches(itemTraits(item), effect, spec.kind)) return tactic;
  return null;
}

/**
 * Derive tactical consumable parameters from AI-analyzed object traits & consumableKind.
 * Real-world scanned objects become 2-charge tactical alchemy consumables!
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

  const baseName = item.objectName || '實物遺器';

  switch (kind) {
    case 'steam_douse':
      return {
        kind,
        maxUses: 2,
        heal: aiHeal ?? 24,
        shieldMs: 0,
        chargeBoostMs: 3200,
        interrupts: true,
        stunMs: 1750,
        fxKind: 'veil',
        badge: '回血・浸濕・打斷',
        actionLabel: item.consumableSummary || `引爆「${baseName}」湧出護身霧氣`,
      };
    case 'ward_veil':
      return {
        kind,
        maxUses: 2,
        heal: aiHeal ?? 10,
        shieldMs: 3800,
        chargeBoostMs: 3800,
        interrupts: false,
        stunMs: 0,
        fxKind: 'veil',
        badge: '3.8s 護盾・蓄力加速',
        actionLabel: item.consumableSummary || `展開「${baseName}」遮幕護體並加速蓄力`,
      };
    case 'resonant_lure':
      return {
        kind,
        maxUses: 2,
        heal: aiHeal ?? 0,
        shieldMs: 0,
        chargeBoostMs: 2500,
        interrupts: true,
        stunMs: 2400,
        fxKind: chapter?.id === 'archive' ? 'lure-left' : 'lure-right',
        badge: '強制打斷・2.4s 硬直',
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
        stunMs: 1850,
        fxKind: 'reflect',
        badge: '偏轉攻擊・打斷',
        actionLabel: item.consumableSummary || `用「${baseName}」偏轉守衛的攻擊`,
      };
  }
}
