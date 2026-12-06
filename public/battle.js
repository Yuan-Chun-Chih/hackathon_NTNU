import { battleBonuses, consumableSpec, itemTactic } from './item-traits.js';
import { chapters } from './campaign.js';

export const effects = {
  reflect: {
    title: '折光反射',
    windup: 2450,
    opening: 950,
    hint: '左手張掌蓄火焰、剪刀蓄雷電；蓄滿可打斷怪物蓄力，也可直接消耗實物！',
  },
  lure: {
    title: '側翼誘導',
    windup: 2150,
    opening: 1200,
    hint: '左手蓄力轟擊或以日常實物誘餌打斷敵方；若握雙拳可大幅減傷格擋。',
  },
  veil: {
    title: '遮蔽鎖定',
    windup: 2350,
    opening: 1050,
    hint: '紅色瞄準收攏時以高蓄力雷電／火焰打斷，或揮動雙拳硬抗減傷。',
  },
};

export const SPELLS = {
  fire: {
    id: 'fire',
    name: '星火印',
    chargeSec: 1.55,
    interruptThreshold: 0.72,
    minDamage: 18,
    maxDamage: 66,
    burnDps: 5,
    burnDurationMs: 4000,
  },
  lightning: {
    id: 'lightning',
    name: '瞬雷裂印',
    chargeSec: 1.18,
    interruptThreshold: 0.62,
    minDamage: 14,
    maxDamage: 50,
    stunBonusMs: 1800,
  },
  water: { id: 'water', name: '逆潮水印', chargeSec: 1.44, interruptThreshold: .64, minDamage: 16, maxDamage: 58 },
  stone: { id: 'stone', name: '鎮壁石印', chargeSec: 1.7, interruptThreshold: .70, minDamage: 19, maxDamage: 65 },
  wind: { id: 'wind', name: '割隙風印', chargeSec: .92, interruptThreshold: .58, minDamage: 13, maxDamage: 47 },
};

const opposite = (side) => (side === 'left' ? 'right' : 'left');

export class Battle {
  constructor(effect, chapter, item, familiar = false, unlocked) {
    this.chapter = chapter;
    this.effect = effect || 'reflect';
    this.item = item || {};
    this.bonuses = battleBonuses(chapter, this.effect, this.item, familiar);
    const chapterIndex = chapters.findIndex(({ id }) => id === chapter.id);
    const availableChapters = chapter.acts ? chapters.length : Math.max(1, chapterIndex + 1);
    this.unlocked = new Set(unlocked ?? chapters.slice(0, availableChapters).map(({ unlock }) => unlock));
    this.lastSpellHit = null;

    // Numeric health pools (replaces 3-heart/2-seal binary system)
    this.playerMaxHp = 100;
    this.playerHp = 100;
    this.actIndex = 0;
    this.bossMaxHp = this.act?.maxHp || chapter.maxHp || (chapter.id === 'bells' ? 180 : chapter.id === 'mirror' ? 240 : 280);
    this.bossHp = this.bossMaxHp;

    // Left-hand charging state.
    this.chargeElement = 'none';
    this.charge = 0; // 0..1
    this.chargeGraceMs = 0; // Prevents 1-frame webcam flicker from wiping charge
    this.guarding = true; // Initial dual-fist guard stance
    this.shieldMs = 0;
    this.chargeBoostMs = 0;
    this.burnRemainingMs = 0;
    this.burnAccum = 0;
    this.soakMs = 0;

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
    this.tutorialDrill = null;
    this.tutorialBlockedCount = 0;
    this.tutorialHitCount = 0;
    this.beginAttack();
  }

  // Backward-compatible accessors for existing HUD code where helpful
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

  get interruptReady() {
    if (this.chargeElement === 'none') return false;
    const spec = SPELLS[this.chargeElement];
    return Boolean(spec && this.charge >= spec.interruptThreshold);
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
    return { original: true, spell: 'wind', fx: 'veil', title: '用原件卡住續約',
      detail: '黑觸手纏住開場的原件，一瞬間打了結，露出撤回印記。',
      durationMs: 4300, damageBonus: .60 };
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
    this.itemOpening = tactic;
    this.chargeBoostMs = Math.max(this.chargeBoostMs, 3000);
    this.transition('exposed', fx, `${tactic.detail} 用${SPELLS[tactic.spell].name}追擊。`);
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
    const bonus = this.chapter.mechanic === 'tutorial' ? 750 : 0;
    return base + bonus + (this.round % 3) * 140;
  }

