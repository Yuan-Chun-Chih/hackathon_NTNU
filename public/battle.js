import { battleBonuses, consumableSpec, itemTactic, matchWeaponArchetype } from './item-traits.js';
import { chapters } from './campaign.js';

export const effects = {
  reflect: {
    title: '折光反射',
    windup: 2450,
    opening: 980,
    hint: '左手選技＋右✊握拳蓄力→🖐️張開施放；左✊完美格擋、右👌實物共鳴！',
  },
  lure: {
    title: '側翼誘導',
    windup: 2200,
    opening: 1200,
    hint: '左手選技＋右✊蓄力→🖐️張開施放，搭配右👌共鳴打斷；左✊可完美格擋反擊。',
  },
  veil: {
    title: '遮蔽鎖定',
    windup: 2350,
    opening: 1080,
    hint: '右✊高蓄力→🖐️張開可直接破招，或左👍選石印＋右✊鎮壁霸體硬扛反震！',
  },
};

export const SWIPE_CAST_BASE_CHARGE = 0.55;
export const AIM_QTE_HOLD_MS = 1000;
export const AIM_QTE_DURATION_MS = 3500;
export const AIM_QTE_PRISM_DURATION_MS = 4200;

export const SPELLS = {
  fire: {
    id: 'fire',
    name: '星火印',
    emoji: '🖐️',
    shortTag: '長蓄巨傷',
    chargeSec: 2.55,
    interruptThreshold: 0.68,
    minDamage: 24,
    maxDamage: 128,
    burnDps: 8,
    burnDurationMs: 5000,
  },
  lightning: {
    id: 'lightning',
    name: '瞬雷裂印',
    emoji: '✌️',
    shortTag: '方位落雷',
    chargeSec: 1.05,
    interruptThreshold: 0.56,
    minDamage: 22,
    maxDamage: 74,
    stunBonusMs: 2200,
    requiresAim: true,
  },
  water: {
    id: 'water',
    name: '逆潮水印',
    emoji: '☝️',
    shortTag: '緩速浸濕',
    chargeSec: 1.35,
    interruptThreshold: 0.60,
    minDamage: 22,
    maxDamage: 76,
    slowDurationMs: 5500,
    soakDurationMs: 6500,
  },
  stone: {
    id: 'stone',
    name: '鎮壁石印',
    emoji: '👍',
    shortTag: '霸體護盾',
    chargeSec: 1.55,
    interruptThreshold: 0.64,
    minDamage: 24,
    maxDamage: 82,
    shieldGrantMs: 2600,
    chargeArmor: true,
  },
  wind: {
    id: 'wind',
    name: '割隙風印',
    emoji: '🤟',
    shortTag: '極速揮斬',
    chargeSec: 0.62,
    interruptThreshold: 0.50,
    minDamage: 18,
    maxDamage: 56,
    allowSwipeCast: true,
  },
};

const opposite = (side) => (side === 'left' ? 'right' : 'left');
const LANES = ['left', 'center', 'right'];

export class Battle {
  constructor(effect, chapter, item, familiar = false, unlocked) {
    this.chapter = chapter;
    this.effect = effect || 'reflect';
    this.item = item || {};
    this.bonuses = battleBonuses(chapter, this.effect, this.item, familiar);
    this.weapon = matchWeaponArchetype(this.item);
    const chapterIndex = chapters.findIndex(({ id }) => id === chapter.id);
    const availableChapters = chapter.acts ? chapters.length : Math.max(1, chapterIndex + 1);
    this.unlocked = new Set(unlocked ?? chapters.slice(0, availableChapters).map(({ unlock }) => unlock));
    this.lastSpellHit = null;

    // Health pools (scaled up for tactical multi-phase battles)
    this.playerMaxHp = 100;
    this.playerHp = 100;
    this.actIndex = 0;
    this.bossMaxHp = this.act?.maxHp || chapter.maxHp || (
      chapter.id === 'tutorial' ? 180
      : chapter.id === 'bells' ? 340
      : chapter.id === 'flood' ? 420
      : chapter.id === 'mirror' ? 480
      : 520
    );
    this.bossHp = this.bossMaxHp;

    // Left-hand skill selection & right-hand fist charging state
    this.chargeElement = 'none';
    this.charge = 0; // 0..1
    this.isCharging = false;
    this.selectionGraceMs = 0;
    this.chargeGraceMs = 0;
    this.guarding = true;
    this.guardDurationMs = 999; // High initially so holding from frame 0 isn't free just-guard
    this.shieldMs = 0;
    this.chargeBoostMs = 0;
    this.counterBoostMs = 0;
    this.storedCharge = 0; // Bonus charge injected by Just Guard / Aegis Ward
    this.stoneCounterReady = false;
    this.comboCount = 0;
    this.comboDecayMs = 0;

    // Enemy statuses & tactical states
    this.burnRemainingMs = 0;
    this.burnAccum = 0;
    this.soakMs = 0;
    this.slowMs = 0;
    this.phase2 = false;
    this.phase2JustTriggered = false;
    this.bossLane = 'center'; // 'left' | 'center' | 'right'
    this.attackKind = 'normal'; // 'normal' | 'heavy' | 'grab'

    // Directional QTE sub-state: { charge, totalMs, remainingMs, hoveredLane, holdMs, lockedLane } | null
    this.aimingLightning = null;

    // Consumable real-world alchemy item
    this.consumable = consumableSpec(this.item, chapter);
    this.itemUses = this.consumable.maxUses;

    this.round = 0;
    this.reforged = false;
    this.contrastCracked = false;
    this.originalUsed = false;
    this.lastDamageDealt = 0;
    this.lastDamageTaken = 0;
    this.lastActionTag = '';
    this.lastCastCrit = false;
    this.lastAimedLane = null;
    this.tutorialDrill = null;
    this.tutorialBlockedCount = 0;
    this.tutorialHitCount = 0;
    this.beginAttack();
  }

