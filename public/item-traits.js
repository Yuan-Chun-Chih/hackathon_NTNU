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
    detail: '實物蓋過假鐘。魔女轉頭找鬧鐘，趁殘影散開補一發火印。',
    reply: '「哪一個我把鬧鐘設成上課鈴？那是犯法的吧？」',
    matches: ({ material, soundSource }, effect) => material === 'metal' || soundSource || effect === 'lure',
  },
  flood: {
    phases: ['tide-cue', 'windup', 'counter'],
    spells: ['lightning', 'fire', 'water'],
    fx: 'lure',
    title: '組員已離線',
    detail: '水霧抹掉倒影，魔女打向空位。趁本體浸濕接雷印，或用這輪能命中的法術。',
    reply: '「你把他們都弄離線了？太好了，報告又只剩我做。」',
    matches: (traits, effect, kind) => kind === 'steam_douse',
  },
  mirror: {
    phases: ['windup', 'counter'],
    spells: ['stone', 'lightning', 'water'],
    fx: 'reflect',
    title: '補光中斷',
    detail: '實物截住補光，鏡牆露出接縫。用石印敲開它。',
    reply: '「請先把補光裝回去。等等……牆後面的是我嗎？」',
    matches: ({ opaque }, effect) => effect === 'reflect' || effect === 'veil' && opaque,
  },
  archive: {
    phases: ['sidestep-cue', 'sidestep'],
    spells: ['wind'],
    fx: 'veil',
    title: '抓擊改為驗件',
    detail: '使魔收手查驗貼身物。用風印切開牠掌心的受理印記。',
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
        actionLabel: item.consumableSummary || `用「${baseName}」偏轉敵人的攻擊`,
      };
  }
}