  beginAttack() {
    const fromLeft = this.mechanic === 'sidestep' ? Math.random() < 0.5 : this.round % 2 === 0;
    this.aim = fromLeft ? 'left' : 'right';
    this.round++;
    const openings = { echo: 'echo', cycle: 'tide-cue', sidestep: 'sidestep-cue' };
    this.transition(openings[this.mechanic] || 'windup');
  }

  transition(phase, fx = 'none', detail = '') {
    if (phase !== 'exposed') this.itemOpening = null;
    this.phase = phase;
    this.fx = fx;
    this.detail = detail;
    this.elapsed = 0;
  }

  setLeftStance(stance, deltaMs) {
    if (['won', 'lost', 'reforge', 'transfigure'].includes(this.phase)) return;
    if (this.shieldMs > 0) this.shieldMs = Math.max(0, this.shieldMs - deltaMs);
    if (this.chargeBoostMs > 0) this.chargeBoostMs = Math.max(0, this.chargeBoostMs - deltaMs);

    if (this.unlocked.has(stance) && SPELLS[stance]) {
      this.guarding = false;
      this.chargeGraceMs = 480;
      if (this.chargeElement !== stance) {
        this.chargeElement = stance;
        // Retain 35% momentum when cleanly switching elements
        this.charge = Math.min(0.35, this.charge * 0.5);
      }
      const spec = SPELLS[stance];
      const speedMul = this.chargeBoostMs > 0 ? 1.45 : 1.0;
      this.charge = Math.min(1, this.charge + (deltaMs / (spec.chargeSec * 1000)) * speedMul);
      return;
    }

    if (stance === 'guard') {
      this.guarding = true;
      this.chargeGraceMs = 0;
      this.charge = Math.max(0, this.charge - deltaMs / 900);
      if (this.charge === 0) this.chargeElement = 'none';
      return;
    }

    // Brief neutral flicker & pointer-move grace protection
    this.guarding = false;
    if (this.chargeGraceMs > 0) {
      this.chargeGraceMs = Math.max(0, this.chargeGraceMs - deltaMs);
    } else {
      this.charge = Math.max(0, this.charge - deltaMs / 1600);
      if (this.charge === 0) this.chargeElement = 'none';
    }
  }

  tick(delta) {
    this.elapsed += delta;
    this.soakMs = Math.max(0, this.soakMs - delta);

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

    if (this.phase === 'tide-cue' && this.elapsed >= 480) {
      this.transition('windup');
    } else if (this.phase === 'echo' && this.elapsed >= this.bonuses.echoTime) {
      this.transition('windup');
    } else if (this.phase === 'sidestep-cue' && this.elapsed >= 480) {
      this.transition('sidestep');
    } else if (this.phase === 'sidestep' && this.elapsed >= 1900) {
      const attack = this.act ? 'Q 比的黑觸手' : '一次過件使魔的收件手';
      this.receiveBossHit(`${attack}打斷了蓄力！`, `grab-${this.aim}`, 24);
    } else if (this.phase === 'windup' && this.elapsed >= this.windupDuration()) {
      this.transition('counter');
    } else if (this.phase === 'counter' && this.elapsed >= (effects[this.effect]?.opening || 980) + this.bonuses.openingExtra) {
      if (this.chapter.mechanic === 'tutorial') {
        if (this.tutorialDrill === 'guard') {
          if (this.guarding || this.shieldMs > 0) {
            this.tutorialBlockedCount++;
            this.lastDamageTaken = 0;
            this.transition('recover', 'guard', '左手握拳防禦成功！完全架住了稻草偶的揮擊！');
          } else {
            this.lastDamageTaken = 8;
            this.playerHp = Math.max(40, this.playerHp - 8);
            this.transition('recover', 'miss', '沒握拳防禦被敲了一下！下次記得用左手握拳舉起護盾。');
          }
        } else {
          this.transition('recover', 'none', '稻草偶揮空了（試煉關卡不會扣血）——繼續練習法術吧！');
        }
      } else {
        this.receiveBossHit(`${this.chapter.enemy}的攻擊落下！`, 'miss', 22);
      }
    } else if (this.phase === 'exposed' && this.elapsed >= (this.itemOpening?.durationMs ?? 3300) + this.bonuses.exposedExtra) {
      this.transition('recover', 'none', '實物造成的破綻已消失，對方重新鎖定目標。');
    } else if (this.phase === 'recover' && this.elapsed >= 1100) {
      if (this.chapter.mechanic === 'reforge' && this.bossHp <= this.bossMaxHp * 0.5 && !this.reforged) {
        this.transition('reforge');
      } else {
        this.beginAttack();
      }
    }
  }