  get health() {
    return Math.ceil((this.playerHp / this.playerMaxHp) * 3);
  }

  get bossHealth() {
    return this.bossHp;
  }

  get ready() {
    return this.phase === 'counter' || this.phase === 'staggered';
  }

  get act() {
    return this.chapter.acts?.[this.actIndex];
  }

  get mechanic() {
    return this.act?.mechanic || this.chapter.mechanic;
  }

  get immunity() {
    return this.mechanic === 'cycle' ? [...this.unlocked][(this.round - 1) % this.unlocked.size]
      : this.mechanic === 'memory' || this.mechanic === 'reforge' && this.reforged ? this.lastSpellHit : null;
  }

  get weakness() {
    return this.act?.weakness || this.chapter.weakness;
  }

  interruptThresholdFor(spellId) {
    const spec = SPELLS[spellId];
    if (!spec) return 0.7;
    return Math.max(0.38, spec.interruptThreshold + (this.weapon?.interruptOffset || 0));
  }

  get interruptReady() {
    if (this.chargeElement === 'none') return false;
    return this.charge >= this.interruptThresholdFor(this.chargeElement);
  }

  get canSwipeCast() {
    if (!this.unlocked.has(this.chargeElement)) return false;
    return Boolean(SPELLS[this.chargeElement]?.allowSwipeCast || this.weapon?.style === 'swipe_burst');
  }

  get tactic() {
    const proof = this.originalTactic;
    if (proof) return proof;
    if (!this.itemUses) return null;
    return this.tacticFor(this.effect);
  }

  get originalTactic() {
    if (this.chapter.id !== 'surety' || this.originalUsed || this.mechanic !== 'sidestep'
      || !this.unlocked.has('wind') || !['sidestep-cue', 'sidestep'].includes(this.phase)) return null;
    return {
      original: true, spell: 'wind', fx: 'veil', title: '用原件卡住續約',
      detail: '黑觸手纏住開場的原件，一瞬間打了結，露出撤回印記。',
      durationMs: 4500, damageBonus: 0.60,
    };
  }

  tacticFor(effect) {
    const tactic = itemTactic(this.chapter, effect, this.item, this.consumable);
    if (!tactic?.phases.includes(this.phase)) return null;
    const spell = tactic.spells.find((id) => this.unlocked.has(id) && id !== this.immunity);
    return spell ? { ...tactic, spell } : null;
  }

  get canUseItem() {
    return Boolean(this.originalTactic)
      || this.itemUses > 0 && this.phase !== 'exposed' && (!this.blocksPlayerAttack || Boolean(this.tactic));
  }

  exposeWithItem(tactic) {
    if (tactic.fx === 'lure') this.aim = opposite(this.aim);
    const fx = tactic.fx === 'lure' ? `lure-${this.aim}`
      : this.chapter.id === 'mirror' && this.effect === 'veil' ? 'veil' : tactic.fx;
    const extraDur = this.weapon?.style === 'resonance_break' ? 900 : 0;
    this.itemOpening = { ...tactic, durationMs: (tactic.durationMs ?? 3400) + extraDur };
    this.chargeBoostMs = Math.max(this.chargeBoostMs, 3200);
    this.transition('exposed', fx, `${tactic.detail} 用${SPELLS[tactic.spell].name}追擊！`);
  }

  get bossChargeProgress() {
    if (this.phase === 'windup') {
      const total = this.windupDuration();
      return Math.min(1, this.elapsed / total);
    }
    if (this.phase === 'counter') return 1;
    return 0;
  }

  windupDuration() {
    const base = effects[this.effect]?.windup || 2250;
    const tutorialBonus = this.chapter.mechanic === 'tutorial' ? 750 : 0;
    const phase2Mul = this.phase2 ? 0.86 : 1.0;
    const heavyBonus = this.attackKind === 'heavy' ? 420 : 0;
    return Math.round((base + tutorialBonus + heavyBonus + (this.round % 3) * 130) * phase2Mul);
  }

  pickBossLane() {
    if (this.chapter.isTutorial) return 'center';
    if (this.mechanic === 'sidestep') return opposite(this.aim);
    if (this.phase2 || this.round >= 2) {
      const candidates = LANES.filter((l) => l !== this.bossLane);
      return candidates[this.round % candidates.length] || 'center';
    }
    return this.round % 2 === 1 ? 'center' : (this.aim === 'left' ? 'left' : 'right');
  }

  beginAttack() {
    const fromLeft = this.mechanic === 'sidestep' ? Math.random() < 0.5 : this.round % 2 === 0;
    this.aim = fromLeft ? 'left' : 'right';
    this.round++;

    // Archive Phase 2 alternates between unblockable grabs and heavy stamp-slams
    const isArchiveStamp = this.chapter.id === 'archive' && this.phase2 && this.round % 3 === 0;
    if (this.mechanic === 'sidestep' && !isArchiveStamp) {
      this.attackKind = 'grab';
    } else if (!this.chapter.isTutorial && (this.phase2 ? this.round % 2 === 0 : this.round % 3 === 0)) {
      this.attackKind = 'heavy';
    } else {
      this.attackKind = 'normal';
    }

    this.bossLane = this.pickBossLane();
    const openings = { echo: 'echo', cycle: 'tide-cue', sidestep: isArchiveStamp ? 'windup' : 'sidestep-cue' };
    this.transition(openings[this.mechanic] || 'windup');
  }

  transition(phase, fx = 'none', detail = '') {
    if (phase !== 'exposed') this.itemOpening = null;
    this.phase = phase;
    this.fx = fx;
    this.detail = detail;
    this.elapsed = 0;
  }

  checkPhase2Transition() {
    if (this.phase2 || this.chapter.isTutorial || this.chapter.acts || this.chapter.mechanic === 'reforge') return false;
    if (this.bossHp > 0 && this.bossHp <= this.bossMaxHp * 0.5) {
      this.phase2 = true;
      this.phase2JustTriggered = true;
      return true;
    }
    return false;
  }

  setLeftStance(stance, deltaMs, { rightCharging = false, rightArmed = false } = {}) {
    if (['won', 'lost', 'reforge', 'transfigure'].includes(this.phase)) return;
    if (this.shieldMs > 0) this.shieldMs = Math.max(0, this.shieldMs - deltaMs);
    if (this.chargeBoostMs > 0) this.chargeBoostMs = Math.max(0, this.chargeBoostMs - deltaMs);
    if (this.counterBoostMs > 0) this.counterBoostMs = Math.max(0, this.counterBoostMs - deltaMs);
    if (this.comboDecayMs > 0) {
      this.comboDecayMs = Math.max(0, this.comboDecayMs - deltaMs);
      if (this.comboDecayMs === 0) this.comboCount = 0;
    }

    // Freeze selection & charge while directional QTE is active
    if (this.aimingLightning) {
      this.isCharging = false;
      return;
    }

    if (stance === 'guard') {
      if (!this.guarding) {
        this.guarding = true;
        this.guardDurationMs = 0;
      } else {
        this.guardDurationMs += deltaMs;
      }
      this.isCharging = false;
      this.selectionGraceMs = 0;
      this.chargeGraceMs = 0;
      this.charge = Math.max(0, this.charge - deltaMs / 950);
      if (this.charge === 0) this.chargeElement = 'none';
      return;
    }

    if (this.unlocked.has(stance) && SPELLS[stance]) {
      this.guarding = false;
      this.guardDurationMs = 0;
      this.selectionGraceMs = 480;
      if (this.chargeElement !== stance) {
        this.chargeElement = stance;
        this.charge = Math.min(0.45, Math.max(this.storedCharge, this.charge * 0.5));
        this.storedCharge = 0;
      } else if (this.storedCharge > 0) {
        this.charge = Math.min(1, this.charge + this.storedCharge);
        this.storedCharge = 0;
      }

      if (rightCharging) {
        this.isCharging = true;
        this.chargeGraceMs = 620;
        const spec = SPELLS[stance];
        const weaponMul = (this.weapon?.chargeMul || 1.0) * (this.weapon?.affinity === stance ? 1.12 : 1.0);
        const speedMul = (this.chargeBoostMs > 0 ? 1.45 : 1.0) * weaponMul;
        this.charge = Math.min(1, this.charge + (deltaMs / (spec.chargeSec * 1000)) * speedMul);
      } else {
        this.isCharging = false;
        if (rightArmed || this.chargeGraceMs > 0) {
          this.chargeGraceMs = Math.max(0, this.chargeGraceMs - deltaMs);
        } else {
          this.charge = Math.max(0, this.charge - deltaMs / 1600);
        }
      }
      return;
    }

    this.guarding = false;
    this.guardDurationMs = 0;
    if (this.selectionGraceMs > 0 && this.chargeElement !== 'none') {
      this.selectionGraceMs = Math.max(0, this.selectionGraceMs - deltaMs);
      if (rightCharging) {
        // Tolerate brief 1-2 frame left-hand tracking drops while right fist is actively charging
        this.isCharging = true;
        this.chargeGraceMs = 620;
        const spec = SPELLS[this.chargeElement];
        if (spec) {
          const weaponMul = (this.weapon?.chargeMul || 1.0) * (this.weapon?.affinity === this.chargeElement ? 1.12 : 1.0);
          const speedMul = (this.chargeBoostMs > 0 ? 1.45 : 1.0) * weaponMul;
          this.charge = Math.min(1, this.charge + (deltaMs / (spec.chargeSec * 1000)) * speedMul);
        }
        return;
      }
    }

    this.isCharging = false;
    if (rightArmed || this.chargeGraceMs > 0) {
      this.chargeGraceMs = Math.max(0, this.chargeGraceMs - deltaMs);
    } else {
      this.charge = Math.max(0, this.charge - deltaMs / 1600);
      if (this.charge === 0 && this.selectionGraceMs === 0) this.chargeElement = 'none';
    }
  }