  releaseCast() {
    if (this.blocksPlayerAttack) return false;

    const el = this.chargeElement;
    if (!this.unlocked.has(el) || this.charge < .08) return false;
    this.lastTacticFollowup = null;
    this.lastElementWeakness = false;
    const spec = SPELLS[el];
    if (el === this.immunity || this.phase === 'echo') {
      this.charge *= .75;
      this.fx = 'resist';
      this.lastDamageDealt = 0;
      this.detail = this.phase === 'echo' ? '法術穿過假影。等本體回正再施放。'
        : `對方擋下了${spec.name}。換一道法術。`;
      return true;
    }
    const ratio = Math.max(0.12, this.charge);
    const conductive = el === 'lightning' && this.soakMs > 0;
    const followup = this.itemOpening?.spell === el ? this.itemOpening : null;
    const openingBonus = followup ? (followup.damageBonus ?? .45) : this.phase === 'staggered' || this.phase === 'exposed' ? .25 : 0;
    const weakHit = el === this.weakness;
    const damageMultiplier = 1 + openingBonus + (conductive ? .30 : 0) + (weakHit ? .25 : 0);
    const rawDamage = Math.round((spec.minDamage + (spec.maxDamage - spec.minDamage) * ratio) * damageMultiplier);
    const castName = [spec.name, followup?.title, conductive && '水面導電', weakHit && '屬性克制'].filter(Boolean).join(' · ');
    const interrupted = ratio >= spec.interruptThreshold && ['windup', 'counter'].includes(this.phase);

    this.lastDamageDealt = rawDamage;
    this.lastTacticFollowup = followup;
    this.lastElementWeakness = weakHit;
    const pendingReforge = this.chapter.mechanic === 'reforge' && !this.reforged;
    const minBossHp = pendingReforge || this.tutorialDrill ? 1 : 0;
    this.bossHp = Math.max(minBossHp, this.bossHp - rawDamage);
    this.lastSpellHit = el;
    if (this.tutorialDrill === 'cast') this.tutorialHitCount++;

    if (el === 'fire') {
      this.burnRemainingMs = SPELLS.fire.burnDurationMs;
    } else if (el === 'water') {
      this.soakMs = 5200;
    } else if (conductive) {
      this.soakMs = 0;
    } else if (el === 'stone') {
      this.shieldMs = Math.max(this.shieldMs, 1500);
    }

    // Consume charge
    this.charge = 0;
    this.chargeElement = 'none';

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
      this.staggerDurationMs = SPELLS[el].stunBonusMs || (el === 'water' ? 2450 : 1650);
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
        // Quick jab while monster keeps winding up!
        this.fx = `cast-${el}`;
        this.detail = `${castName}命中（-${rawDamage}）！`;
      }
    }
    return true;
  }

  useConsumable(mirrorHits = 0) {
    if (!this.canUseItem) return null;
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
      tactic = { ...tactic,
        title: both ? '雙束攔截' : reflect ? '單束折回' : '截住一道',
        detail: both ? '實物同時截住兩道鏡光，鏡殼整條接縫敞開了。'
          : reflect ? '亮面把一道鏡光折回，鏡殼一側被照出接縫。' : '一道鏡光被擋下，另一道從旁擦過。接縫只開了一瞬。',
        durationMs: both ? 3930 : reflect ? 2700 : 1930,
        damageBonus: both ? .60 : reflect ? .45 : .33,
      };
    }
    this.itemUses--;
    const spec = this.consumable;
    const heal = Math.min(spec.heal, this.playerMaxHp - this.playerHp);
    this.lastDamageDealt = 0;
    this.lastTacticFollowup = null;
    if (spec.kind === 'steam_douse') this.soakMs = 5200;
    this.playerHp += heal;
    this.shieldMs = Math.max(this.shieldMs, spec.shieldMs);
    this.chargeBoostMs = Math.max(this.chargeBoostMs, spec.chargeBoostMs);
    if (this.chargeElement !== 'none' && this.chargeBoostMs > 0) this.charge = Math.min(1, this.charge + .35);

    if (tactic) {
      this.exposeWithItem(tactic);
    } else if (spec.interrupts && ['windup', 'counter'].includes(this.phase)) {
      this.staggerDurationMs = spec.stunMs || 2200;
      this.transition('staggered', spec.fxKind, '實物打偏了起手式。趁敵人站穩前補上法術！');
    } else {
      this.fx = spec.fxKind;
      const benefits = [heal > 0 && `回復 ${heal} 生命`, spec.shieldMs > 0 && '護盾展開',
        spec.chargeBoostMs > 0 && '加快蓄力', spec.kind === 'steam_douse' && '浸濕敵人'].filter(Boolean);
      this.detail = benefits.length ? `實物共鳴：${benefits.join('、')}。` : '實物已引動。等敵人聚氣時拿出來，可以強制打斷。';
    }

    return true;
  }

  get blocksPlayerAttack() {
    return ['won', 'lost', 'reforge', 'transfigure'].includes(this.phase) || this.mechanic === 'sidestep' && this.phase.startsWith('sidestep');
  }

  finishSeal(fx, detail) {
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
    this.charge = 0;
    this.chargeElement = 'none';
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 18);
    this.transition('transfigure', fx, detail);
  }

  /**
   * Reload a freshly scanned / replaced real-world consumable item mid-fight or after reforge
   */
  equipConsumable(newItem) {
    this.item = newItem || {};
    this.effect = newItem?.effect || this.effect;
    this.bonuses = battleBonuses(this.chapter, this.effect, this.item);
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
    this.equipConsumable(item || this.item);
    if (effect) this.effect = effect;
    this.beginAttack();
    if (this.contrastCracked) {
      const tactic = this.tacticFor('reflect');
      if (tactic) this.exposeWithItem({ ...tactic, detail: '翻面的反差讓倒影回頭護住鏡面。背後的接縫還敞著。' });
    }
  }

  activate(side) {
    // Handle directional dodge in Archive chapter
    if ((this.phase === 'sidestep' || this.phase === 'sidestep-cue') && (side === 'left' || side === 'right')) {
      if (side === opposite(this.aim)) {
        this.staggerDurationMs = 1500 + this.bonuses.openingExtra + (this.bonuses.personal ? 380 : 0);
        this.transition('staggered', `evade-${side}`, '側身閃過抓擊！趁現在轟出蓄力法術！');
      }
      return;
    }

    // Trigger spell cast
    this.releaseCast();
  }

  receiveBossHit(detail, fx = 'miss', baseDamage = 22) {
    // Active consumable shield blocks damage and preserves charge!
    const unblockable = fx.startsWith('grab-');
    if (!unblockable && this.shieldMs > 0) {
      this.lastDamageTaken = 0;
      this.transition('recover', 'guard', '實物展開的護幕完全擋下攻擊，蓄力沒有中斷！');
      return;
    }

    // Left-fist guard stance mitigates 72% damage and avoids harsh stagger
    if (!unblockable && this.guarding) {
      const chip = Math.max(5, Math.round(baseDamage * 0.28));
      this.lastDamageTaken = chip;
      this.playerHp = Math.max(0, this.playerHp - chip);
      if (this.playerHp <= 0) {
        this.transition('lost', fx, '防禦護盾碎裂了……');
      } else {
        this.transition('recover', 'guard', `左手握拳防禦成功（僅受 -${chip} HP），準備反擊！`);
      }
      return;
    }

    // Unblocked hit while charging SHATTERS player's spell charge!
    const hadCharge = this.charge > 0.14;
    this.charge = 0;
    this.chargeElement = 'none';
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
      burnRemainingMs: this.burnRemainingMs,
      burnAccum: this.burnAccum,
      soakMs: this.soakMs,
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
    this.burnRemainingMs = Number.isFinite(snapshot.burnRemainingMs) ? Math.max(0, snapshot.burnRemainingMs) : 0;
    this.burnAccum = Number.isFinite(snapshot.burnAccum) ? Math.max(0, snapshot.burnAccum) : 0;
    this.soakMs = Number.isFinite(snapshot.soakMs) ? Math.max(0, snapshot.soakMs) : 0;
    this.staggerDurationMs = Number.isFinite(snapshot.staggerDurationMs) ? snapshot.staggerDurationMs : 0;
    this.lastSpellHit = snapshot.lastSpellHit || null;
    this.itemOpening = snapshot.itemOpening || null;
    this.tutorialDrill = snapshot.tutorialDrill || null;
    this.tutorialBlockedCount = Number.isFinite(snapshot.tutorialBlockedCount) ? snapshot.tutorialBlockedCount : 0;
    this.tutorialHitCount = Number.isFinite(snapshot.tutorialHitCount) ? snapshot.tutorialHitCount : 0;
  }
}