  tick(delta) {
    // Handle Lightning directional QTE timer (slows enemy time to 32% while aiming!)
    if (this.aimingLightning) {
      this.aimingLightning.remainingMs -= delta;
      if (this.aimingLightning.remainingMs <= 0) {
        this.confirmLightningAim(this.aimingLightning.lockedLane || this.aimingLightning.hoveredLane || 'center');
      }
    }

    const aimTimeScale = this.aimingLightning ? 0.32 : 1.0;
    const slowScale = this.slowMs > 0 && ['windup', 'counter', 'sidestep'].includes(this.phase) ? 0.62 : 1.0;
    const enemyDelta = delta * aimTimeScale * slowScale;

    this.elapsed += enemyDelta;
    this.soakMs = Math.max(0, this.soakMs - delta);
    this.slowMs = Math.max(0, this.slowMs - delta);

    if (this.phase === 'transfigure') {
      if (this.elapsed >= 2400) this.beginAttack();
      return;
    }

    // Fire DoT ticks against boss
    if (this.burnRemainingMs > 0 && !['won', 'lost', 'reforge'].includes(this.phase)) {
      this.burnRemainingMs = Math.max(0, this.burnRemainingMs - delta);
      this.burnAccum += (SPELLS.fire.burnDps * delta) / 1000;
      if (this.burnAccum >= 1) {
        const tickDmg = Math.floor(this.burnAccum);
        this.burnAccum -= tickDmg;
        this.bossHp = Math.max(1, this.bossHp - tickDmg);
        this.checkPhase2Transition();
      }
    }

    if (this.phase === 'staggered') {
      if (this.elapsed >= (this.staggerDurationMs || 1900)) {
        if (this.chapter.mechanic === 'reforge' && this.bossHp <= this.bossMaxHp * 0.5 && !this.reforged) {
          this.transition('reforge');
        } else {
          this.transition('recover', 'none', '敵方勉強穩住身形。');
        }
      }
      return;
    }

    if (this.phase === 'tide-cue' && this.elapsed >= 560) {
      this.transition('windup');
    } else if (this.phase === 'echo' && this.elapsed >= this.bonuses.echoTime) {
      this.transition('windup');
    } else if (this.phase === 'sidestep-cue' && this.elapsed >= 640) {
      this.transition('sidestep');
    } else if (this.phase === 'sidestep' && this.elapsed >= (this.phase2 ? 1750 : 2050)) {
      const attack = this.act ? 'Q 比的黑觸手' : '一次過件使魔的收件手';
      this.receiveBossHit(`${attack}打斷了蓄力！`, `grab-${this.aim}`, this.phase2 ? 26 : 22);
    } else if (this.phase === 'windup' && this.elapsed >= this.windupDuration()) {
      this.transition('counter');
    } else if (this.phase === 'counter' && this.elapsed >= (effects[this.effect]?.opening || 980) + this.bonuses.openingExtra) {
      if (this.chapter.mechanic === 'tutorial') {
        if (this.tutorialDrill === 'guard') {
          if (this.guarding || this.shieldMs > 0) {
            this.tutorialBlockedCount++;
            this.lastDamageTaken = 0;
            this.transition('recover', 'guard', '左✊ 防禦成功！完全架住了稻草偶的揮擊！');
          } else {
            this.lastDamageTaken = 8;
            this.playerHp = Math.max(40, this.playerHp - 8);
            this.transition('recover', 'miss', '沒用左✊ 防禦被敲了一下！下次記得舉起護盾。');
          }
        } else {
          this.transition('recover', 'none', '稻草偶揮空了（試煉不會扣血）——繼續練習法術吧！');
        }
      } else {
        const dmg = this.attackKind === 'heavy' ? (this.phase2 ? 32 : 28) : (this.phase2 ? 25 : 22);
        this.receiveBossHit(`${this.chapter.enemy}的${this.attackKind === 'heavy' ? '重擊' : '攻擊'}落下！`, 'miss', dmg);
      }
    } else if (this.phase === 'exposed' && this.elapsed >= (this.itemOpening?.durationMs ?? 3400) + this.bonuses.exposedExtra) {
      this.transition('recover', 'none', '實物造成的破綻已消失，對方重新鎖定目標。');
    } else if (this.phase === 'recover' && this.elapsed >= (this.phase2 ? 960 : 1120)) {
      if (this.chapter.mechanic === 'reforge' && this.bossHp <= this.bossMaxHp * 0.5 && !this.reforged) {
        this.transition('reforge');
      } else {
        this.beginAttack();
      }
    }
  }

  /**
   * Release charged spell (or immediate swipe-cast for swipe-enabled skills without fist).
   * For `requiresAim` spells (瞬雷裂印), opens a short directional QTE where right index finger
   * pointing for 1 second locks the target lane.
   */
  releaseCast({ viaSwipe = false } = {}) {
    const el = this.chargeElement;
    if (!this.unlocked.has(el)) return false;

    const allowSwipe = Boolean(SPELLS[el]?.allowSwipeCast || this.weapon?.style === 'swipe_burst');
    if (viaSwipe && !allowSwipe) return false;

    const effectiveCharge = viaSwipe
      ? Math.max(this.charge, SWIPE_CAST_BASE_CHARGE)
      : this.charge;

    if (!viaSwipe && effectiveCharge < 0.08) return false;

    // Special: Wind can sever incoming grab during sidestep (swipe needs no fist charge!)
    if (this.mechanic === 'sidestep' && this.phase.startsWith('sidestep')) {
      if (el === 'wind' && (viaSwipe || effectiveCharge >= 0.45)) {
        return this.executeSpellCast(el, effectiveCharge, { severGrab: true, viaSwipe });
      }
      return false;
    }

    if (this.blocksPlayerAttack) return false;

    // Directional QTE confirmation step after cast
    if (SPELLS[el]?.requiresAim && !this.aimingLightning) {
      if (!viaSwipe && effectiveCharge < 0.16) return false;
      const totalMs = this.weapon?.style === 'prism_focus' ? AIM_QTE_PRISM_DURATION_MS : AIM_QTE_DURATION_MS;
      this.aimingLightning = {
        charge: effectiveCharge,
        totalMs,
        remainingMs: totalMs,
        hoveredLane: null,
        holdMs: 0,
        lockedLane: null,
      };
      this.isCharging = false;
      this.charge = 0;
      this.chargeElement = 'none';
      this.selectionGraceMs = 0;
      this.detail = '⚡ 指定方向 QTE——右食指 👉／👈／☝️ 持續 1 秒選擇落雷方位！';
      return 'aiming';
    }

    return this.executeSpellCast(el, effectiveCharge, { viaSwipe });
  }

  confirmLightningAim(lane = 'center') {
    if (!this.aimingLightning) return false;
    const snap = this.aimingLightning;
    this.aimingLightning = null;
    const validLane = LANES.includes(lane) ? lane : 'center';
    return this.executeSpellCast('lightning', snap.charge, { aimedLane: validLane });
  }

  executeSpellCast(el, ratioRaw, { aimedLane = null, severGrab = false, viaSwipe = false } = {}) {
    this.lastTacticFollowup = null;
    this.lastElementWeakness = false;
    this.lastCastCrit = false;
    this.lastAimedLane = aimedLane;
    const spec = SPELLS[el];

    if (!severGrab && (el === this.immunity || this.phase === 'echo')) {
      this.charge = Math.max(this.charge, ratioRaw * 0.65);
      this.chargeElement = el;
      this.fx = 'resist';
      this.lastDamageDealt = 0;
      this.detail = this.phase === 'echo'
        ? '法術穿過假影！等本體現身或用實物逼出真身。'
        : `對方免疫${spec.name}！立刻換一種法術。`;
      return true;
    }

    const ratio = Math.max(0.14, Math.min(1, ratioRaw));
    const weapon = this.weapon;
    const conductive = el === 'lightning' && this.soakMs > 0;
    const followup = this.itemOpening?.spell === el ? this.itemOpening : null;
    const openingBonus = followup ? (followup.damageBonus ?? 0.45)
      : (this.phase === 'staggered' || this.phase === 'exposed') ? 0.28 : 0;
    const weakHit = el === this.weakness;
    const affinityHit = weapon?.affinity === el;

    // Directional lightning crit check
    let aimMul = 1.0;
    let aimTag = '';
    if (el === 'lightning' && aimedLane) {
      if (aimedLane === this.bossLane) {
        aimMul = weapon?.style === 'prism_focus' ? 1.80 : 1.55;
        this.lastCastCrit = true;
        aimTag = weapon?.style === 'prism_focus' ? '折光暴擊' : '弱點直擊';
      } else {
        aimMul = 0.68;
        aimTag = '擦邊落雷';
      }
    }

    // Overcharge echo (Heavy Mallet)
    const overchargeHit = weapon?.style === 'overcharge_echo' && ratio >= 0.90;
    const overchargeBonus = overchargeHit ? 0.35 : 0;

    // Stone counter-armor slam
    const stoneSlam = el === 'stone' && this.stoneCounterReady;
    if (stoneSlam) this.stoneCounterReady = false;
    const stoneSlamBonus = stoneSlam ? 0.40 : 0;

    // Counter boost (Just Guard / Aegis Ward)
    const counterBonus = this.counterBoostMs > 0 ? 0.30 : 0;
    if (counterBonus > 0) this.counterBoostMs = 0;

    // Wind / Gale Blade combo stack
    if (el === 'wind' || weapon?.style === 'swipe_burst') {
      this.comboCount = Math.min(3, this.comboCount + 1);
      this.comboDecayMs = 4500;
    } else {
      this.comboCount = 0;
      this.comboDecayMs = 0;
    }
    const comboBonus = this.comboCount >= 2 ? (this.comboCount - 1) * 0.16 : 0;

    // Mist Flask synergy heal & extend
    let mistHealed = false;
    if (weapon?.style === 'mist_synergy' && this.soakMs > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 6);
      this.soakMs += 2000;
      this.slowMs += 2000;
      mistHealed = true;
    }

    const damageMultiplier = (weapon?.damageMul || 1.0)
      * aimMul
      * (1 + openingBonus + (conductive ? 0.38 : 0) + (weakHit ? 0.25 : 0)
        + (affinityHit ? (weapon?.affinityBonus || 0.2) : 0)
        + overchargeBonus + stoneSlamBonus + counterBonus + comboBonus);

    const rawDamage = Math.round((spec.minDamage + (spec.maxDamage - spec.minDamage) * ratio) * damageMultiplier);
    const castName = [
      spec.name,
      severGrab && '斷爪斬',
      aimTag,
      overchargeHit && '二段震盪',
      stoneSlam && '霸體反震',
      comboBonus > 0 && `${this.comboCount}連段`,
      followup?.title,
      conductive && '水面導電',
      weakHit && '屬性克制',
      mistHealed && '潮霧回血+6',
    ].filter(Boolean).join(' · ');

    const threshold = this.interruptThresholdFor(el);
    const interrupted = severGrab
      || (el === 'lightning' && this.lastCastCrit && ['windup', 'counter'].includes(this.phase))
      || (ratio >= threshold && ['windup', 'counter'].includes(this.phase));

    this.lastDamageDealt = rawDamage;
    this.lastTacticFollowup = followup;
    this.lastElementWeakness = weakHit || this.lastCastCrit;

    const pendingReforge = this.chapter.mechanic === 'reforge' && !this.reforged;
    const minBossHp = pendingReforge || this.tutorialDrill ? 1 : 0;
    this.bossHp = Math.max(minBossHp, this.bossHp - rawDamage);
    this.lastSpellHit = el;
    if (this.tutorialDrill === 'cast') this.tutorialHitCount++;

    // Apply spell effects
    if (el === 'fire') {
      this.burnRemainingMs = SPELLS.fire.burnDurationMs;
    } else if (el === 'water') {
      this.soakMs = SPELLS.water.soakDurationMs;
      this.slowMs = SPELLS.water.slowDurationMs;
    } else if (conductive) {
      this.soakMs = weapon?.style === 'mist_synergy' ? 2200 : 0;
    } else if (el === 'stone') {
      this.shieldMs = Math.max(this.shieldMs, SPELLS.stone.shieldGrantMs);
    }

    // Consume charge
    this.isCharging = false;
    this.charge = 0;
    this.chargeElement = 'none';
    this.selectionGraceMs = 0;

    // Check boss Phase 2 trigger (for non-reforge chapters)
    this.checkPhase2Transition();

    if (this.bossHp <= 0) {
      this.lastActionTag = `cast-${el}-kill`;
      this.finishSeal(`cast-${el}`, `以${castName}擊碎最後封印（-${rawDamage}）！`);
      return true;
    }

    if (pendingReforge && this.bossHp <= this.bossMaxHp * 0.5) {
      this.lastActionTag = 'trigger-reforge';
      this.transition('reforge', `cast-${el}`, `${castName}打裂了第一層鏡殼（-${rawDamage}）！`);
      return true;
    }

    if (interrupted) {
      const extraStun = overchargeHit ? 600 : 0;
      this.staggerDurationMs = (SPELLS[el].stunBonusMs || (el === 'water' ? 2450 : 1850)) + extraStun;
      this.lastActionTag = `interrupt-${el}`;
      this.transition(
        'staggered',
        `interrupt-${el}`,
        `${castName}打斷了${this.chapter.enemy}的動作（-${rawDamage}）！`,
      );
    } else {
      this.lastActionTag = `cast-${el}`;
      if (this.phase === 'staggered' || this.phase === 'exposed') {
        this.transition('recover', `cast-${el}`, `趁破綻轟出${castName}（-${rawDamage}）。`);
      } else {
        this.fx = `cast-${el}`;
        this.detail = `${castName}命中（-${rawDamage}）！`;
      }
    }
    return true;
  }

  useConsumable(mirrorHits = 0) {
    if (!this.canUseItem) return null;
    this.aimingLightning = null;
    let tactic = this.tactic;
    if (tactic?.original) {
      this.originalUsed = true;
      this.lastDamageDealt = 0;
      this.lastTacticFollowup = null;
      this.exposeWithItem(tactic);
      return true;
    }
    if (tactic && this.chapter.id === 'mirror') {
      if (mirrorHits < 1) return null;
      const reflect = this.effect === 'reflect';
      const both = mirrorHits === 2;
      tactic = {
        ...tactic,
        title: both ? '雙束攔截' : reflect ? '單束折回' : '截住一道',
        detail: both ? '實物同時截住兩道鏡光，鏡殼整條接縫敞開了。'
          : reflect ? '亮面把一道鏡光折回，鏡殼一側被照出接縫。' : '一道鏡光被擋下，另一道從旁擦過。接縫只開了一瞬。',
        durationMs: both ? 3930 : reflect ? 2700 : 1930,
        damageBonus: both ? 0.60 : reflect ? 0.45 : 0.33,
      };
    }
    this.itemUses--;
    const spec = this.consumable;
    const heal = Math.min(spec.heal, this.playerMaxHp - this.playerHp);
    this.lastDamageDealt = 0;
    this.lastTacticFollowup = null;
    if (spec.kind === 'steam_douse') {
      this.soakMs = 6500;
      this.slowMs = Math.max(this.slowMs, 4000);
    }
    this.playerHp += heal;
    this.shieldMs = Math.max(this.shieldMs, spec.shieldMs);
    this.chargeBoostMs = Math.max(this.chargeBoostMs, spec.chargeBoostMs);
    if (this.chargeElement !== 'none' && this.chargeBoostMs > 0) this.charge = Math.min(1, this.charge + 0.35);

    // Echo Chime weapon bonus: sonic break damage on consumable use!
    if (this.weapon?.style === 'resonance_break') {
      const sonicDmg = 36;
      const minHp = (this.chapter.mechanic === 'reforge' && !this.reforged) || this.tutorialDrill ? 1 : 0;
      this.bossHp = Math.max(minHp, this.bossHp - sonicDmg);
      this.lastDamageDealt = sonicDmg;
      this.checkPhase2Transition();
      if (this.bossHp <= 0) {
        this.finishSeal('reflect', `共鳴波動鈴音爆擊碎封印（-${sonicDmg}）！`);
        return true;
      }
    }

    if (tactic) {
      this.exposeWithItem(tactic);
    } else if (spec.interrupts && ['windup', 'counter'].includes(this.phase)) {
      this.staggerDurationMs = (spec.stunMs || 2200) + (this.weapon?.style === 'resonance_break' ? 700 : 0);
      this.transition('staggered', spec.fxKind, '實物打偏了起手式！趁敵人站穩前補上法術！');
    } else {
      this.fx = spec.fxKind;
      const benefits = [
        heal > 0 && `回復 ${heal} 生命`,
        spec.shieldMs > 0 && '護盾展開',
        spec.chargeBoostMs > 0 && '加快蓄力',
        spec.kind === 'steam_douse' && '浸濕緩速敵人',
        this.weapon?.style === 'resonance_break' && '音爆 -36',
      ].filter(Boolean);
      this.detail = benefits.length ? `實物共鳴：${benefits.join('、')}。` : '實物已引動。等敵人聚氣時使用可強制打斷。';
    }

    return true;
  }

  get blocksPlayerAttack() {
    return ['won', 'lost', 'reforge', 'transfigure'].includes(this.phase)
      || (this.mechanic === 'sidestep' && this.phase.startsWith('sidestep'));
  }

  finishSeal(fx, detail) {
    this.aimingLightning = null;
    if (!this.chapter.acts?.[this.actIndex + 1]) {
      this.transition('won', fx, detail);
      return;
    }
    this.actIndex++;
    this.bossMaxHp = this.act.maxHp;
    this.bossHp = this.bossMaxHp;
    this.lastSpellHit = null;
    this.burnRemainingMs = 0;
    this.burnAccum = 0;
    this.soakMs = 0;
    this.slowMs = 0;
    this.charge = 0;
    this.chargeElement = 'none';
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 22);
    this.transition('transfigure', fx, detail);
  }

  equipConsumable(newItem) {
    this.item = newItem || {};
    this.effect = newItem?.effect || this.effect;
    this.bonuses = battleBonuses(this.chapter, this.effect, this.item);
    this.weapon = matchWeaponArchetype(this.item);
    this.consumable = consumableSpec(this.item, this.chapter);
    this.itemUses = this.consumable.maxUses;
  }

  crackMirror() {
    if (this.phase !== 'reforge' || this.contrastCracked) return false;
    this.contrastCracked = true;
    return true;
  }

  resume(effect, item) {
    if (this.phase !== 'reforge') return;
    this.reforged = true;
    this.phase2 = true;
    this.equipConsumable(item || this.item);
    if (effect) this.effect = effect;
    this.beginAttack();
    if (this.contrastCracked) {
      const tactic = this.tacticFor('reflect');
      if (tactic) this.exposeWithItem({ ...tactic, detail: '翻面的反差讓倒影回頭護住鏡面。背後的接縫還敞著。' });
    }
  }

  activate(side) {
    if ((this.phase === 'sidestep' || this.phase === 'sidestep-cue') && (side === 'left' || side === 'right')) {
      if (side === opposite(this.aim)) {
        this.staggerDurationMs = 1750 + this.bonuses.openingExtra + (this.bonuses.personal ? 420 : 0);
        this.bossLane = opposite(this.aim);
        this.transition('staggered', `evade-${side}`, '側身閃過抓擊！趁現在轟出蓄力法術！');
      }
      return;
    }
    this.releaseCast();
  }

  receiveBossHit(detail, fx = 'miss', baseDamage = 22) {
    this.aimingLightning = null;
    const unblockable = fx.startsWith('grab-');

    if (!unblockable && this.shieldMs > 0) {
      this.lastDamageTaken = 0;
      this.transition('recover', 'guard', '護盾完全擋下攻擊，蓄力沒有中斷！');
      return;
    }

    // Stone spell super-armor while actively charging 👍 (never steals priority from left-fist guard!)
    if (!unblockable && !this.guarding && this.chargeElement === 'stone' && this.charge >= 0.12) {
      const chip = Math.max(4, Math.round(baseDamage * 0.45));
      this.lastDamageTaken = chip;
      this.playerHp = Math.max(0, this.playerHp - chip);
      this.stoneCounterReady = true;
      if (this.playerHp <= 0) {
        this.transition('lost', fx, '鎮壁霸體撐不住了……');
      } else {
        this.transition('recover', 'guard', `👍 鎮壁霸體硬扛（-${chip} HP）！下一發石印反震 +40%！`);
      }
      return;
    }

    // Left-fist guard stance (with Just Guard & Aegis Ward synergy)
    if (!unblockable && this.guarding) {
      const justGuard = this.guardDurationMs <= 680;
      const mitigation = justGuard ? 0.92 : (this.weapon?.guardMitigation || 0.72);
      const chip = justGuard ? 0 : Math.max(4, Math.round(baseDamage * (1 - mitigation)));
      this.lastDamageTaken = chip;
      this.playerHp = Math.max(0, this.playerHp - chip);

      if (justGuard || this.weapon?.style === 'guard_counter') {
        this.storedCharge = Math.max(this.storedCharge, this.weapon?.style === 'guard_counter' ? 0.45 : 0.35);
        this.counterBoostMs = 2400;
      }

      if (this.playerHp <= 0) {
        this.transition('lost', fx, '防禦護盾碎裂了……');
      } else if (justGuard) {
        this.staggerDurationMs = 1500;
        this.transition('staggered', 'guard', '✨ 完美格擋！零傷彈反並充能，趁現在反擊！');
      } else if (this.weapon?.style === 'guard_counter') {
        this.transition('recover', 'guard', `🛡️ 盾反充能（-${chip} HP）！下一招立即 +45% 蓄力！`);
      } else {
        this.transition('recover', 'guard', `左✊ 防禦成功（-${chip} HP），準備反擊！`);
      }
      return;
    }

    // Unblocked hit shatters charge
    const hadCharge = this.charge > 0.14;
    this.isCharging = false;
    this.charge = 0;
    this.chargeElement = 'none';
    this.selectionGraceMs = 0;
    this.comboCount = 0;
    this.lastDamageTaken = baseDamage;
    this.playerHp = Math.max(0, this.playerHp - baseDamage);

    const interruptNote = hadCharge ? '（蓄力被打斷了！）' : '';
    if (this.playerHp <= 0) {
      this.transition('lost', fx, `${detail}${interruptNote}`);
    } else {
      this.transition('recover', fx, `${detail}（-${baseDamage} HP）${interruptNote}`);
    }
  }

  serialize() {
    return {
      playerHp: this.playerHp,
      playerMaxHp: this.playerMaxHp,
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      actIndex: this.actIndex,
      phase: this.phase,
      fx: 'none',
      detail: this.detail,
      elapsed: Math.min(this.elapsed, 400),
      aim: this.aim,
      round: this.round,
      reforged: this.reforged,
      contrastCracked: this.contrastCracked,
      originalUsed: Boolean(this.originalUsed),
      itemUses: this.itemUses,
      chargeElement: this.chargeElement,
      charge: this.charge,
      guarding: this.guarding,
      shieldMs: this.shieldMs,
      chargeBoostMs: this.chargeBoostMs,
      counterBoostMs: this.counterBoostMs,
      storedCharge: this.storedCharge,
      stoneCounterReady: this.stoneCounterReady,
      burnRemainingMs: this.burnRemainingMs,
      burnAccum: this.burnAccum,
      soakMs: this.soakMs,
      slowMs: this.slowMs,
      phase2: this.phase2,
      bossLane: this.bossLane,
      attackKind: this.attackKind,
      staggerDurationMs: this.staggerDurationMs || 0,
      lastSpellHit: this.lastSpellHit,
      itemOpening: this.itemOpening ? { ...this.itemOpening } : null,
      tutorialDrill: this.tutorialDrill,
      tutorialBlockedCount: this.tutorialBlockedCount,
      tutorialHitCount: this.tutorialHitCount,
    };
  }

  restore(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;
    if (Number.isFinite(snapshot.actIndex)) this.actIndex = Math.max(0, snapshot.actIndex);
    if (Number.isFinite(snapshot.playerMaxHp)) this.playerMaxHp = snapshot.playerMaxHp;
    if (Number.isFinite(snapshot.playerHp)) this.playerHp = Math.max(1, Math.min(this.playerMaxHp, snapshot.playerHp));
    if (Number.isFinite(snapshot.bossMaxHp)) this.bossMaxHp = snapshot.bossMaxHp;
    if (Number.isFinite(snapshot.bossHp)) this.bossHp = Math.max(1, Math.min(this.bossMaxHp, snapshot.bossHp));
    const validPhases = new Set(['windup', 'counter', 'echo', 'tide-cue', 'sidestep-cue', 'sidestep', 'staggered', 'exposed', 'recover', 'reforge', 'transfigure']);
    this.phase = validPhases.has(snapshot.phase) ? snapshot.phase : 'windup';
    this.fx = 'none';
    this.detail = typeof snapshot.detail === 'string' ? snapshot.detail : '';
    this.elapsed = Number.isFinite(snapshot.elapsed) ? Math.max(0, snapshot.elapsed) : 0;
    this.aim = snapshot.aim === 'right' ? 'right' : 'left';
    this.round = Number.isFinite(snapshot.round) ? Math.max(1, snapshot.round) : 1;
    this.reforged = Boolean(snapshot.reforged);
    this.contrastCracked = Boolean(snapshot.contrastCracked);
    this.originalUsed = Boolean(snapshot.originalUsed);
    if (Number.isFinite(snapshot.itemUses)) this.itemUses = Math.max(0, snapshot.itemUses);
    this.chargeElement = typeof snapshot.chargeElement === 'string' ? snapshot.chargeElement : 'none';
    this.charge = Number.isFinite(snapshot.charge) ? Math.max(0, Math.min(1, snapshot.charge)) : 0;
    this.guarding = Boolean(snapshot.guarding);
    this.shieldMs = Number.isFinite(snapshot.shieldMs) ? Math.max(0, snapshot.shieldMs) : 0;
    this.chargeBoostMs = Number.isFinite(snapshot.chargeBoostMs) ? Math.max(0, snapshot.chargeBoostMs) : 0;
    this.counterBoostMs = Number.isFinite(snapshot.counterBoostMs) ? Math.max(0, snapshot.counterBoostMs) : 0;
    this.storedCharge = Number.isFinite(snapshot.storedCharge) ? Math.max(0, Math.min(1, snapshot.storedCharge)) : 0;
    this.stoneCounterReady = Boolean(snapshot.stoneCounterReady);
    this.burnRemainingMs = Number.isFinite(snapshot.burnRemainingMs) ? Math.max(0, snapshot.burnRemainingMs) : 0;
    this.burnAccum = Number.isFinite(snapshot.burnAccum) ? Math.max(0, snapshot.burnAccum) : 0;
    this.soakMs = Number.isFinite(snapshot.soakMs) ? Math.max(0, snapshot.soakMs) : 0;
    this.slowMs = Number.isFinite(snapshot.slowMs) ? Math.max(0, snapshot.slowMs) : 0;
    this.phase2 = Boolean(snapshot.phase2);
    this.bossLane = LANES.includes(snapshot.bossLane) ? snapshot.bossLane : 'center';
    this.attackKind = ['normal', 'heavy', 'grab'].includes(snapshot.attackKind) ? snapshot.attackKind : 'normal';
    this.staggerDurationMs = Number.isFinite(snapshot.staggerDurationMs) ? snapshot.staggerDurationMs : 0;
    this.lastSpellHit = snapshot.lastSpellHit || null;
    this.itemOpening = snapshot.itemOpening || null;
    this.tutorialDrill = snapshot.tutorialDrill || null;
    this.tutorialBlockedCount = Number.isFinite(snapshot.tutorialBlockedCount) ? snapshot.tutorialBlockedCount : 0;
    this.tutorialHitCount = Number.isFinite(snapshot.tutorialHitCount) ? snapshot.tutorialHitCount : 0;
    this.aimingLightning = null;
  }
}
