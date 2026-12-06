import { Battle, SPELLS } from './battle.js';
import { GestureReader, loadHandTracker, mirrorPoint, drawHands, pointingTarget, PointLock } from './hands.js';
import { BattleEffects, spellTravelMs } from './effects.js';
import { mirrorCollision } from './mirror-collision.js';
import { CorridorWalk } from './walk.js';
import { chapters, finalChapter, prologue, redemption, sceneFrames } from './campaign.js';
import { battleBonuses, consumableSpec, matchWeaponArchetype } from './item-traits.js';
import { AbyssalAudioEngine, BGM_TRACKS, SFX_MAP, VOICE_MAP } from './audioEngine.js';
import { AUTO_SLOT, MANUAL_SLOTS, ALL_SLOTS, SLOT_META, readSlot, listSlots, writeSlot, deleteSlot, formatSaveTime } from './storage.js';

const $ = (selector) => document.querySelector(selector);
const game = $('#game');
const corridorCanvas = $('#corridor-3d');
const corridorPortal = $('#corridor-portal');
const panel = $('#panel');
const storyScene = $('#story-scene');
const titleCover = $('#title-cover');
const laptopPopup = $('#laptop-popup');
const laptopPopupClose = $('#laptop-popup-close');
const arena = $('#arena');
const reflectedMonsterOrigin = [.50, .35];
const enemySprite = $('#enemy-sprite');
const enemyVitals = $('#enemy-vitals');
const battleVitalsDock = $('#battle-vitals-dock');
const skillStrip = $('#skill-strip');
const analyzingVeil = $('#analyzing-veil');
const lightningLanes = $('#lightning-lanes');
const phase2Banner = $('#phase2-banner');
const sysMenuTrigger = $('#sys-menu-trigger');
const sysMenu = $('#sys-menu');
const mirrorContacts = $('#mirror-contacts');
const video = $('#camera');
const mirror = $('#mirror');
const canvas = $('#landmarks');
const reticle = $('.reticle');
const upload = $('#upload');
const artifact = $('#artifact');
const guide = $('#guide');
const ledger = $('#ending-ledger');
const returnProof = $('#return-proof');
const embraceHint = $('#embrace-hint');
const gestureHint = $('#gesture-hint');
const firstGesture = $('#gesture-first');
const secondGesture = $('#gesture-second');
const monsterSpeech = $('#monster-speech');
const speakerShade = $('#speaker-shade');
const speakerMonster = $('#speaker-monster');
const sceneVeil = $('#scene-veil');
const innerThought = $('#inner-thought');
const manuscript = $('#manuscript');
const manuscriptTab = $('#manuscript-open');
const bossIntroSplash = $('#boss-intro-splash');
const transformSplash = $('#transform-splash');
const transformStills = $('#transform-stills');
const arenaStills = $('#arena-stills');
const storyStills = $('#story-stills');
const fourthWallEgg = $('#fourth-wall-egg');
const titleCalibration = $('#title-calibration');
const titleMenu = $('#title-menu');
const titleSaveGrid = $('#title-save-grid');
const vnStage = $('#vn-stage');
const vnPortrait = $('#vn-portrait');
const vnBox = $('#vn-box');
const itemShowcase = $('#item-showcase');
const tutorialBanner = $('#tutorial-banner');
const confirmDialog = $('#confirm-dialog');
const stillTimers = new Map();
const stillMeta = new WeakMap();
const availableSceneVideos = new Set([
  '01-transformation',
  '02-early-attendance-entrance',
  '03-flooded-chorus-entrance',
  '04-mirror-screen-tear-entrance',
  '05-registrar-entrance',
  '06-contract-door',
  '07-kyubey-entrance',
  '08-tear-the-contract',
  '09-fullbody-transform',
  '10-popup-receipt',
  '11-tutorial-references',
  '12-mirror-filter-shatter',
  '13-kyubey-shells-awake',
]);
let endingEggTimer;
let endingVanishTimer;
const spellGestures = {
  fire: { pose: 'open', emoji: '🖐️', label: '🖐️', use: '超長蓄力巨額爆發＋灼燒' },
  lightning: { pose: 'victory', emoji: '✌️', label: '✌️', use: '確認後右👉/👈/☝️指定方位落雷暴擊' },
  water: { pose: 'point', emoji: '☝️', label: '☝️', use: '緩速敵勢並浸濕（搭雷印增傷）' },
  stone: { pose: 'thumb', emoji: '👍', label: '👍', use: '蓄力自帶霸體減傷＋護盾反震' },
  wind: { pose: 'three', emoji: '🤟', label: '🤟', use: '極速揮掌連斬，可切開抓擊' },
};
const guidePortraits = ['calm', 'alert', 'grief', 'relief'];
const motionChapters = new Set(['bells', 'flood', 'mirror', 'archive']);
let finalActive = false;

const HAND_SPRITES = {
  left: {
    open: '/assets/casting-hand.webp',
    victory: '/assets/hand-left-victory.webp',
    fist: '/assets/hand-left-fist.webp',
    point: '/assets/hand-left-point.webp',
    thumb: '/assets/hand-left-thumb.webp',
    three: '/assets/hand-left-three.webp',
    pinch: '/assets/hand-left-pinch.webp',
    rest: '/assets/casting-hand.webp',
  },
  right: {
    open: '/assets/hand-right-open.webp',
    fist: '/assets/hand-right-fist.webp',
    point: '/assets/hand-right-point.webp',
    pinch: '/assets/holding-hand.webp',
    rest: '/assets/holding-hand.webp',
  },
};
for (const sideMap of Object.values(HAND_SPRITES)) {
  for (const url of new Set(Object.values(sideMap))) {
    const preload = new Image();
    preload.src = url;
  }
}
const audio = new AbyssalAudioEngine('/audio');
const dodgePhases = ['sidestep-cue', 'sidestep'];
const mirrorTear = $('#mirror-tear');
const returnerHand = $('#returner-hand');
const handReflection = $('#hand-reflection');
const battleEffects = new BattleEffects($('#effects'));
const gestureReader = new GestureReader();
const pointLock = new PointLock();
const sampleCanvas = document.createElement('canvas');
sampleCanvas.width = sampleCanvas.height = 24;
const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
const modes = {
  reflect: { gesture: '張掌' },
  lure: { gesture: '向左／右揮掌' },
  veil: { gesture: '握拳、捏合' },
};
const samples = [
  { objectName: '不鏽鋼湯匙', title: '匙面折光', effect: 'reflect', material: 'metal', sizeClass: 'small', dominantColor: '#BBC8D4', luminosity: 88, sharpness: 64, heft: 48, application: '把亮面對著補光，將光束折回鏡牆。' },
  { objectName: '鑰匙圈', title: '回聲誘導', effect: 'lure', material: 'metal', sizeClass: 'small', dominantColor: '#BC9C6F', luminosity: 65, sharpness: 70, heft: 40, personalItem: true, soundSource: true, application: '放大金屬環的聲響，把怪物引向側面。' },
  { objectName: '瓦楞紙板', title: '紙幕突襲', effect: 'veil', material: 'paper-wood', sizeClass: 'large', dominantColor: '#B68354', luminosity: 18, sharpness: 35, heft: 68, opaque: true, application: '用不透光的寬紙板截住光線，趁對手失焦追擊。' },
  { objectName: '透明水瓶', title: '瓶壁水霧', effect: 'reflect', material: 'plastic', sizeClass: 'medium', dominantColor: '#98C2D7', luminosity: 70, sharpness: 38, heft: 54, consumableKind: 'steam_douse', application: '用瓶壁湧出的水霧抹掉倒影，讓對手打向空位。' },
  { objectName: '不鏽鋼保溫杯', title: '早八續命重槌', effect: 'reflect', material: 'metal', sizeClass: 'large', dominantColor: '#D67A4B', luminosity: 60, sharpness: 30, heft: 92, consumableKind: 'burst_forge', application: '沉重杯身砸開結界護盾，引爆二段震盪。' },
  { objectName: '金屬直尺', title: '割頁快刃', effect: 'lure', material: 'metal', sizeClass: 'small', dominantColor: '#A8D2DF', luminosity: 76, sharpness: 94, heft: 28, application: '以細長俐落邊緣高速揮斬，打出疾風連段。' },
];

let vision = false;
let stream;
let cameraRevision = 0;
let tracker;
let trackerRequest;
let lastVideoTime = -1;
let lastDetection = -Infinity;
let scan = {};
let request;
let battle;
let equipment;
let artifactPhoto;
let artifactIsCutout = false;
let artifactShape;
let artifactWorker;
let artifactCutoutId = 0;
let equipmentPhoto;
let records = [];
let activeRecord;
let archiveChoice = false;
let familiarArchive = false;
let mirrorConfession = false;
let sampleIndex = 0;
let demo = false;
let before = '';
let lastFrame;
let readyAt = 0;
let swipeFeedback = { direction: null, until: 0 };
let soundOn = false;
let animationClock = 0;
let lastAnimation;
let speakerTimer;
let speakerReadyAt = 0;
let arenaIntroLock = false;
let hasTransformedOnce = false;
let transformPending = null;
let bossIntroToken = 0;
let bossIntroTimer;
let bossIntroPending = null;
let lastMonsterReaction = -Infinity;
let lastCoaching = -Infinity;
let dialogue = [];
let guiding = false;
let chapterIndex = 0;
let storyIndex = 0;
let storyPlaying = false;
let storyTimer;
let metGuide = false;
let handPreference = 'dual';
let dualCombat = true;
let cameraCalibrated = false;
let vnLineIndex = 0;
let vnTypeTimer = null;
let vnFullText = '';
let vnTyping = false;
let vnShownFirstCue = false;
let vnSession = null; // Unified in-game VN dialogue session
let showcaseContext = null;
let onboardingCompleted = false;
let tutorialPhase = null; // null | 'manuscript-open' | 'manuscript-close' | 'dual-logic' | 'guard-drill' | 'cast-drill'
let newSpellDrill = null; // null | { chapter, spell, charge: number }
let manuscriptSubMode = 'main'; // 'main' | 'save' | 'load'
let manuscriptToastTimer = null;
let menuGestureHold = { scope: '', pose: '', since: 0, el: null, latched: false, lastTickAt: 0 };
let confirmGestureHold = { mode: '', since: 0, lastTickAt: 0 };
let manuscriptFistHold = { since: 0, lastTickAt: 0 };
let lastMenuSelectedEl = null;
let prevChargeElement = 'none';
let prevInterruptReady = false;
let prevGuarding = true;
let lastHintRenderedAt = 0;
let lastHintPriority = 0;
let lightningAimHover = { lane: null, since: 0 };
let cachedHandPos = { leftPos: [0.22, 0.74], rightPos: [0.78, 0.74] };
let vitalsDirty = true;
const MENU_HOLD_MS = 1500;
const CONFIRM_HOLD_MS = 1500;
const MANUSCRIPT_BACK_MS = 1200;
const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
let trackedHands = { left: null, right: null };
let pairedHands = false;
let monsterSpeechToken = 0;
let triggeredCombatBeats = new Set();
let thoughtTimer;
let holdInput = {};
let pointerHold = null;
let prevRightPose = 'rest';
let castCooldownUntil = 0;
let consumableCooldownUntil = 0;
let gestureNavState = { key: '', since: 0 };
let lastHintKey = '';
let spellCastSeq = 0;
let renderedActionSeq = 0;
let pendingImpact;
let battleDeparture;
let monsterSpeechDone;
let mirrorRoom;
let mirrorRoomLoad;
let reflectionSyncAt;
let lastReflectionSample;
let monsterAiCooldownUntil = 0;
let corridorWalk = new CorridorWalk();
let corridor3D;
let corridorLoader;
let corridorPose;
let corridorTargetIndex = 0;
let holdWalk = false;
let unlockedSpells = [];
let taughtChapters = new Set();
let pendingLesson = null;
let dualPinchSince = null;
let dualPinchLatched = false;
let rightPinchSince = null;
let rightPinchUsed = false;
let redemptionBeat;
let redemptionEndsAt;
let embraceStartedAt;
let lastEmbraceSample = -Infinity;
let returnPinch;

const currentChapter = () => finalActive ? finalChapter : chapters[chapterIndex];
const canTalkToGuide = () => {
  if (document.body.dataset.intro || battle?.phase === 'won') return false;
  const scene = document.body.dataset.screen;
  if (scene === 'title' || finalActive) return false;
  return scene === 'story' ? Boolean(prologue[storyIndex]?.meeting) : metGuide;
};
const canEnterFinal = () => !finalActive && chapterIndex === chapters.length - 1
  && document.body.dataset.screen === 'chapter-clear';
const SOUND_ALIAS = {
  'cast-fire': 'strike',
  'cast-lightning': 'reflect',
  'interrupt-fire': 'forge',
  'interrupt-lightning': 'reforge',
  'cast-water': 'water', 'interrupt-water': 'water',
  'cast-stone': 'stone', 'interrupt-stone': 'stone',
  'cast-wind': 'wind', 'interrupt-wind': 'wind', resist: 'veil',
  guard: 'veil',
  staggered: 'veil',
  consumable: 'forge',
};

function playSound(kind, volume = 1, options) {
  const mapped = SOUND_ALIAS[kind] || kind;
  if (soundOn && SFX_MAP[mapped]) void audio.playSfx(mapped, volume, options).catch(() => {});
}

function playGestureSfx(kind, options) {
  if (soundOn) audio.playGestureSfx(kind, options);
}

function stopVoice() {
  audio.stopVoice();
  duckScore();
}

function playVoice(key, volume = 1) {
  if (!soundOn || !VOICE_MAP[key]) return;
  audio.duckBgm(true);
  void audio.playVoice(key, { gainScale: volume, onEnded: () => duckScore() }).catch(() => {});
}

async function unlockAudioAndScore() {
  try {
    if (!soundOn) await audio.unlock();
    soundOn = true;
    audio.setMuted(false);
    const button = $('#sound');
    button.setAttribute('aria-pressed', 'true');
    button.textContent = '🔇 關閉聲音';
    updateScore();
    duckScore();
    void Promise.allSettled([...new Set([...Object.values(SFX_MAP), ...Object.values(VOICE_MAP)])].map((file) => audio.loadBuffer(file)));
  } catch {
    // Allow silent play when WebAudio cannot unlock.
  }
}

function updateScore() {
  const scene = document.body.dataset.screen;
  if (!soundOn) return;
  const track = scene === 'ending' || (scene === 'redemption' && redemptionBeat === 'embrace')
    ? 'morning'
    : ['title', 'story', 'redemption'].includes(scene)
      ? 'prologue'
      : currentChapter().id;
  void audio.playBgm(track).catch(() => {});
  const upcoming = track === 'prologue'
    ? 'bells'
    : finalActive
      ? 'morning'
      : (chapterIndex === chapters.length - 1 ? 'surety' : chapters[chapterIndex + 1]?.id);
  if (upcoming && BGM_TRACKS[upcoming]) void audio.loadBuffer(BGM_TRACKS[upcoming]).catch(() => {});
}

function duckScore() {
  const narration = ['story', 'redemption', 'ending', 'chapter-clear'].includes(document.body.dataset.screen);
  audio.duckBgm(narration || guide.open || manuscript.open || Boolean(game.dataset.speaker) || Boolean(audio.activeVoice));
}

function positionSpeaker() {
  if (game.dataset.speaker !== 'monster') return;
  const sprite = $('#enemy-sprite');
  const actor = sprite.getBoundingClientRect();
  const stage = game.getBoundingClientRect();
  speakerMonster.src = sprite.src;
  Object.assign(speakerMonster.style, {
    left: `${actor.left - stage.left}px`, top: `${actor.top - stage.top}px`, width: `${actor.width}px`, height: `${actor.height}px`,
    transform: sprite.dataset.reversed === 'true' ? 'scaleX(-1)' : 'none',
  });
}

function focusSpeaker(speaker, length) {
  if (game.dataset.speaker === 'guide' && speaker !== 'guide') hideTip();
  if (game.dataset.speaker === 'monster' && speaker !== 'monster') hideMonsterSpeech();
  clearTimeout(speakerTimer);
  game.dataset.speaker = speaker;
  audio.updateChargeHum(false);
  speakerShade.hidden = false;
  speakerMonster.hidden = speaker !== 'monster';
  positionSpeaker();
  holdInput = {};
  holdWalk = false;
  scan.stableSince = 0;
  lastFrame = null;
  lastAnimation = undefined;
  speakerReadyAt = performance.now() + 460;
  clearTimeout(storyTimer);
  const readingTime = speaker === 'guide'
    ? Math.max(6800, Math.min(15800, 5300 + length * 105))
    : Math.max(3900, Math.min(9800, length * 118));
  speakerTimer = setTimeout(dismissSpeaker, readingTime);
  duckScore();
}

function clearSpeaker(speaker) {
  if (game.dataset.speaker !== speaker) return;
  clearTimeout(speakerTimer);
  delete game.dataset.speaker;
  speakerShade.hidden = speakerMonster.hidden = true;
  lastFrame = null;
  lastAnimation = undefined;
  readyAt = performance.now() + 420;
  pointLock.update(null, 0);
  duckScore();
  queueStory();
}

function dismissSpeaker() {
  if (game.dataset.speaker === 'guide') hideTip();
  else if (game.dataset.speaker === 'monster') hideMonsterSpeech();
}

function askConfirm(title, message) {
  return new Promise((resolve) => {
    if (!confirmDialog) { resolve(true); return; }
    $('#confirm-title').textContent = title;
    $('#confirm-message').textContent = message;
    confirmDialog.returnValue = '';
    resetConfirmGestureHold();
    const onClose = () => {
      resetConfirmGestureHold();
      const ok = confirmDialog.returnValue === 'confirm';
      confirmDialog.returnValue = '';
      resolve(ok);
    };
    confirmDialog.addEventListener('close', onClose, { once: true });
    confirmDialog.showModal();
  });
}

function resetConfirmGestureHold() {
  confirmGestureHold = { mode: '', since: 0, lastTickAt: 0 };
  const okBtn = $('#confirm-ok-btn');
  const cancelBtn = $('#confirm-cancel-btn');
  const okBar = $('#confirm-ok-bar');
  const cancelBar = $('#confirm-cancel-bar');
  if (okBtn) delete okBtn.dataset.holding;
  if (cancelBtn) delete cancelBtn.dataset.holding;
  if (okBar) okBar.style.setProperty('--hold-pct', '0%');
  if (cancelBar) cancelBar.style.setProperty('--hold-pct', '0%');
}

function handleConfirmDialogGestures(hands, now) {
  if (!confirmDialog?.open) return false;
  const hasOk = hands.some((h) => h.pose === 'pinch');
  const hasFist = !hasOk && hands.some((h) => h.pose === 'fist');
  const mode = hasOk ? 'confirm' : hasFist ? 'cancel' : '';
  if (!mode) {
    resetConfirmGestureHold();
    return true;
  }
  if (confirmGestureHold.mode !== mode) {
    resetConfirmGestureHold();
    confirmGestureHold = { mode, since: now, lastTickAt: now };
    playGestureSfx('select');
  }
  const elapsed = now - confirmGestureHold.since;
  const pct = Math.min(100, Math.round((elapsed / CONFIRM_HOLD_MS) * 100));
  const okBtn = $('#confirm-ok-btn');
  const cancelBtn = $('#confirm-cancel-btn');
  const okBar = $('#confirm-ok-bar');
  const cancelBar = $('#confirm-cancel-bar');
  if (mode === 'confirm') {
    if (okBtn) okBtn.dataset.holding = 'true';
    if (okBar) okBar.style.setProperty('--hold-pct', `${pct}%`);
  } else {
    if (cancelBtn) cancelBtn.dataset.holding = 'true';
    if (cancelBar) cancelBar.style.setProperty('--hold-pct', `${pct}%`);
  }
  if (now - confirmGestureHold.lastTickAt >= 280) {
    confirmGestureHold.lastTickAt = now;
    playGestureSfx('hold-tick', { progress: pct / 100 });
  }
  if (elapsed >= CONFIRM_HOLD_MS) {
    resetConfirmGestureHold();
    readyAt = now + 700;
    playGestureSfx(mode === 'confirm' ? 'ok' : 'back');
    confirmDialog.close(mode);
  }
  return true;
}

function showManuscriptToast(text) {
  const toast = $('#manuscript-toast');
  if (!toast) return;
  clearTimeout(manuscriptToastTimer);
  toast.textContent = text;
  toast.hidden = false;
  manuscriptToastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
}

function setManuscriptTabVisible(visible) {
  manuscriptTab.hidden = !visible;
  document.body.dataset.manuscriptTab = String(visible);
}

function setManuscriptView(mode = 'main') {
  manuscriptSubMode = mode;
  clearMenuGestureHold();
  const mainPanel = $('#manuscript-opt-main');
  const slotPanel = $('#manuscript-slot-panel');
  const hint = $('#manuscript-opt-hint');
  if (mainPanel) mainPanel.hidden = mode !== 'main';
  if (slotPanel) slotPanel.hidden = mode === 'main';
  if (hint) {
    hint.textContent = mode === 'main'
      ? '左 ☝️✌️🤟 選取 ＋ 右 🖐️ 1.5s 確認 ｜ ✊ 返回畫面'
      : '左 ☝️✌️🤟 選槽位 ＋ 右 🖐️ 1.5s 確認 ｜ ✊ 返回選項';
  }
  if (mode !== 'main') {
    $('#manuscript-slot-heading').textContent = mode === 'save' ? '選擇儲存槽位' : '選擇載入槽位';
    renderManuscriptSlots();
  }
}

function currentSaveSummary() {
  const sc = document.body.dataset.screen;
  if (sc === 'story') return `序幕 ${storyIndex + 1} / ${prologue.length} · ${prologue[storyIndex]?.title || ''}`;
  const ch = currentChapter();
  if (sc === 'fight' && battle) {
    return `${ch.room} · 戰鬥中（生命 ${Math.round(battle.playerHp)}/${battle.playerMaxHp} · 對手 ${Math.round(battle.bossHp)}/${battle.bossMaxHp}）`;
  }
  if (sc === 'corridor') return `幽暗長廊 · 前往 ${chapters[corridorTargetIndex]?.room || ''}`;
  if (sc === 'chapter-clear') return `${ch.room} · 通關準備終戰`;
  if (sc === 'redemption') return '終幕 · 契約撤回中';
  if (sc === 'archive-choice') return `${ch.room} · 實物取捨`;
  if (sc === 'reforge') return `${ch.room} · 鏡殼重鑄`;
  return `${ch.room} · ${equipment ? '戰前整備' : '等待掃描實物'}`;
}

function buildSaveSnapshot() {
  const rawScreen = document.body.dataset.screen;
  const safeScreen = ['story', 'entry', 'equipped', 'fight', 'corridor', 'archive-choice', 'reforge', 'chapter-clear', 'redemption'].includes(rawScreen)
    ? rawScreen
    : (equipment ? 'equipped' : 'entry');
  return {
    screen: safeScreen,
    summary: currentSaveSummary(),
    storyIndex,
    vnLineIndex,
    metGuide,
    hasTransformedOnce,
    chapterIndex,
    corridorTargetIndex,
    finalActive,
    archiveChoice,
    familiarArchive,
    mirrorConfession,
    demo,
    redemptionBeat: redemptionBeat || 'signature',
    onboardingCompleted,
    unlockedSpells: [...unlockedSpells],
    taughtChapters: [...taughtChapters],
    equipment: equipment ? { ...equipment } : null,
    equipmentPhoto: equipmentPhoto || '',
    artifactPhoto: artifactPhoto || '',
    artifactIsCutout: Boolean(artifactIsCutout),
    artifactShape: artifactShape ? { ...artifactShape } : null,
    records: records.map((r) => ({ ...r, uses: [...(r.uses || [])] })),
    battleState: (safeScreen === 'fight' && battle) ? battle.serialize() : null,
  };
}

function autoSave() {
  if (document.body.dataset.screen === 'title') return;
  void writeSlot(AUTO_SLOT, buildSaveSnapshot());
}

async function saveToManualSlot(slotId) {
  if (!MANUAL_SLOTS.includes(slotId)) return;
  const ok = await writeSlot(slotId, buildSaveSnapshot());
  showManuscriptToast(ok ? `已儲存至 ${SLOT_META[slotId].label}` : '儲存失敗：瀏覽器空間不足');
  renderManuscriptSlots();
}

function loadFromSlot(slotId, allowAuto = false) {
  if (!allowAuto && slotId === AUTO_SLOT) return;
  const snap = readSlot(slotId);
  if (!snap) return;
  if (manuscript.open) manuscript.close();
  hideTip();
  hideMonsterSpeech();
  hideInnerThought();
  cancelTransformSplash();
  cancelMonsterIntro();
  clearTutorialUi();
  showcaseContext = null;
  if (itemShowcase) itemShowcase.hidden = true;

  storyIndex = Number.isInteger(snap.storyIndex) ? Math.max(0, Math.min(prologue.length - 1, snap.storyIndex)) : 0;
  vnLineIndex = Number.isInteger(snap.vnLineIndex) ? Math.max(0, snap.vnLineIndex) : 0;
  metGuide = Boolean(snap.metGuide);
  hasTransformedOnce = Boolean(snap.hasTransformedOnce);
  chapterIndex = Number.isInteger(snap.chapterIndex) ? Math.max(0, Math.min(chapters.length - 1, snap.chapterIndex)) : 0;
  corridorTargetIndex = Number.isInteger(snap.corridorTargetIndex) ? Math.max(0, Math.min(chapters.length - 1, snap.corridorTargetIndex)) : Math.min(chapters.length - 1, chapterIndex + 1);
  finalActive = Boolean(snap.finalActive);
  archiveChoice = Boolean(snap.archiveChoice);
  familiarArchive = Boolean(snap.familiarArchive);
  mirrorConfession = Boolean(snap.mirrorConfession);
  demo = Boolean(snap.demo);
  onboardingCompleted = Boolean(snap.onboardingCompleted);
  unlockedSpells = Array.isArray(snap.unlockedSpells) ? snap.unlockedSpells.filter((s) => Boolean(SPELLS[s])) : [];
  taughtChapters = new Set(Array.isArray(snap.taughtChapters) ? snap.taughtChapters : []);
  equipment = snap.equipment || null;
  equipmentPhoto = snap.equipmentPhoto || '';
  artifactPhoto = snap.artifactPhoto || '';
  artifactIsCutout = Boolean(snap.artifactIsCutout);
  artifactShape = snap.artifactShape || undefined;
  records = Array.isArray(snap.records) ? snap.records.map((r) => ({ ...r, uses: [...(r.uses || [])] })) : [];
  activeRecord = records.at(-1) || null;

  loadChapter();
  showArtifact(false);
  setManuscriptTabVisible(true);
  void unlockAudioAndScore();

  if (snap.screen === 'story') {
    showVnLine(storyIndex, vnLineIndex);
  } else if (snap.screen === 'fight' && snap.battleState && equipment) {
    resumeBattleFromSnapshot(snap.battleState);
  } else if (snap.screen === 'corridor') {
    startCorridor(currentChapter());
  } else if (snap.screen === 'archive-choice') {
    showArchiveChoice();
  } else if (snap.screen === 'chapter-clear') {
    showChapterVictory();
  } else if (snap.screen === 'redemption') {
    showRedemption(snap.redemptionBeat || 'signature');
  } else if (equipment) {
    equip(false, true);
  } else {
    landing();
  }
}

function resumeBattleFromSnapshot(battleSnap) {
  resetFight();
  const chapter = currentChapter();
  battle = new Battle(equipment.effect, chapter, equipment, familiarArchive, unlockedSpells);
  battle.restore(battleSnap);
  const reflected = Boolean(chapter.secondSprite && battle.reforged);
  if (finalActive && battle.act) {
    arena.dataset.act = String(battle.actIndex + 1);
    $('#enemy-sprite').src = `/assets/${battle.act.sprite}.webp`;
    setMonsterOrigin(battle.act.origin);
    const label = $('#boss-stage');
    label.textContent = `${battle.actIndex + 1} / ${finalChapter.acts.length} · ${battle.act.title}`;
    label.hidden = false;
  } else {
    $('#enemy-sprite').src = `/assets/${reflected ? chapter.secondSprite : chapter.sprite}.webp`;
    $('#enemy-name').textContent = reflected ? chapter.secondName : chapter.enemy;
    $('#enemy-epithet').textContent = reflected ? '大頭貼認證通過' : chapter.epithet || '';
    $('.monster').dataset.reflected = String(reflected);
    setMonsterOrigin(reflected ? reflectedMonsterOrigin : chapter.origin);
  }
  const { resonant, personal, mirrorReflector } = battle.bonuses;
  arena.dataset.weakness = resonant ? 'resonant' : personal ? 'personal' : mirrorReflector ? 'mirror' : '';
  dualCombat = true;
  arena.dataset.handMode = 'dual';
  screen('fight', '');
  hideTip();
  hideMonsterSpeech();
  hideInnerThought();
  readyAt = performance.now() + 750;
  lastFrame = null;
  vitalsDirty = true;
  renderFight();
  syncCombatHud();
  positionBattleVitals(true);
  arena.focus({ preventScroll: true });
}

function renderTitleSaveGrid() {
  if (!titleSaveGrid) return;
  titleSaveGrid.replaceChildren();
  for (const { id, meta, data } of listSlots(ALL_SLOTS)) {
    const card = document.createElement('div');
    card.className = 'save-card';
    card.tabIndex = data ? 0 : -1;
    card.setAttribute('role', 'button');
    card.dataset.empty = String(!data);
    card.dataset.slotId = id;
    card.dataset.menuScope = 'title';
    card.dataset.menuPose = meta.pose;
    if (!data) card.dataset.disabled = 'true';

    const badge = document.createElement('span');
    badge.className = 'gesture-badge';
    badge.innerHTML = `<img src="${meta.icon}" alt="">${meta.badge}`;

    const title = document.createElement('strong');
    title.className = 'save-card-title';
    title.textContent = meta.label;

    card.append(badge, title);

    if (data) {
      const itemWrap = document.createElement('div');
      itemWrap.className = 'save-card-item';
      if (data.artifactPhoto) {
        const thumb = document.createElement('img');
        thumb.className = 'save-card-thumb';
        thumb.src = data.artifactPhoto;
        thumb.alt = data.equipment?.objectName || '實物';
        itemWrap.append(thumb);
      }
      const metaText = document.createElement('span');
      metaText.className = 'save-card-meta';
      metaText.textContent = data.summary || '已儲存進度';
      itemWrap.append(metaText);
      card.append(itemWrap);

      if (data.equipment?.objectName) {
        const eq = document.createElement('span');
        eq.className = 'save-card-meta';
        eq.textContent = `實物：${data.equipment.objectName}`;
        card.append(eq);
      }

      const time = document.createElement('span');
      time.className = 'save-card-time';
      time.textContent = formatSaveTime(data.savedAt);
      card.append(time);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'slot-delete-btn';
      del.textContent = '×';
      del.title = `刪除${meta.label}`;
      del.setAttribute('aria-label', `刪除${meta.label}`);
      del.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const yes = await askConfirm(`刪除${meta.label}`, `確定要刪除「${meta.label}」的存檔紀錄嗎？此動作無法復原。`);
        if (yes) {
          deleteSlot(id);
          renderTitleSaveGrid();
        }
      });
      card.append(del);

      const activate = () => loadFromSlot(id, true);
      card.addEventListener('click', activate);
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); activate(); }
      });
    } else {
      const empty = document.createElement('span');
      empty.className = 'save-card-meta';
      empty.textContent = id === AUTO_SLOT ? '尚無自動存檔' : '空白槽位';
      card.append(empty);
    }

    const bar = document.createElement('span');
    bar.className = 'gesture-hold-bar';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<i></i>';
    card.append(bar);
    titleSaveGrid.append(card);
  }
}

function renderManuscriptSlots() {
  const list = $('#manuscript-slot-list');
  if (!list) return;
  list.replaceChildren();
  const isLoad = manuscriptSubMode === 'load';
  for (const { id, meta, data } of listSlots(MANUAL_SLOTS)) {
    const row = document.createElement('div');
    row.className = 'slot-row';
    row.setAttribute('role', 'button');
    const disabled = isLoad && !data;
    row.tabIndex = disabled ? -1 : 0;
    row.dataset.empty = String(!data);
    row.dataset.slotId = id;
    row.dataset.menuScope = 'manuscript-slots';
    row.dataset.menuPose = meta.pose;
    if (disabled) row.dataset.disabled = 'true';

    const badge = document.createElement('span');
    badge.className = 'gesture-badge';
    badge.innerHTML = `<img src="${meta.icon}" alt="">${meta.badge}`;

    const label = document.createElement('strong');
    label.textContent = meta.label;

    const desc = document.createElement('small');
    desc.textContent = data
      ? `${data.summary || '已儲存'} · ${formatSaveTime(data.savedAt)}`
      : (isLoad ? '空白（無法載入）' : '空白（點選立即儲存）');

    row.append(badge, label, desc);

    if (data) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'slot-delete-btn';
      del.textContent = '×';
      del.title = `刪除${meta.label}`;
      del.setAttribute('aria-label', `刪除${meta.label}`);
      del.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const yes = await askConfirm(`刪除${meta.label}`, `確定要刪除「${meta.label}」的存檔嗎？`);
        if (yes) {
          deleteSlot(id);
          renderManuscriptSlots();
        }
      });
      row.append(del);
    }

    if (!disabled) {
      const trigger = () => {
        if (isLoad) loadFromSlot(id, false);
        else void saveToManualSlot(id);
      };
      row.addEventListener('click', trigger);
      row.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); trigger(); }
      });
    }

    const bar = document.createElement('span');
    bar.className = 'gesture-hold-bar';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<i></i>';
    row.append(bar);
    list.append(row);
  }
}

function clearMenuGestureHold() {
  if (menuGestureHold.el) {
    delete menuGestureHold.el.dataset.gestureSelected;
    const fill = menuGestureHold.el.querySelector('.gesture-hold-bar i');
    if (fill) fill.style.setProperty('--hold-pct', '0%');
  }
  menuGestureHold = { scope: '', pose: '', since: 0, el: null, latched: false, lastTickAt: 0 };
  lastMenuSelectedEl = null;
}

function handleMenuGestures(scope, now) {
  if (confirmDialog?.open) {
    clearMenuGestureHold();
    return;
  }
  const leftPose = trackedHands.left?.pose || '';
  const rightPose = trackedHands.right?.pose || '';
  const candidates = [...document.querySelectorAll(`[data-menu-scope="${scope}"]`)];
  let matched = null;
  for (const el of candidates) {
    const active = el.dataset.menuPose === leftPose && el.dataset.disabled !== 'true';
    el.dataset.gestureSelected = String(active);
    if (active) matched = el;
    else {
      const fill = el.querySelector('.gesture-hold-bar i');
      if (fill) fill.style.setProperty('--hold-pct', '0%');
    }
  }
  if (matched !== lastMenuSelectedEl) {
    lastMenuSelectedEl = matched;
    if (matched) playGestureSfx('select');
  }
  if (!matched) {
    menuGestureHold = { scope, pose: '', since: 0, el: null, latched: false, lastTickAt: 0 };
    return;
  }
  if (rightPose !== 'open') {
    const fill = matched.querySelector('.gesture-hold-bar i');
    if (fill) fill.style.setProperty('--hold-pct', '0%');
    menuGestureHold = { scope, pose: leftPose, since: 0, el: matched, latched: false, lastTickAt: 0 };
    return;
  }
  if (menuGestureHold.el !== matched || !menuGestureHold.since) {
    menuGestureHold = { scope, pose: leftPose, since: now, el: matched, latched: false, lastTickAt: now };
  }
  if (menuGestureHold.latched) return;
  const elapsed = now - menuGestureHold.since;
  const pct = Math.min(100, Math.round((elapsed / MENU_HOLD_MS) * 100));
  const fill = matched.querySelector('.gesture-hold-bar i');
  if (fill) fill.style.setProperty('--hold-pct', `${pct}%`);
  if (now - menuGestureHold.lastTickAt >= 280) {
    menuGestureHold.lastTickAt = now;
    playGestureSfx('hold-tick', { progress: pct / 100 });
  }
  if (elapsed >= MENU_HOLD_MS) {
    menuGestureHold.latched = true;
    if (fill) fill.style.setProperty('--hold-pct', '0%');
    readyAt = now + 750;
    playGestureSfx('ok');
    matched.click();
  }
}

function openManuscript(lesson = null) {
  if (manuscript.open || guide.open || document.body.dataset.screen === 'title' || document.body.dataset.screen === 'analyzing' || document.body.dataset.intro || battle?.phase === 'won') return;
  dismissSpeaker();
  pendingLesson = lesson;
  manuscript.dataset.lesson = String(Boolean(lesson));
  $('#manuscript-chapter').textContent = lesson ? `${lesson.room} · 新法術` : '專屬武器、法術與選項';
  $('#manuscript-title').textContent = lesson ? SPELLS[lesson.unlock].name : '變身手冊';
  $('#manuscript-close').textContent = '👌👌 或 ✊ 1.2s 返回畫面';
  $('#manuscript-rule').textContent = unlockedSpells.length
    ? (currentChapter().rule || currentChapter().arrival)
    : '完成掃描登記與教學後，法術與專屬武器會收錄於此。';

  const weaponBox = $('#manuscript-weapon');
  if (weaponBox) {
    if (equipment) {
      const w = matchWeaponArchetype(equipment);
      weaponBox.hidden = false;
      weaponBox.innerHTML = `<strong>${w.icon} ${w.name}</strong>（${equipment.objectName} · 親和 ${w.affinityEmoji}${w.affinityLabel}）<br><span>${w.styleName}：${w.triggerTag}</span>`;
    } else {
      weaponBox.hidden = true;
    }
  }

  const list = $('#manuscript-spells');
  list.replaceChildren();
  const visible = lesson ? [lesson.unlock] : unlockedSpells;
  for (const spell of visible) {
    const item = document.createElement('li');
    const icon = document.createElement('img');
    icon.alt = '';
    const { pose, emoji, use } = spellGestures[spell];
    showGesturePicture(icon, pose, '', 'left');
    const copy = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = `左${emoji} ${SPELLS[spell].name}`;
    copy.append(name, use);
    item.append(icon, copy);
    list.append(item);
  }
  setManuscriptView('main');
  manuscriptFistHold = { since: 0, lastTickAt: 0 };
  const fistBar = $('#manuscript-fist-bar');
  if (fistBar) fistBar.style.setProperty('--hold-pct', '0%');
  holdInput = {};
  holdWalk = false;
  embraceStartedAt = undefined;
  lastFrame = null;
  pointLock.update(null, 0);
  $('#aim-reticle').hidden = true;
  document.body.dataset.manuscriptOpen = 'true';
  audio.updateChargeHum(false);
  manuscript.showModal();
  playGestureSfx('book-open');
  duckScore();
  if (tutorialPhase === 'manuscript-open') {
    tutorialPhase = 'manuscript-close';
    $('#manuscript-close').textContent = '👌👌 或 ✊ 1.2s 收起手冊';
    updateTutorialBanner();
  }
}

function teachChapter() {
  const chapter = currentChapter();
  if (!chapter.unlock || taughtChapters.has(chapter.id)) return false;
  if (!unlockedSpells.includes(chapter.unlock)) unlockedSpells.push(chapter.unlock);
  setManuscriptTabVisible(true);
  return false;
}

function closeManuscript() {
  if (!manuscript.open || manuscript.dataset.closing === 'true') return;
  clearMenuGestureHold();
  manuscriptFistHold = { since: 0, lastTickAt: 0 };
  const fistBar = $('#manuscript-fist-bar');
  if (fistBar) fistBar.style.setProperty('--hold-pct', '0%');
  playGestureSfx('book-close');
  if (!manuscript.animate || reducedMotionQuery?.matches) {
    manuscript.close();
    return;
  }
  manuscript.dataset.closing = 'true';
  const rect = manuscript.getBoundingClientRect();
  const tab = manuscriptTab.getBoundingClientRect();
  const dx = tab.left + tab.width / 2 - rect.left - rect.width / 2;
  const dy = tab.top + tab.height / 2 - rect.top - rect.height / 2;
  const movement = manuscript.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${dx}px, ${dy}px) scale(.09)`, opacity: .2 },
  ], { duration: 300, easing: 'cubic-bezier(.42,0,.7,.9)', fill: 'forwards' });
  void movement.finished.then(() => {
    if (manuscript.open) manuscript.close();
    movement.cancel();
  }, () => { if (manuscript.open) manuscript.close(); });
}

function triggerSceneVeil(direction = 'center') {
  if (!sceneVeil) return;
  sceneVeil.dataset.direction = direction;
  sceneVeil.classList.remove('active');
  void sceneVeil.offsetWidth;
  sceneVeil.classList.add('active');
}

function frameSource(key, side) {
  return `/assets/scene-frames/${sceneFrames[key]}-${side}.webp`;
}

function videoSource(key) {
  return `/assets/scene-frames/${sceneFrames[key]}.mp4`;
}

function stopFourthWallEgg() {
  clearTimeout(endingEggTimer);
  clearTimeout(endingVanishTimer);
  if (audio.activeVoice && audio.lastVoiceKey === 'kyubey-egg') stopVoice();
  if (!fourthWallEgg) return;
  delete fourthWallEgg.dataset.vanishing;
  fourthWallEgg.hidden = true;
}

function triggerFourthWallEgg() {
  if (!fourthWallEgg || document.body.dataset.screen !== 'ending') return;
  clearTimeout(endingVanishTimer);
  delete fourthWallEgg.dataset.vanishing;
  fourthWallEgg.hidden = false;
  playSound('echo', .36);
  audio.lastVoiceKey = 'kyubey-egg';
  playVoice('kyubey-egg', .96);
  endingVanishTimer = setTimeout(() => {
    if (!fourthWallEgg || fourthWallEgg.hidden) return;
    fourthWallEgg.dataset.vanishing = 'true';
    setTimeout(() => {
      if (fourthWallEgg.dataset.vanishing === 'true') {
        fourthWallEgg.hidden = true;
        delete fourthWallEgg.dataset.vanishing;
      }
    }, 600);
  }, 12500);
}

function scheduleFourthWallEgg() {
  stopFourthWallEgg();
  endingEggTimer = setTimeout(triggerFourthWallEgg, 2500);
}

function stopStills(layer) {
  clearTimeout(stillTimers.get(layer));
  stillTimers.delete(layer);
  const meta = stillMeta.get(layer) || { token: 0 };
  meta.token++;
  stillMeta.set(layer, meta);
  const clip = layer.querySelector('video.still-video');
  if (clip) {
    clip.onended = null;
    clip.onerror = null;
    clip.oncanplay = null;
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    clip.hidden = true;
    delete clip.dataset.fading;
  }
  delete layer.dataset.frame;
  layer.hidden = true;
  if (layer === arenaStills) delete arena.dataset.stills;
}

function playStills(layer, key, onComplete, duration = 2100) {
  stopStills(layer);
  const stem = sceneFrames[key];
  if (!stem) return false;
  const meta = stillMeta.get(layer) || { token: 0 };
  const token = ++meta.token;
  stillMeta.set(layer, meta);

  layer.children[0].src = frameSource(key, 'start');
  layer.children[1].src = frameSource(key, 'end');
  layer.hidden = false;
  if (layer === arenaStills) arena.dataset.stills = 'active';
  const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  layer.dataset.frame = reduced ? 'end' : 'start';

  let finished = false;
  const finish = () => {
    if (finished || (stillMeta.get(layer)?.token !== token)) return;
    finished = true;
    stopStills(layer);
    onComplete?.();
  };

  const clip = layer.querySelector('video.still-video');
  if (clip && !reduced && availableSceneVideos.has(stem)) {
    const src = videoSource(key);
    clip.hidden = false;
    clip.muted = true;
    delete clip.dataset.fading;
    let readyTimer;
    const armVideo = () => {
      if (finished || stillMeta.get(layer)?.token !== token) return;
      clearTimeout(readyTimer);
      clearTimeout(stillTimers.get(layer));
      const clipMs = Number.isFinite(clip.duration) && clip.duration > 0.5
        ? Math.min(Math.max(4800, duration + 1600), Math.round(clip.duration * 1000) + 320)
        : Math.max(3600, duration + 1400);
      stillTimers.set(layer, setTimeout(finish, clipMs));
      void clip.play()?.catch?.(() => {
        if (finished || stillMeta.get(layer)?.token !== token) return;
        clip.hidden = true;
        layer.dataset.frame = 'end';
        stillTimers.set(layer, setTimeout(finish, 1400));
      });
    };
    clip.onended = () => {
      layer.dataset.frame = 'end';
      finish();
    };
    clip.onerror = () => {
      if (finished || stillMeta.get(layer)?.token !== token) return;
      clearTimeout(readyTimer);
      clip.hidden = true;
      layer.dataset.frame = 'end';
      stillTimers.set(layer, setTimeout(finish, 1200));
    };
    if (!clip.getAttribute('src') || clip.getAttribute('src') !== src) {
      clip.oncanplay = () => {
        clip.oncanplay = null;
        armVideo();
      };
      clip.src = src;
      clip.load();
      readyTimer = setTimeout(armVideo, 850);
    } else {
      clip.currentTime = 0;
      if (clip.readyState >= 2) armVideo();
      else {
        clip.oncanplay = () => {
          clip.oncanplay = null;
          armVideo();
        };
        readyTimer = setTimeout(armVideo, 850);
      }
    }
    return true;
  }

  if (reduced) stillTimers.set(layer, setTimeout(finish, 900));
  else stillTimers.set(layer, setTimeout(() => {
    layer.dataset.frame = 'end';
    stillTimers.set(layer, setTimeout(finish, duration - 630));
  }, 630));
  return true;
}

function finishTransformSplash() {
  if (!transformSplash || transformSplash.hidden) return;
  const done = transformPending;
  transformPending = null;
  stopStills(transformStills);
  transformSplash.hidden = true;
  done?.();
}

function cancelTransformSplash() {
  transformPending = null;
  if (transformStills) stopStills(transformStills);
  if (transformSplash) transformSplash.hidden = true;
}

function playTransformSplash(objectName, onDone) {
  if (!transformSplash || !transformStills) {
    onDone?.();
    return;
  }
  cancelTransformSplash();
  transformPending = onDone;
  $('#transform-sub').textContent = `手上「${objectName}」正在強制轉換為臨時魔法杖……`;
  transformSplash.hidden = false;
  playSound('forge', .62);
  playStills(transformStills, 'fullbodyTransform', finishTransformSplash, 5200);
}

function hideBossShowcase(immediate = false) {
  if (!bossIntroSplash) return;
  if (immediate || bossIntroSplash.hidden) {
    bossIntroSplash.hidden = true;
    delete bossIntroSplash.dataset.closing;
    return;
  }
  bossIntroSplash.dataset.closing = 'true';
  const token = bossIntroToken;
  setTimeout(() => {
    if (token !== bossIntroToken) return;
    bossIntroSplash.hidden = true;
    delete bossIntroSplash.dataset.closing;
  }, 460);
}

function cancelMonsterIntro() {
  bossIntroToken++;
  clearTimeout(bossIntroTimer);
  bossIntroPending = null;
  mirrorTear.hidden = true;
  delete document.body.dataset.intro;
  arenaIntroLock = false;
  stopStills(arenaStills);
  hideBossShowcase(true);
}

function finishMonsterIntro(token, onComplete) {
  if (token !== bossIntroToken) return;
  clearTimeout(bossIntroTimer);
  bossIntroPending = null;
  mirrorTear.hidden = true;
  delete document.body.dataset.intro;
  arenaIntroLock = false;
  hideBossShowcase(false);
  lastFrame = null;
  readyAt = Math.max(readyAt, performance.now() + 330);
  onComplete?.();
}

function showBossShowcase(config, token) {
  if (token !== bossIntroToken || !bossIntroSplash) {
    finishMonsterIntro(token, config.onComplete);
    return;
  }
  const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  document.body.dataset.intro = 'showcase';
  arenaIntroLock = true;
  $('#boss-intro-sprite').src = `/assets/${config.sprite}.webp`;
  $('#boss-intro-order').textContent = config.orderLabel || config.room || '';
  $('#boss-intro-name').textContent = config.enemyName || '';
  $('#boss-intro-epithet').textContent = config.epithet || '';
  bossIntroSplash.style.setProperty('--boss-glow', config.glowColor || '#efbd73');
  delete bossIntroSplash.dataset.closing;
  bossIntroSplash.hidden = false;
  playSound(config.frames ? 'reforge' : 'echo', .46);
  const holdMs = reduced ? 1350 : (config.durationMs || 2250);
  bossIntroPending = { phase: 'showcase', token, config };
  clearTimeout(bossIntroTimer);
  bossIntroTimer = setTimeout(advanceMonsterIntro, holdMs);
}

function startMonsterIntro(config) {
  cancelMonsterIntro();
  const token = ++bossIntroToken;
  hideTip();
  dismissSpeaker();
  showBossShowcase(config, token);
}

function playBossArrival(config, token) {
  if (token !== bossIntroToken) return;
  mirrorTear.hidden = true;
  const done = () => finishMonsterIntro(token, config.onComplete);
  if (!config.frames) {
    document.body.dataset.intro = 'sprite';
    bossIntroPending = { phase: 'sprite', token, config };
    triggerMonsterEmerge();
    if (config.sprite === finalChapter.acts.at(-1).sprite) playSound('doll-snap', .74);
    bossIntroTimer = setTimeout(done, 790);
    return;
  }
  document.body.dataset.intro = 'stills';
  arenaIntroLock = true;
  bossIntroPending = { phase: 'stills', token, config };
  if (config.frames === 'tutorialIntro') playSound('papers', .68);
  else if (config.frames === 'mirrorShatter') playSound('glass', .76);
  else if (config.frames === 'kyubeyAwake') playSound('doll-snap', .74);
  if (!playStills(arenaStills, config.frames, done)) done();
}

function advanceMonsterIntro() {
  if (!bossIntroPending) return false;
  const { phase, token, config } = bossIntroPending;
  clearTimeout(bossIntroTimer);
  if (phase === 'stills' || phase === 'sprite') {
    stopStills(arenaStills);
    finishMonsterIntro(token, config.onComplete);
  } else if (phase === 'tear') {
    playBossArrival(config, token);
  } else {
    hideBossShowcase(true);
    if (config.screenTear && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      document.body.dataset.intro = 'tear';
      bossIntroPending = { phase: 'tear', token, config };
      mirrorTear.hidden = false;
      playSound('glass', .78);
      bossIntroTimer = setTimeout(() => playBossArrival(config, token), 950);
    } else playBossArrival(config, token);
  }
  return true;
}



function triggerMonsterEmerge() {
  const monster = $('.monster');
  if (!monster) return;
  monster.classList.remove('monster-emerging', 'monster-shaken');
  void monster.offsetWidth;
  monster.classList.add('monster-emerging');
}

function triggerMonsterShaken() {
  const monster = $('.monster');
  if (!monster) return;
  monster.classList.remove('monster-shaken');
  void monster.offsetWidth;
  monster.classList.add('monster-shaken');
}

function showMonsterSpeech({ text, tone = 'eerie', clueHint = '', onDismiss = null }) {
  if (!monsterSpeech || !text || document.body.dataset.intro) return;
  const toneLabels = { eerie: '低語', shaken: '動搖', defiant: '警戒', revealing: '真相', farewell: '遺言' };
  monsterSpeechDone = onDismiss;
  monsterSpeech.hidden = false;
  monsterSpeech.dataset.tone = tone;
  $('#monster-speech-name').textContent = $('#enemy-name').textContent || currentChapter().enemy;
  $('#monster-speech-tag').textContent = toneLabels[tone] || '低語';
  $('#monster-speech-text').textContent = text;
  const clueEl = $('#monster-speech-clue');
  clueEl.hidden = !clueHint;
  clueEl.textContent = clueHint ? `線索：${clueHint}` : '';
  focusSpeaker('monster', text.length + clueHint.length);
}

function afterImpact(fx, priority, action) {
  if (pendingImpact?.priority >= priority) return;
  const spell = /^(?:cast|interrupt)-(.+)$/.exec(fx)?.[1];
  pendingImpact = { battle, priority, action, due: animationClock + (spellTravelMs[spell] || 0) + 500 };
}

function flushImpact() {
  if (!pendingImpact || animationClock < pendingImpact.due || game.dataset.speaker) return;
  const event = pendingImpact;
  pendingImpact = undefined;
  if (event.battle === battle && document.body.dataset.screen === 'fight') event.action();
}

function showInnerThought(text, durationMs = 5600) {
  if (!innerThought || !text) return;
  // Keep active combat completely silent (pre/post-battle only)
  if (['title', 'story', 'ending', 'scan', 'analyzing', 'showcase', 'fight'].includes(document.body.dataset.screen)) return;
  clearTimeout(thoughtTimer);
  $('#thought-text').textContent = text;
  innerThought.hidden = false;
  innerThought.style.animation = 'none';
  void innerThought.offsetWidth;
  innerThought.style.animation = '';
  if (durationMs > 0) {
    thoughtTimer = setTimeout(hideInnerThought, durationMs);
  }
}

function hideInnerThought() {
  clearTimeout(thoughtTimer);
  if (innerThought) innerThought.hidden = true;
}

function hideMonsterSpeech() {
  const done = monsterSpeechDone;
  monsterSpeechDone = null;
  stopVoice();
  if (monsterSpeech) monsterSpeech.hidden = true;
  clearSpeaker('monster');
  done?.();
}

async function requestMonsterReaction({ trigger = 'opening', question = '', weaknessHit = false, weaknessReason = '' } = {}) {
  if (finalActive || document.body.dataset.intro || battle?.phase === 'won') return null;
  if (trigger !== 'chat' && game.dataset.speaker) return null;
  const now = performance.now();
  if (trigger === 'counter' && now - lastMonsterReaction < 15000) return null;
  lastMonsterReaction = now;
  const chapter = currentChapter();
  const token = ++monsterSpeechToken;
  const fallbackText = weaknessHit ? chapter.weaknessReply : chapter.openingLine;
  if (trigger === 'opening' || weaknessHit) {
    if (trigger === 'opening') playVoice(`${chapter.id}-open`);
    showMonsterSpeech({
      text: fallbackText,
      tone: weaknessHit ? 'shaken' : 'eerie',
      clueHint: weaknessHit ? '這件日常實物剛好戳中牠的破綻' : '',
    });
  }
  if (!vision || (trigger !== 'chat' && Date.now() < monsterAiCooldownUntil)) return null;

  try {
    const response = await fetch('/api/monster-dialogue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        chapterId: chapter.id,
        room: chapter.room,
        enemy: chapter.enemy,
        trigger,
        question,
        objectName: equipment?.objectName || '',
        material: equipment?.material || '',
        effect: equipment?.effect || '',
        weaknessHit,
        weaknessReason,
        round: battle?.round || 1,
        bossSealsLeft: battle ? Math.max(0, Math.ceil((battle.bossHp / battle.bossMaxHp) * chapter.seals)) : chapter.seals,
      }),
    });
    if (!response.ok) {
      if (response.status >= 500 || response.status === 402 || response.status === 429) {
        monsterAiCooldownUntil = Date.now() + 90_000;
      }
      return null;
    }
    const result = await response.json();
    if (trigger !== 'chat' && (token !== monsterSpeechToken || game.dataset.speaker !== 'monster')) return result;
    if (trigger === 'opening' && result?.clueHint) {
      const clue = $('#monster-speech-clue');
      clue.hidden = false;
      clue.textContent = `線索：${result.clueHint}`;
    } else if (trigger !== 'opening' && result?.speech) {
      if (['story', 'ending', 'scan', 'analyzing'].includes(document.body.dataset.screen) && trigger !== 'chat') return result;
      showMonsterSpeech({
        text: result.speech,
        tone: result.tone || (weaknessHit ? 'shaken' : 'eerie'),
        clueHint: result.clueHint || '',
      });
    }
    return result;
  } catch {
    return null;
  }
}

function screen(name, markup) {
  const changed = document.body.dataset.screen !== name;
  document.body.dataset.screen = name;
  if (name !== 'fight') mirrorContacts.hidden = true;
  if (changed) {
    stopVoice();
    audio.updateChargeHum(false);
    monsterSpeechDone = null;
    dismissSpeaker();
    pendingImpact = undefined;
    battleDeparture = undefined;
    gestureNavState = { key: '', since: 0 };
    readyAt = Math.max(readyAt, performance.now() + 750);
  }
  if (name !== 'equipped') cancelTransformSplash();
  if (name !== 'redemption') {
    delete document.body.dataset.redemption;
    embraceHint.hidden = true;
    if (name !== 'story') stopStills(storyStills);
  }
  if (changed) {
    lastReflectionSample = undefined;
    handReflection.hidden = true;
  }
  if (name !== 'fight' && !(name === 'equipped' && finalActive)) cancelMonsterIntro();
  returnProof.hidden = name !== 'redemption' || redemptionBeat !== 'return';
  if (name !== 'ending') {
    delete document.body.dataset.ending;
    stopFourthWallEgg();
  }
  storyScene.hidden = !['title', 'story', 'redemption', 'ending'].includes(name);
  if (titleCover) titleCover.hidden = name !== 'title';
  if (analyzingVeil) analyzingVeil.hidden = name !== 'analyzing';
  if (name === 'title' || name === 'analyzing' || name === 'fight' || name === 'showcase') {
    closeVnSession(true);
  }
  if (vnStage) vnStage.hidden = name !== 'story' && !vnSession;
  if (itemShowcase) itemShowcase.hidden = name !== 'showcase';
  if (laptopPopup) {
    const line = prologue[storyIndex]?.lines?.[vnLineIndex];
    laptopPopup.hidden = !(name === 'story' && Boolean(line?.popup));
  }
  $('#story-caption').hidden = name !== 'redemption';
  $('#guide-open').hidden = !canTalkToGuide();
  setManuscriptTabVisible(name !== 'title' && name !== 'ending' && name !== 'analyzing');
  if (['title', 'story', 'redemption', 'ending', 'scan', 'analyzing', 'showcase', 'chapter-clear'].includes(name)) {
    hideMonsterSpeech();
    hideInnerThought();
  }
  if (name !== 'fight') {
    $('#aim-reticle').hidden = true;
    if (lightningLanes) lightningLanes.hidden = true;
    if (phase2Banner) phase2Banner.hidden = true;
    delete document.body.dataset.guard;
    delete document.body.dataset.fx;
    delete document.body.dataset.arenaReady;
    delete arena.dataset.bossLane;
    delete arena.dataset.attackKind;
  }
  ledger.hidden = name !== 'ending';
  if (battleVitalsDock) battleVitalsDock.hidden = name !== 'fight';
  if (skillStrip) skillStrip.hidden = name !== 'fight';
  panel.hidden = ['fight', 'title', 'story', 'showcase', 'analyzing'].includes(name) || Boolean(vnSession);
  panel.innerHTML = markup;
  vitalsDirty = true;
  refreshCachedHandPositions();
  updateGestureHint();
  if (name !== 'fight') $('#battle-status').textContent = '';
  if (name !== 'fight') audio.setPhase(name);
  updateScore();
  duckScore();
}

function setTracking(label) {
  const status = $('#tracking');
  if (status.textContent !== label) status.textContent = label;
}

function revealTip(title, text, detail = '', persistent = false, centered = false, mood = 'calm') {
  if (!canTalkToGuide()) return;
  if (document.body.dataset.screen === 'analyzing' || document.body.dataset.screen === 'fight') return;
  // Unify all in-game Kyubey dialogue into the same bottom VN dialog stage!
  const lines = [{ kind: 'kyubey', mood, text: [text, detail].filter(Boolean).join(' ') }];
  startVnSession({
    title: title || 'Q 比',
    lines,
    allowSkip: false,
    finalLabel: '👌 繼續',
  });
}

function hideTip() {
  const tip = $('#guide-tip');
  if (tip) {
    tip.hidden = true;
    tip.dataset.center = 'false';
    delete tip.dataset.reflection;
  }
  clearSpeaker('guide');
}

function coach(text) {
  // Active combat stays completely silent — no mid-fight popups or pauses
  if (document.body.dataset.screen === 'fight') return;
  const time = performance.now();
  if (time - lastCoaching < 4400) return;
  lastCoaching = time;
  revealTip('看清楚牠的破綻', text);
}

function guideContext() {
  return {
    phase: battle?.phase || document.body.dataset.screen,
    room: currentChapter().room,
    enemy: currentChapter().enemy,
    object: equipment?.objectName,
    observation: equipment?.observation,
    effect: equipment?.effect,
    confession: mirrorConfession,
    handMode: dualCombat ? '雙手' : '單手',
    spells: unlockedSpells,
  };
}

function guideHint() {
  if (finalActive && document.body.dataset.screen === 'ending') return '契約雖然撤回了，但早八鬧鐘一樣會響喔。祝你順利趕上點名。';
  if (document.body.dataset.screen === 'chapter-clear') return currentChapter().clue;
  if (battle?.phase === 'echo' || dodgePhases.includes(battle?.phase)) return currentChapter().arrival;
  if (battle?.phase === 'reforge') return '把物品翻面拿近一點給鏡頭看看，也順便幫臨時魔杖換個角度充能喔。';
  if (!equipment) return '隨手拿一件桌上的日常用品進來，我會負責幫它登記成臨時魔杖。';
  return `${currentChapter().rule || currentChapter().arrival} 雙手捏合可以隨時翻開變身手冊。`;
}

function appendDialogue(speaker, text) {
  const row = document.createElement('p');
  row.className = speaker === '你' ? 'line-user' : 'line-guide';
  const label = document.createElement('strong');
  label.textContent = speaker;
  const message = document.createElement('span');
  message.textContent = text;
  row.append(label, message);
  $('#conversation').append(row);
  $('#conversation').scrollTop = $('#conversation').scrollHeight;
}

function chapterBaseBossHp(chapter = currentChapter()) {
  if (chapter.acts) return chapter.acts[0].maxHp;
  if (chapter.maxHp) return chapter.maxHp;
  if (chapter.id === 'archive') return 280;
  if (chapter.id === 'mirror') return 240;
  return 180;
}

function setHealth(health, bossHealth) {
  const chapter = currentChapter();
  const pMax = battle?.playerMaxHp ?? 100;
  const pHp = Math.max(0, Math.round(health ?? battle?.playerHp ?? pMax));
  const previousActVisible = battle?.phase === 'transfigure' && Number(arena.dataset.act) === battle.actIndex;
  const bMax = previousActVisible ? chapter.acts[battle.actIndex - 1].maxHp : battle?.bossMaxHp ?? chapterBaseBossHp(chapter);
  const bHp = previousActVisible ? 0 : Math.max(0, Math.round(bossHealth ?? battle?.bossHp ?? bMax));

  const bossBar = $('#boss-hp-bar');
  const bossText = $('#boss-hp-text');
  if (bossBar) bossBar.style.width = `${Math.max(0, Math.min(100, (bHp / bMax) * 100)).toFixed(1)}%`;
  if (bossText) bossText.textContent = `${bHp} / ${bMax}`;

  const playerBar = $('#player-hp-bar');
  const playerText = $('#player-hp-text');
  if (playerBar) playerBar.style.width = `${Math.max(0, Math.min(100, (pHp / pMax) * 100)).toFixed(1)}%`;
  if (playerText) playerText.textContent = `${pHp} / ${pMax}`;

  const seals = $('#boss-seals');
  const remaining = bHp <= 0 ? 0 : Math.ceil((bHp / bMax) * chapter.seals);
  const perSeal = bMax / chapter.seals;
  seals.setAttribute('aria-label', `${chapter.enemy} 結界值 ${bHp} / ${bMax}`);
  [...seals.children].forEach((seal, index) => {
    seal.hidden = index >= chapter.seals;
    seal.classList.toggle('spent', index >= remaining);
    seal.classList.toggle('cracked', index === remaining - 1 && bHp < bMax && (bHp % perSeal !== 0 || bHp < perSeal * remaining));
  });

  const hearts = $('#hearts');
  const heartCount = pHp <= 0 ? 0 : Math.ceil((pHp / pMax) * 3);
  hearts.setAttribute('aria-label', `生命 ${pHp} / ${pMax}`);
  [...hearts.children].forEach((heart, index) => heart.classList.toggle('spent', index >= heartCount));
}

function refreshCachedHandPositions() {
  const arenaRect = arena.getBoundingClientRect();
  if (!arenaRect.width || !arenaRect.height) return;
  const lRect = $('.hand-left')?.getBoundingClientRect();
  const rRect = $('.hand-right')?.getBoundingClientRect();
  cachedHandPos = {
    leftPos: lRect && lRect.width
      ? [(lRect.left - arenaRect.left + lRect.width * 0.48) / arenaRect.width, (lRect.top - arenaRect.top + lRect.height * 0.34) / arenaRect.height]
      : [0.22, 0.74],
    rightPos: rRect && rRect.width
      ? [(rRect.left - arenaRect.left + rRect.width * 0.48) / arenaRect.width, (rRect.top - arenaRect.top + rRect.height * 0.34) / arenaRect.height]
      : [0.78, 0.74],
  };
}

function getHandCanvasPositions() {
  return cachedHandPos;
}

function applyHandVisuals() {
  const scene = document.body.dataset.screen;
  const inFight = Boolean(battle && scene === 'fight');
  const left = trackedHands.left;
  const right = trackedHands.right;

  let leftPose = left?.pose || 'rest';
  if (holdInput.guard) leftPose = 'fist';
  else if (unlockedSpells.some((spell) => holdInput[spell])) leftPose = spellGestures[unlockedSpells.find((spell) => holdInput[spell])].pose;
  else if (inFight && !left) {
    if (spellGestures[battle.chargeElement]) leftPose = spellGestures[battle.chargeElement].pose;
    else if (battle.guarding) leftPose = 'fist';
  }

  let rightPose = right?.pose || 'rest';
  const fx = arena.dataset.fx || '';
  if (fx.startsWith('cast-') || fx.startsWith('interrupt-') || fx === 'reflect' || fx === 'strike') {
    rightPose = 'open';
  } else if (!right) {
    if (holdInput.guard || (inFight && battle.guarding)) rightPose = 'fist';
    else if (inFight && dodgePhases.includes(battle.phase)) rightPose = 'point';
  }
  if (scene === 'redemption' && redemptionBeat === 'invite' && reflectionSyncAt !== undefined) {
    leftPose = rightPose = 'open';
  }

  const leftEl = $('.hand-left');
  const rightEl = $('.hand-right');
  const leftImg = $('#hand-left-sprite');
  const rightImg = $('#hand-right-sprite');
  if (leftEl) leftEl.dataset.pose = leftPose;
  if (rightEl) rightEl.dataset.pose = rightPose;
  const nextLeftSrc = HAND_SPRITES.left[leftPose] || HAND_SPRITES.left.rest;
  const nextRightSrc = HAND_SPRITES.right[rightPose] || HAND_SPRITES.right.rest;
  if (leftImg && leftImg.dataset.sprite !== nextLeftSrc) {
    leftImg.dataset.sprite = nextLeftSrc;
    leftImg.src = nextLeftSrc;
  }
  if (rightImg && rightImg.dataset.sprite !== nextRightSrc) {
    rightImg.dataset.sprite = nextRightSrc;
    rightImg.src = nextRightSrc;
  }
}

function renderSkillStrip() {
  if (!skillStrip || document.body.dataset.screen !== 'fight' || !battle) return;
  const weaponEl = $('#skill-strip-weapon');
  const listEl = $('#skill-strip-list');
  const itemEl = $('#skill-strip-item');
  const w = battle.weapon;
  if (weaponEl) {
    if (w) {
      weaponEl.hidden = false;
      weaponEl.textContent = `${w.icon} ${w.name} · ${w.styleName}`;
    } else {
      weaponEl.hidden = true;
    }
  }
  const key = `${unlockedSpells.join(',')}|${battle.chargeElement}|${battle.immunity || ''}|${battle.weakness || ''}|${w?.affinity || ''}`;
  if (listEl && listEl.dataset.key !== key) {
    listEl.dataset.key = key;
    listEl.replaceChildren();
    for (const spellId of unlockedSpells) {
      const spec = SPELLS[spellId];
      if (!spec) continue;
      const chip = document.createElement('span');
      chip.className = 'skill-chip';
      chip.dataset.spell = spellId;
      chip.dataset.active = String(battle.chargeElement === spellId && !battle.guarding);
      chip.dataset.immune = String(battle.immunity === spellId);
      chip.dataset.weakness = String(battle.weakness === spellId && battle.immunity !== spellId);
      chip.dataset.affinity = String(w?.affinity === spellId);
      chip.innerHTML = `${spec.emoji} ${spec.name.slice(0, 2)}<small>${spec.shortTag}</small>`;
      listEl.append(chip);
    }
  }
  const guardCore = skillStrip.querySelector('[data-core="guard"]');
  if (guardCore) guardCore.dataset.active = String(Boolean(battle.guarding || battle.shieldMs > 0));
  const castCore = skillStrip.querySelector('[data-core="cast"]');
  if (castCore) castCore.dataset.active = String(Boolean(battle.interruptReady || battle.aimingLightning));
  if (itemEl) {
    const uses = battle.itemUses ?? 0;
    itemEl.textContent = battle.tactic?.original ? '右👌 原件' : `右👌 實物×${uses}`;
    itemEl.dataset.active = String(Boolean(battle.canUseItem && battle.tactic));
  }
}

function triggerPhase2Banner(text) {
  if (!phase2Banner) return;
  const label = $('#phase2-banner-text');
  if (label) label.textContent = text || '敵方攻勢全面升級！';
  phase2Banner.hidden = false;
  phase2Banner.style.animation = 'none';
  void phase2Banner.offsetWidth;
  phase2Banner.style.animation = '';
  playGestureSfx('phase2');
  setTimeout(() => {
    if (phase2Banner) phase2Banner.hidden = true;
  }, 2200);
}

function syncCombatHud() {
  const chargeHud = $('#charge-hud');
  const chargeLabel = $('#charge-label');
  const chargeBar = $('#charge-bar');
  const thresholdMark = $('#charge-threshold-mark');
  const itemPill = $('#charge-item-pill');
  const windupBar = $('#boss-windup-bar');
  const windupLabel = $('#boss-windup-label');
  const phaseBadge = $('#boss-phase-badge');
  const playerBuffs = $('#player-buffs');
  const enemyDebuffs = $('#enemy-debuffs');
  const leftHand = $('.hand-left');
  const scene = document.body.dataset.screen;
  const active = Boolean(battle && scene === 'fight');
  const showAmbient = ['entry', 'equipped', 'fight', 'result', 'reforge', 'archive-choice', 'chapter-clear', 'corridor'].includes(scene);
  const { leftPos, rightPos } = getHandCanvasPositions();

  applyHandVisuals();

  if (!active) {
    audio.updateChargeHum(false);
    battleEffects.setChargeState({
      element: 'none',
      charge: 0,
      interruptReady: false,
      guarding: false,
      shieldMs: 0,
      ambient: showAmbient,
      itemColor: equipment?.dominantColor || '#9ad8cc',
      leftPos,
      rightPos,
    });
    if (leftHand) leftHand.dataset.charging = 'none';
    if (chargeHud) {
      chargeHud.dataset.element = 'none';
      chargeHud.dataset.ready = 'false';
    }
    if (chargeBar) chargeBar.style.width = '0%';
    if (chargeLabel) chargeLabel.textContent = scene === 'corridor' ? '🖐️ 左右揮掌前進' : '左✊ 防禦';
    if (phaseBadge) phaseBadge.hidden = true;
    if (scene !== 'corridor') {
      if (windupLabel) windupLabel.textContent = '敵方觀察中';
      if (windupBar) windupBar.style.width = '0%';
    }
    prevChargeElement = 'none';
    prevInterruptReady = false;
    prevGuarding = true;
    return;
  }

  const { chargeElement, charge, interruptReady, guarding, shieldMs, bossChargeProgress, itemUses, phase, playerHp, bossHp } = battle;
  audio.updateChargeHum(charge > 0.03 && !guarding && !game.dataset.speaker && !vnSession && !arenaIntroLock && transformSplash?.hidden !== false, chargeElement, charge, interruptReady);

  // Combat gesture audio feedback on clean transitions
  if (chargeElement !== prevChargeElement && SPELLS[chargeElement]) {
    playGestureSfx(`charge-${chargeElement}`);
  }
  if (interruptReady && !prevInterruptReady) {
    playGestureSfx('charge-ready');
  }
  if (guarding && !prevGuarding) {
    playGestureSfx('guard-raise');
  }
  prevChargeElement = chargeElement;
  prevInterruptReady = interruptReady;
  prevGuarding = guarding;

  if (battle.phase2JustTriggered) {
    battle.phase2JustTriggered = false;
    triggerPhase2Banner(currentChapter().phase2Banner || '敵方進入二階段！');
  }

  battleEffects.setChargeState({
    element: chargeElement,
    charge,
    interruptReady,
    guarding,
    shieldMs,
    ambient: true,
    itemColor: equipment?.dominantColor || '#9ad8cc',
    leftPos,
    rightPos,
  });
  if (leftHand) leftHand.dataset.charging = charge > 0.02 ? chargeElement : 'none';
  setHealth(playerHp, bossHp);
  syncGuard();
  renderSkillStrip();

  // Boss lane & Phase 2 indicator
  arena.dataset.bossLane = battle.bossLane || 'center';
  arena.dataset.attackKind = battle.attackKind || 'normal';
  if (phaseBadge) phaseBadge.hidden = !battle.phase2;

  // Lightning aiming overlay
  if (lightningLanes) {
    const showLanes = Boolean(battle.aimingLightning);
    lightningLanes.hidden = !showLanes;
    if (showLanes) {
      for (const btn of lightningLanes.querySelectorAll('.lane-beacon')) {
        const lane = btn.dataset.lane;
        const isWeak = lane === battle.bossLane;
        btn.dataset.weak = String(isWeak);
        btn.dataset.hovered = String(lane === lightningAimHover.lane);
        const tag = btn.querySelector('.lane-weak-tag');
        if (tag) tag.hidden = !isWeak;
      }
    }
  }

  const pct = Math.round(charge * 100);
  if (chargeHud) {
    chargeHud.dataset.element = chargeElement;
    chargeHud.dataset.ready = String(interruptReady);
  }
  if (chargeBar) chargeBar.style.width = `${pct}%`;
  if (thresholdMark) {
    const th = SPELLS[chargeElement] ? Math.round(battle.interruptThresholdFor(chargeElement) * 100) : 68;
    thresholdMark.style.setProperty('--threshold', `${th}%`);
  }
  if (chargeLabel) {
    if (battle.aimingLightning) {
      chargeLabel.textContent = '⚡ 瞬雷鎖定！右 👉／👈／☝️ 選擇落雷方位';
    } else if (guarding) {
      chargeLabel.textContent = dodgePhases.includes(phase) ? '⚠️ 抓擊穿透護盾！右 👉／👈 閃避' : '🛡️ 左✊ 防禦（抓準時機完美格擋）';
    } else if (SPELLS[chargeElement]) {
      const spec = SPELLS[chargeElement];
      const thPct = Math.round(battle.interruptThresholdFor(chargeElement) * 100);
      chargeLabel.textContent = interruptReady
        ? `${spec.emoji} ${spec.name} ${pct}% · ${spec.requiresAim ? '右🖐️ 鎖定方位！' : '右🖐️ 破招！'}`
        : `${spec.emoji} ${spec.name} ${pct}%（${thPct}% 破招）`;
    } else {
      chargeLabel.textContent = '左選法術蓄力 ｜ 左✊ 防禦';
    }
  }

  if (itemPill) {
    const uses = itemUses ?? 0;
    const tactic = battle.tactic;
    itemPill.textContent = tactic?.original ? '右👌 原件' : `右👌 ×${uses}`;
    itemPill.dataset.ready = String(Boolean(battle.canUseItem && tactic));
  }

  if (playerBuffs) {
    const tags = [
      battle.shieldMs > 0 && '🛡️護盾',
      battle.chargeElement === 'stone' && battle.charge >= 0.12 && '🗿霸體',
      battle.stoneCounterReady && '💥石反震',
      battle.counterBoostMs > 0 && '✨反擊增傷',
      battle.comboCount >= 2 && `🌪️${battle.comboCount}連段`,
    ].filter(Boolean);
    playerBuffs.textContent = tags.join(' ');
  }
  if (enemyDebuffs) {
    const tags = [
      battle.burnRemainingMs > 0 && '🔥灼燒',
      battle.soakMs > 0 && '💧浸濕',
      battle.slowMs > 0 && '❄️緩速',
    ].filter(Boolean);
    enemyDebuffs.textContent = tags.join(' ');
  }

  if (windupBar) windupBar.style.width = `${Math.round((bossChargeProgress || 0) * 100)}%`;
  if (windupLabel) {
    if (battle.aimingLightning) windupLabel.textContent = '⚡ 雷電時間減緩——指向弱點方位落雷！';
    else if (phase === 'staggered') windupLabel.textContent = '💥 破防硬直！趁現在蓄力爆發！';
    else if (phase === 'exposed') windupLabel.textContent = '✨ 破綻大開！補上克制法術！';
    else if (phase === 'sidestep' || phase === 'sidestep-cue') {
      const safe = battle.aim === 'left' ? '👉 右側' : '👈 左側';
      windupLabel.textContent = `⚠️ 抓擊穿透防禦！指向 ${safe} 閃避！`;
    } else if (phase === 'windup' || phase === 'counter') {
      windupLabel.textContent = battle.attackKind === 'heavy'
        ? '🔥 敵方重擊聚氣！高蓄破招或左✊完美格擋！'
        : '敵方聚氣中——高蓄力破招或左✊格擋';
    } else if (phase === 'echo') windupLabel.textContent = '👻 代答殘影中——等本體現身再打！';
    else if (phase === 'recover') windupLabel.textContent = '敵方重整架勢中';
    else windupLabel.textContent = '敵方窺探中';
  }
}

function resetFight(preserveEffects = false) {
  battle = null;
  pendingImpact = undefined;
  battleDeparture = undefined;
  monsterSpeechDone = null;
  before = '';
  holdInput = {};
  rightPinchSince = null;
  rightPinchUsed = false;
  pointerHold = null;
  prevRightPose = 'rest';
  lastHintKey = '';
  spellCastSeq = 0;
  renderedActionSeq = 0;
  setHealth(100, chapterBaseBossHp());
  arena.dataset.state = 'idle';
  arena.dataset.fx = 'none';
  arena.classList.remove('ready', 'element-hit');
  delete arena.dataset.lure;
  delete arena.dataset.broken;
  if (!preserveEffects) battleEffects.clear();
  swipeFeedback = { direction: null, until: 0 };
  lastCoaching = -Infinity;
  pointLock.update(null, 0);
  delete arena.dataset.handMode;
  delete arena.dataset.guard;
  delete arena.dataset.weakness;
  delete arena.dataset.immune;
  delete arena.dataset.act;
  delete arena.dataset.departing;
  delete arena.dataset.elementWeakness;
  delete arena.dataset.mirrorWorld;
  delete returnerHand.dataset.pose;
  returnerHand.hidden = true;
  $('#boss-stage').hidden = true;
  $('#boss-rule').hidden = true;
  $('#attack-cue').hidden = true;
  syncCombatHud();
}

function loadChapter() {
  const chapter = currentChapter();
  arena.dataset.chapter = chapter.id;
  arena.style.setProperty('--arena-art', `url('/assets/${chapter.background}.webp')`);
  arena.dataset.state = 'idle';
  arena.setAttribute('aria-label', `${chapter.room}戰場`);
  const monster = $('.monster');
  monster.dataset.reflected = 'false';
  delete arena.dataset.act;
  $('#boss-stage').hidden = true;
  setMonsterOrigin(chapter.origin);
  $('#enemy-sprite').src = `/assets/${chapter.sprite}.webp`;
  delete $('#enemy-sprite').dataset.reversed;
  if (motionChapters.has(chapter.id)) {
    for (const pose of ['ready', 'attack']) {
      const image = new Image();
      image.src = `/assets/${chapter.sprite}-${pose}.webp`;
    }
  }
  if (chapter.id === 'archive') {
    const hand = new Image();
    hand.src = '/assets/returner-hand-poses.webp';
  }
  $('#enemy-name').textContent = chapter.enemy;
  $('#enemy-epithet').textContent = chapter.epithet || '';
  $('#room-destination').textContent = chapter.enemy;
  $('#room-name').textContent = chapter.room;
  triggeredCombatBeats.clear();
  if (chapter.frames) {
    for (const side of ['start', 'end']) {
      const image = new Image();
      image.src = frameSource(chapter.frames, side);
    }
  }
  triggerMonsterEmerge();
}

function setMonsterOrigin([x, y]) {
  const monster = $('.monster');
  monster.dataset.sourceX = x;
  monster.dataset.sourceY = y;
  monster.style.setProperty('--eye-x', `${x * 100}%`);
  monster.style.setProperty('--eye-y', `${y * 100}%`);
}

function storyImage(asset, frames) {
  const image = $('#story-image');
  const source = frames ? frameSource(frames, 'end') : `/assets/${asset}.webp`;
  if (image.getAttribute('src') === source) return;
  image.classList.remove('scene-change');
  image.src = source;
  requestAnimationFrame(() => image.classList.add('scene-change'));
}

function setStoryCaption({ title, text, detail = '' }) {
  $('#story-title').textContent = title;
  $('#story-text').textContent = text;
  $('#story-detail').textContent = detail;
}

function updateCalibrationUi(errorMsg = '') {
  const hasCam = Boolean(stream);
  const hasModel = Boolean(tracker);
  const done = hasCam && hasModel && cameraCalibrated;
  document.body.dataset.calibrated = String(done);
  const sCam = $('#calib-step-cam');
  const sModel = $('#calib-step-model');
  const sOk = $('#calib-step-ok');
  if (sCam) sCam.dataset.done = String(hasCam);
  if (sModel) sModel.dataset.done = String(hasModel);
  if (sOk) sOk.dataset.done = String(done);
  const okVisual = $('#calib-ok-visual');
  if (okVisual) okVisual.hidden = !(hasCam && hasModel && !done);
  const camBtn = $('#btn-calibrate-camera');
  if (camBtn) {
    camBtn.hidden = hasCam && hasModel;
    camBtn.disabled = mirror.dataset.opening === 'true';
    camBtn.textContent = hasCam ? '正在載入手勢模型…' : '開啟鏡頭與音效';
  }
  const errEl = $('#calib-error');
  if (errEl) {
    errEl.hidden = !errorMsg;
    errEl.textContent = errorMsg;
  }
  if (titleCalibration) titleCalibration.hidden = done;
  if (titleMenu) titleMenu.hidden = !done;
  if (done) renderTitleSaveGrid();
}

function completeCalibration() {
  if (cameraCalibrated) return;
  cameraCalibrated = true;
  playSound('ready', .68);
  readyAt = performance.now() + 750;
  updateCalibrationUi();
}

function showTitleScreen() {
  storyPlaying = false;
  clearTimeout(storyTimer);
  clearTimeout(vnTypeTimer);
  clearTutorialUi();
  clearMenuGestureHold();
  hideTip();
  hideMonsterSpeech();
  hideInnerThought();
  cancelTransformSplash();
  cancelMonsterIntro();
  storyScene.dataset.motion = 'hold';
  storyImage('intro-night-call');
  stopStills(storyStills);
  screen('title', '');
  if (!stream || !tracker) cameraCalibrated = false;
  updateCalibrationUi();
}

function startNewGame() {
  finalActive = false;
  metGuide = false;
  hasTransformedOnce = false;
  onboardingCompleted = false;
  tutorialPhase = null;
  newSpellDrill = null;
  cancelTransformSplash();
  clearTutorialUi();
  storyPlaying = false;
  unlockedSpells = [];
  taughtChapters.clear();
  records = [];
  activeRecord = null;
  equipment = null;
  equipmentPhoto = '';
  artifactPhoto = '';
  artifactIsCutout = false;
  artifactShape = undefined;
  vnShownFirstCue = false;
  $('#ledger-photo').removeAttribute('src');
  showRecordList();
  chapterIndex = 0;
  loadChapter();
  void unlockAudioAndScore().then(() => playSound('popup', .58));
  showVnLine(0, 0);
}

function finishVnTypewriter() {
  if (!vnTyping) return;
  clearTimeout(vnTypeTimer);
  vnTyping = false;
  if (vnBox) vnBox.dataset.typing = 'false';
  const textEl = $('#vn-text');
  if (textEl) textEl.textContent = vnFullText;
}

function startVnTypewriter(text) {
  clearTimeout(vnTypeTimer);
  vnFullText = text || '';
  const textEl = $('#vn-text');
  if (reducedMotionQuery?.matches) {
    vnTyping = false;
    if (vnBox) vnBox.dataset.typing = 'false';
    if (textEl) textEl.textContent = vnFullText;
  } else {
    vnTyping = true;
    if (vnBox) vnBox.dataset.typing = 'true';
    let pos = 0;
    if (textEl) textEl.textContent = '';
    const tick = () => {
      pos += 2;
      if (pos >= vnFullText.length) {
        finishVnTypewriter();
        return;
      }
      if (textEl) textEl.textContent = vnFullText.slice(0, pos);
      vnTypeTimer = setTimeout(tick, 24);
    };
    vnTypeTimer = setTimeout(tick, 24);
  }
}

function closeVnSession(silent = false) {
  const prev = vnSession;
  vnSession = null;
  if (prev) stopVoice();
  clearTimeout(vnTypeTimer);
  vnTyping = false;
  delete document.body.dataset.vnOverlay;
  if (vnStage && document.body.dataset.screen !== 'story') vnStage.hidden = true;
  if (vnPortrait && document.body.dataset.screen !== 'story') vnPortrait.hidden = true;
  const sc = document.body.dataset.screen;
  if (panel) panel.hidden = ['fight', 'title', 'story', 'showcase', 'analyzing'].includes(sc);
  duckScore();
  if (!silent && prev?.onComplete) prev.onComplete();
}

function renderVnSessionLine() {
  if (!vnSession || !vnStage) return;
  const line = vnSession.lines[vnSession.index];
  if (!line) {
    closeVnSession(false);
    return;
  }
  vnStage.hidden = false;
  document.body.dataset.vnOverlay = 'true';
  stopVoice();
  if (panel) panel.hidden = true;
  if (vnBox) vnBox.dataset.kind = line.kind || 'narration';

  $('#vn-chapter-title').textContent = vnSession.title || '';
  $('#vn-progress').textContent = `${vnSession.index + 1} / ${vnSession.lines.length}`;

  const prevBtn = $('#vn-prev');
  const backCue = $('#vn-back-cue');
  const canGoBack = vnSession.index > 0;
  if (prevBtn) prevBtn.disabled = !canGoBack;
  if (backCue) backCue.hidden = !canGoBack;

  const skipBtn = $('#vn-skip');
  if (skipBtn) skipBtn.hidden = !vnSession.allowSkip;

  const speakerEl = $('#vn-speaker');
  if (speakerEl) {
    if (line.kind === 'self') {
      speakerEl.hidden = false;
      speakerEl.textContent = '我';
    } else if (line.kind === 'kyubey') {
      speakerEl.hidden = false;
      speakerEl.textContent = 'Q 比';
    } else if (line.kind === 'monster') {
      speakerEl.hidden = false;
      speakerEl.textContent = line.speaker || currentChapter().enemy;
    } else {
      speakerEl.hidden = true;
      speakerEl.textContent = '';
    }
  }

  if (vnPortrait) {
    if (line.kind === 'kyubey') {
      const mood = guidePortraits.includes(line.mood) ? line.mood : 'calm';
      vnPortrait.src = `/assets/kyubey-${mood}.webp`;
      vnPortrait.hidden = false;
    } else if (line.kind === 'monster') {
      const sp = line.sprite || currentChapter().sprite;
      vnPortrait.src = `/assets/${sp}.webp`;
      vnPortrait.hidden = false;
    } else {
      vnPortrait.hidden = true;
    }
  }

  if (line.voice) playVoice(line.voice);

  const isLast = vnSession.index === vnSession.lines.length - 1;
  const cueEl = $('#vn-next-cue');
  const cueLabel = $('#vn-next-label');
  if (cueEl) cueEl.dataset.prominent = String(isLast && Boolean(vnSession.prominentFinal));
  if (cueLabel) {
    cueLabel.textContent = isLast ? (vnSession.finalLabel || '👌 繼續') : (vnSession.nextLabel || '👌 下一句 ▸');
  }

  startVnTypewriter(line.text || '');
  readyAt = performance.now() + 360;
  duckScore();
  updateGestureHint();
}

function startVnSession({ title, lines, nextLabel = '👌 下一句 ▸', finalLabel = '👌 繼續', allowSkip = false, prominentFinal = false, onComplete = null }) {
  if (!Array.isArray(lines) || !lines.length) {
    onComplete?.();
    return;
  }
  hideTip();
  hideMonsterSpeech();
  audio.updateChargeHum(false);
  vnSession = {
    title,
    lines,
    index: 0,
    nextLabel,
    finalLabel,
    allowSkip,
    prominentFinal,
    onComplete,
  };
  renderVnSessionLine();
}

function showVnLine(sceneIdx, lineIdx = 0) {
  const prevScene = storyIndex;
  const fromNonStory = document.body.dataset.screen !== 'story';
  storyIndex = Math.max(0, Math.min(prologue.length - 1, sceneIdx));
  const scene = prologue[storyIndex];
  const lines = scene.lines || [{ kind: 'narration', text: scene.text || '' }];
  vnLineIndex = Math.max(0, Math.min(lines.length - 1, lineIdx));
  const line = lines[vnLineIndex];

  const sceneChanged = fromNonStory || storyIndex !== prevScene;
  if (scene.meeting) metGuide = true;
  if (sceneChanged) {
    triggerSceneVeil(storyIndex > prevScene || fromNonStory ? 'right' : 'left');
    storyScene.dataset.motion = scene.motion;
    storyImage(scene.image, scene.frames);
    if (storyIndex + 1 < prologue.length) {
      const preload = new Image();
      preload.src = `/assets/${prologue[storyIndex + 1].image}.webp`;
    }
    if (scene.sound) playSound(scene.sound, .62);
  }

  screen('story', '');
  stopVoice();
  if (sceneChanged) {
    if (scene.frames) playStills(storyStills, scene.frames);
    else stopStills(storyStills);
  }
  if (laptopPopup) laptopPopup.hidden = !line.popup;

  if (vnBox) {
    vnBox.dataset.kind = line.kind || 'narration';
    vnBox.dataset.typing = 'true';
  }
  $('#vn-chapter-title').textContent = scene.title;
  $('#vn-progress').textContent = `${storyIndex + 1} / ${prologue.length}`;
  const canGoBack = !(storyIndex === 0 && vnLineIndex === 0);
  const prevBtn = $('#vn-prev');
  const backCue = $('#vn-back-cue');
  if (prevBtn) prevBtn.disabled = !canGoBack;
  if (backCue) backCue.hidden = !canGoBack;
  const skipBtn = $('#vn-skip');
  if (skipBtn) {
    skipBtn.hidden = false;
    skipBtn.textContent = '跳過序幕';
  }

  const speakerEl = $('#vn-speaker');
  if (speakerEl) {
    if (line.kind === 'self') {
      speakerEl.hidden = false;
      speakerEl.textContent = '我';
    } else if (line.kind === 'kyubey') {
      speakerEl.hidden = false;
      speakerEl.textContent = 'Q 比';
    } else {
      speakerEl.hidden = true;
      speakerEl.textContent = '';
    }
  }
  if (vnPortrait) {
    if (line.kind === 'kyubey') {
      const mood = guidePortraits.includes(line.mood) ? line.mood : 'calm';
      vnPortrait.src = `/assets/kyubey-${mood}.webp`;
      vnPortrait.hidden = false;
    } else {
      vnPortrait.hidden = true;
    }
  }
  if (line.voice) playVoice(line.voice);

  const isFirstCue = !vnShownFirstCue && storyIndex === 0 && vnLineIndex === 0;
  const isLastLine = storyIndex === prologue.length - 1 && vnLineIndex === lines.length - 1;
  const cueEl = $('#vn-next-cue');
  const cueLabel = $('#vn-next-label');
  if (cueEl) cueEl.dataset.prominent = String(isFirstCue || Boolean(line.popup));
  if (cueLabel) {
    cueLabel.textContent = isFirstCue
      ? '👌 下一句 ｜ ✊ 上一句'
      : line.popup
        ? '點右上角 × 或 👌 繼續'
        : isLastLine
          ? '👌 登記臨時魔杖'
          : '👌 ▸';
  }

  startVnTypewriter(line.text || '');
  readyAt = performance.now() + 380;
}

function showPrologue(index) {
  showVnLine(index, 0);
}

function queueStory() {
  clearTimeout(storyTimer);
}

function prevPrologueLine() {
  if (vnSession) {
    if (vnSession.index > 0) {
      vnSession.index--;
      playGestureSfx('back');
      renderVnSessionLine();
    }
    return;
  }
  if (document.body.dataset.screen !== 'story') return;
  if (vnLineIndex > 0) {
    playGestureSfx('back');
    showVnLine(storyIndex, vnLineIndex - 1);
  } else if (storyIndex > 0) {
    playGestureSfx('back');
    const prevLines = prologue[storyIndex - 1].lines || [];
    showVnLine(storyIndex - 1, Math.max(0, prevLines.length - 1));
  }
}

function advancePrologue() {
  if (vnSession) {
    if (vnTyping) {
      finishVnTypewriter();
      return;
    }
    playGestureSfx('ok');
    if (vnSession.index + 1 < vnSession.lines.length) {
      vnSession.index++;
      renderVnSessionLine();
    } else {
      closeVnSession(false);
    }
    return;
  }
  if (document.body.dataset.screen !== 'story') return;
  if (vnTyping) {
    finishVnTypewriter();
    return;
  }
  playGestureSfx('ok');
  vnShownFirstCue = true;
  const lines = prologue[storyIndex]?.lines || [];
  if (vnLineIndex + 1 < lines.length) {
    showVnLine(storyIndex, vnLineIndex + 1);
  } else if (storyIndex + 1 < prologue.length) {
    showVnLine(storyIndex + 1, 0);
  } else {
    metGuide = true;
    enterCampaign(true);
  }
}

function enterCampaign(autoCamera = false) {
  if (!metGuide) {
    metGuide = true;
  }
  storyPlaying = false;
  clearTimeout(storyTimer);
  clearTimeout(vnTypeTimer);
  triggerSceneVeil();
  chapterIndex = 0;
  finalActive = false;
  records = [];
  activeRecord = null;
  archiveChoice = false;
  familiarArchive = false;
  mirrorConfession = false;
  loadChapter();
  landing();
  autoSave();
  if (autoCamera) {
    if (stream && vision) {
      playVoice('kyubey-shortage');
      beginScan();
      return;
    }
    if (!stream) {
      playVoice('kyubey-shortage');
      void openCamera(true);
      return;
    }
  }
  playVoice('kyubey-shortage');
}

function updateCorridorHud() {
  const pct = Math.round(corridorWalk.progress * 100);
  const windupBar = $('#boss-windup-bar');
  const windupLabel = $('#boss-windup-label');
  const seals = $('#boss-seals');
  if (windupBar) windupBar.style.width = `${pct}%`;
  if (windupLabel) windupLabel.textContent = pct >= 100 ? '踏入深處' : '🖐️ 左右揮掌前進';
  if (seals) seals.setAttribute('aria-label', `通道前進度 ${pct}%`);
}

function drawCorridorPose({ progress, x, y, roll, arm }) {
  corridorPose = { progress, x, y, roll, arm };
  game.style.setProperty('--walk', progress.toFixed(3));
  game.style.setProperty('--walk-x', `${x.toFixed(2)}px`);
  game.style.setProperty('--walk-y', `${y.toFixed(2)}px`);
  game.style.setProperty('--walk-roll', `${roll.toFixed(2)}deg`);
  game.style.setProperty('--walk-arm', `${arm.toFixed(2)}px`);
  corridor3D?.draw(corridorPose, window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

function startCorridor(clearedChapter) {
  resetFight(true);
  hideMonsterSpeech();
  corridorWalk = new CorridorWalk();
  holdWalk = false;
  lastFrame = null;
  corridorTargetIndex = Math.min(chapters.length - 1, chapterIndex + 1);
  arena.dataset.state = 'corridor';
  drawCorridorPose(corridorWalk.tick(0, false));
  $('#room-name').textContent = '幽暗通道';
  $('#room-destination').textContent = `通往${chapters[corridorTargetIndex]?.room || '下一層'}`;
  screen('corridor', `
    <button class="action primary" data-action="walk-step">🖐️ 向前邁步</button>`);
  updateCorridorHud();
  showInnerThought('背後浮現一條幽暗的長廊。🖐️ 左右揮掌就能邁步。', 5300);
  corridorLoader ??= import('./corridor-3d.js')
    .then(({ createCorridor3D }) => createCorridor3D(corridorCanvas)).catch(() => null);
  void corridorLoader.then((renderer) => {
    if (!renderer || document.body.dataset.screen !== 'corridor') return;
    corridor3D = renderer;
    corridor3D.setChapter(chapters[corridorTargetIndex].id);
    corridorPortal.dataset.renderer = 'webgl';
    drawCorridorPose(corridorPose);
  });
}

function stepCorridor() {
  if (document.body.dataset.screen !== 'corridor') return;
  corridorWalk.step();
}

function finishCorridor() {
  if (document.body.dataset.screen !== 'corridor') return;
  holdWalk = false;
  triggerSceneVeil('door');
  chapterIndex = corridorTargetIndex;
  loadChapter();
  if (currentChapter().id === 'archive') {
    showArchiveChoice();
    showInnerThought(currentChapter().innerThought, 6500);
    return;
  }
  equip();
  showInnerThought(currentChapter().innerThought, 6500);
}

function showChapterVictory() {
  const chapter = currentChapter();
  screen('chapter-clear', '<button class="action primary" data-action="final-stage">推開契約門</button>');
  revealTip(chapter.clueTitle, chapter.clue, chapter.detail, true, false, 'alert');
}

function enterFinalStage() {
  if (!canEnterFinal() || !equipment) return;
  monsterSpeechToken++;
  hideTip();
  triggerSceneVeil('door');
  finalActive = true;
  familiarArchive = false;
  loadChapter();
  for (const { sprite } of finalChapter.acts.slice(1)) {
    const image = new Image();
    image.src = `/assets/${sprite}.webp`;
  }
  for (const { image } of Object.values(redemption)) {
    const preload = new Image();
    preload.src = `/assets/${image}.webp`;
  }
  equip();
  hideInnerThought();
  panel.hidden = true;
  playStills(arenaStills, 'door', () => {
    panel.hidden = false;
    showInnerThought(finalChapter.arrival, 7800);
  });
}

function showArchiveChoice(message = '') {
  request?.abort();
  request = null;
  archiveChoice = true;
  setHealth(100, chapterBaseBossHp());
  arena.dataset.state = 'idle';
  arena.dataset.fx = 'none';
  screen('archive-choice', `
    <button class="action primary" data-action="keep-gear">沿用實物</button>
    ${vision ? '<button class="action" data-action="swap-gear">開鏡換物</button><button class="action" data-action="upload">上傳換物</button>' : '<button class="action" data-action="demo">換示範物品</button>'}`);
  revealTip('學籍室門前', message || '沿用手上這件，閃避後的反擊窗口會多 240 毫秒。也可以換一件隨身實物，看看一次過件使魔會怎麼認它。', '', true);
}

function recordEquipment(photo, sameObject = false) {
  if (sameObject && activeRecord) {
    if (!activeRecord.uses.includes(equipment.title)) activeRecord.uses.push(equipment.title);
    return;
  }
  activeRecord = { name: equipment.objectName, photo, uses: [equipment.title] };
  if (photo && !records.some((entry) => entry.photo)) records = [];
  if (records.length === 3) records.splice(1, 1);
  records.push(activeRecord);
}

function showRecordList() {
  const list = $('#ledger-records');
  list.replaceChildren();
  for (const record of records.slice(1)) {
    const row = document.createElement('li');
    const used = document.createElement('p');
    used.textContent = `${record.name} · ${record.uses.join('、')}`;
    if (record.photo) {
      const photo = document.createElement('img');
      photo.src = record.photo;
      photo.alt = record.name;
      row.append(photo);
    }
    row.append(used);
    list.append(row);
  }
  list.hidden = records.length <= 1;
}

function showRedemption(beat) {
  const scene = redemption[beat];
  redemptionBeat = beat;
  redemptionEndsAt = beat === 'embrace' ? animationClock + 6500 : undefined;
  embraceStartedAt = undefined;
  lastEmbraceSample = -Infinity;
  returnPinch = undefined;
  reflectionSyncAt = undefined;
  lastReflectionSample = undefined;
  document.body.dataset.redemption = beat;
  const { action, label } = {
    signature: { action: 'redemption-next', label: '找到撤回條款' },
    return: { action: 'redemption-return', label: '把原件放進驗件槽' },
    invite: { action: 'embrace', label: '撕開契約' },
    embrace: { action: 'redemption-finish', label: '回到宿舍' },
  }[beat];
  screen('redemption', `<button class="action primary" data-action="${action}">${label}</button>`);
  syncCombatHud();
  readyAt = performance.now() + 620;
  triggerSceneVeil();
  storyScene.dataset.motion = beat === 'invite' ? 'hold' : 'push';
  storyImage(scene.image, scene.frames);
  stopStills(storyStills);
  if (scene.frames) playStills(storyStills, scene.frames, null, 3800);
  setStoryCaption(scene);
  if (beat === 'return') {
    const original = records[0];
    const photo = $('#return-proof-photo');
    $('#return-proof-name').textContent = original?.name || equipment?.objectName || '變身時選的原件';
    photo.hidden = !original?.photo;
    if (original?.photo) photo.src = original.photo;
    else {
      photo.removeAttribute('src');
      $('#story-text').textContent = '我把最初選的東西放在驗件槽。契約上的續約欄開始掉墨。';
    }
  }
  $('#story-title').focus({ preventScroll: true });
  embraceHint.hidden = beat !== 'invite';
  if (beat === 'invite') {
    delete embraceHint.dataset.tracking;
    $('#embrace-instruction').textContent = '雙手往兩側拉開契約';
  } else if (beat === 'embrace') playSound('clear', .46);
  updateHandReflection(trackedHands);
}

function tearContract() {
  if (document.body.dataset.screen !== 'redemption' || redemptionBeat !== 'invite' || reflectionSyncAt !== undefined) return;
  reflectionSyncAt = animationClock + 720;
  embraceHint.dataset.tracking = 'open';
  $('#embrace-instruction').textContent = '契約從中間裂開了';
  updateHandReflection(trackedHands);
  playSound('rip', .78);
}

function approachContract() {
  if (document.body.dataset.screen === 'redemption' && redemptionBeat === 'signature') showRedemption('return');
}

function returnOriginal() {
  if (document.body.dataset.screen !== 'redemption' || redemptionBeat !== 'return') return;
  playSound('reflect', .52);
  showRedemption('invite');
}

function showEnding() {
  if (!finalActive || document.body.dataset.screen !== 'redemption' || redemptionBeat !== 'embrace') return;
  triggerSceneVeil();
  storyScene.dataset.motion = 'hold';
  storyImage(redemption.morning.image);
  screen('ending', '<button class="action primary" data-action="restart">再看一次錄取通知</button>');
  document.body.dataset.ending = 'release';
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  $('#ledger-date').dateTime = `${year}-${month}-${day}`;
  $('#ledger-date').textContent = `${year} / ${month} / ${day}`;
  const firstRecord = records[0];
  $('#ledger-item').textContent = firstRecord?.name || equipment?.objectName || '實物';
  $('#ledger-use').textContent = firstRecord?.uses.join('、') || equipment?.title || '';
  const photo = $('#ledger-photo');
  photo.hidden = !firstRecord?.photo;
  if (firstRecord?.photo) photo.src = firstRecord.photo;
  else photo.removeAttribute('src');
  $('#ledger-sample').hidden = Boolean(firstRecord?.photo);
  showRecordList();
  $('#ledger-status').textContent = '撤回成功';
  $('#ledger-signature').textContent = '由本人撤回';
  ledger.dataset.cancelled = 'true';
  $('#story-caption').hidden = false;
  setStoryCaption(redemption.morning);
  $('#story-title').focus({ preventScroll: true });
  scheduleFourthWallEgg();
}

function entryActions() {
  screen('entry', `
    <button class="action primary" data-action="enter">${stream ? (vision ? '舉物掃描魔杖' : '開始演練') : '開鏡舉物 · 登記魔杖'}</button>
    ${vision ? '<button class="action" data-action="upload">上傳物品照片</button>' : ''}
    <button class="action" data-action="demo">先用示範雜物</button>`);
}

function landing(message = '') {
  request?.abort();
  request = null;
  resetFight();
  equipment = null;
  activeRecord = null;
  equipmentPhoto = '';
  artifactPhoto = '';
  artifactIsCutout = false;
  artifactShape = undefined;
  showArtifact();
  hideTip();
  entryActions();
  if (message) revealTip('魔杖登記', message);
}

function fullscreen() {
  if (document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
}

async function openCamera(startScan = false) {
  if (stream || mirror.dataset.opening === 'true') return;
  const revision = ++cameraRevision;
  mirror.dataset.opening = 'true';
  mirror.hidden = false;
  setTracking('啟動攝影機');
  if (document.body.dataset.screen === 'title') updateCalibrationUi();
  try {
    const media = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    if (revision !== cameraRevision) {
      media.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = media;
    video.srcObject = stream;
    await video.play();
    if (revision !== cameraRevision) return;
    $('#lens').setAttribute('aria-pressed', 'true');
    $('#lens').textContent = '📷 關鏡';
    const track = media.getVideoTracks()[0];
    track.addEventListener('ended', () => {
      if (stream === media) disableCamera('鏡頭已中斷。');
    }, { once: true });
    if (document.body.dataset.screen === 'title') {
      updateCalibrationUi();
    } else if (startScan && (battle?.phase === 'reforge' || archiveChoice)) {
      beginScan();
    } else if (document.body.dataset.screen === 'entry' && !equipment) {
      if (vision && startScan) beginScan();
      else landing(vision ? '鏡頭已開啟。比單手 OK 即可掃描實物。' : '鏡頭已開啟。比單手 OK 進入演練。');
    } else {
      updateGestureHint();
    }
    if (!tracker) {
      setTracking('載入手勢辨識');
      trackerRequest ||= loadHandTracker().catch(() => {
        trackerRequest = null;
        return null;
      });
      tracker = await trackerRequest;
    }
    if (revision === cameraRevision) {
      setTracking(tracker ? '將手伸入鏡中' : '手勢無法載入，請重新整理');
      if (document.body.dataset.screen === 'title') {
        updateCalibrationUi(tracker ? '' : '手勢辨識模型載入失敗，請檢查瀏覽器 WebGL／網路設定後重試。');
      }
    }
  } catch {
    if (revision === cameraRevision) disableCamera('無法開啟攝影機。請允許瀏覽器使用鏡頭權限後重試。');
  } finally {
    if (revision === cameraRevision) {
      mirror.dataset.opening = 'false';
      if (document.body.dataset.screen === 'title') updateCalibrationUi();
    }
  }
}

function disableCamera(message = '') {
  cameraRevision++;
  mirror.dataset.opening = 'false';
  cameraCalibrated = false;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  mirror.hidden = true;
  $('#lens').setAttribute('aria-pressed', 'false');
  $('#lens').textContent = '📷 開鏡';
  lastVideoTime = -1;
  gestureReader.tracks.clear();
  moveVirtualHands([]);
  pointLock.update(null, 0);
  $('#aim-reticle').hidden = true;
  arena.classList.remove('lit');
  if (document.body.dataset.screen === 'title') {
    updateCalibrationUi(message);
  } else if (['entry', 'scan'].includes(document.body.dataset.screen)) {
    back(message);
  } else if (message) {
    revealTip('鏡頭中斷', message);
  }
  updateGestureHint();
}

function beginScan() {
  const reforge = battle?.phase === 'reforge';
  const onboarding = !reforge && !equipment && currentChapter().id === 'tutorial';
  if (!reforge) resetFight();
  scan = { stableSince: 0, palm: null, frame: null };
  screen('scan', `
    <button class="action primary" data-action="capture">👌 立即掃描</button>
    <button class="action" data-action="back">✊ 返回</button>`);
  revealTip(
    reforge ? '翻面再鑑定' : onboarding ? '舉起你的日常雜物' : '舉物入鏡',
    reforge
      ? '翻個面露出剛才沒拍到的部位，停穩金框或比 👌 就會重新鑑定。'
      : onboarding
        ? '正式魔杖缺貨中！拿起手邊任一件日常小物放進金框停穩（或比 👌），我會依外型特徵生成你的專屬武器喔。'
        : '把物品放進金框停穩（或比 👌），就能完成掃描。',
    '',
    onboarding,
  );
  reticle.style.setProperty('--scan', '0%');
  arena.focus({ preventScroll: true });
}

function crop() {
  const scale = Math.max(video.clientWidth / video.videoWidth, video.clientHeight / video.videoHeight);
  const edge = reticle.clientWidth / scale;
  return [(video.videoWidth - edge) / 2, (video.videoHeight - edge) / 2, edge, edge];
}

function jpeg(image, [x, y, width, height], mirrored) {
  const frame = document.createElement('canvas');
  const ratio = Math.min(1, 640 / Math.max(width, height));
  frame.width = Math.max(1, Math.round(width * ratio));
  frame.height = Math.max(1, Math.round(height * ratio));
  const context = frame.getContext('2d');
  context.fillStyle = '#191a15';
  context.fillRect(0, 0, frame.width, frame.height);
  if (mirrored) {
    context.translate(frame.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(image, x, y, width, height, 0, 0, frame.width, frame.height);
  return frame.toDataURL('image/jpeg', .85);
}

function artifactBounds(box) {
  if (!Array.isArray(box) || box.length !== 4 || !box.every((value) => Number.isInteger(value) && value >= 0 && value <= 1000)) return null;
  const [top, left, bottom, right] = box;
  if (bottom - top < 36 || right - left < 36) return null;
  return box.map((value) => value / 1000);
}

async function cropArtifact(photoUrl, bounds) {
  if (!bounds) return { photo: photoUrl };
  const [top, left, bottom, right] = bounds;
  const image = new Image();
  image.src = photoUrl;
  await image.decode();
  const padding = .022;
  const x = Math.max(0, left - padding);
  const y = Math.max(0, top - padding);
  const width = Math.min(1, right + padding) - x;
  const height = Math.min(1, bottom + padding) - y;
  const photo = jpeg(image, [x * image.naturalWidth, y * image.naturalHeight, width * image.naturalWidth, height * image.naturalHeight], false);
  return { photo, source: image };
}

async function requestArtifactCutout(source, bounds) {
  const image = await createImageBitmap(source);
  try {
    artifactWorker ??= new Worker('/artifact-cutout-worker.js');
  } catch {
    image.close();
    return '';
  }
  const worker = artifactWorker;
  const id = ++artifactCutoutId;
  return new Promise((resolve) => {
    const cleanup = (photo) => {
      clearTimeout(timeout);
      worker.removeEventListener('message', received);
      worker.removeEventListener('error', failed);
      resolve(photo);
    };
    const received = ({ data }) => {
      if (data.id === id) cleanup(data);
    };
    const failed = () => {
      if (artifactWorker === worker) artifactWorker = undefined;
      worker.terminate();
      cleanup('');
    };
    const timeout = setTimeout(failed, 9000);
    worker.addEventListener('message', received);
    worker.addEventListener('error', failed);
    try {
      worker.postMessage({ id, bitmap: image, bounds }, [image]);
    } catch {
      image.close();
      failed();
    }
  });
}

function applyArtifactCutout(result, cropped, scanEquipment, record) {
  const { photo, shape } = result || {};
  if (!photo) return;
  if (record?.photo === cropped && records.includes(record)) {
    record.photo = photo;
    record.cutout = true;
    for (const id of ['ledger-photo', 'return-proof-photo', 'reflection-item']) {
      const image = $(`#${id}`);
      if (image.getAttribute('src') === cropped) {
        image.src = photo;
        image.dataset.cutout = 'true';
      }
    }
    if (document.body.dataset.screen === 'ending') showRecordList();
  }
  if (equipment === scanEquipment && artifactPhoto === cropped) {
    artifactPhoto = photo;
    artifactIsCutout = true;
    artifactShape = shape;
    showArtifact(false);
    if (document.body.dataset.screen === 'showcase') {
      const showcaseImg = $('#showcase-photo');
      if (showcaseImg) showcaseImg.src = photo;
      const badge = $('#showcase-cutout-badge');
      if (badge) badge.hidden = true;
    }
  }
}

function showArtifact(animate = true) {
  artifact.hidden = !artifactPhoto;
  artifact.dataset.cutout = String(artifactIsCutout);
  if (!artifactPhoto) {
    $('#artifact-photo').removeAttribute('src');
    return;
  }
  $('#artifact-photo').src = artifactPhoto;
  $('#artifact-name').textContent = equipment.objectName;
  artifact.dataset.effect = equipment.effect;
  if (!animate) return;
  artifact.classList.remove('awaken');
  requestAnimationFrame(() => artifact.classList.add('awaken'));
}

function checkStable(hands, now) {
  const edge = reticle.clientWidth / 2;
  if (edge < 15) return;
  const palm = hands.find((hand) => {
    const point = mirrorPoint(video, hand);
    return Math.abs(point.x - video.clientWidth / 2) < edge * 1.04
      && Math.abs(point.y - video.clientHeight / 2) < edge * 1.04;
  });
  if (!palm) {
    scan = { stableSince: 0, palm: null, frame: null };
    reticle.style.setProperty('--scan', '0%');
    return;
  }
  sampleContext.drawImage(video, ...crop(), 0, 0, 24, 24);
  const pixels = sampleContext.getImageData(0, 0, 24, 24).data;
  let motion = 0;
  if (scan.frame) {
    for (let index = 0; index < pixels.length; index += 4) {
      motion += Math.abs(pixels[index + 1] - scan.frame[index + 1]);
    }
  }
  const stable = scan.palm?.id === palm.id && Math.hypot(scan.palm.x - palm.x, scan.palm.y - palm.y) < .028
    && motion / (24 * 24) < 12;
  if (!stable || !scan.stableSince) scan.stableSince = now;
  scan.palm = palm;
  scan.frame = pixels;
  const duration = now - scan.stableSince;
  reticle.style.setProperty('--scan', `${Math.min(100, duration / 11)}%`);
  if (duration >= 1100) capture();
}

function capture() {
  if (document.body.dataset.screen !== 'scan' || video.readyState < 2 || !reticle.clientWidth) return;
  void analyze(jpeg(video, crop(), true));
}

async function analyze(image) {
  request?.abort();
  const current = new AbortController();
  request = current;
  const reforge = battle?.phase === 'reforge';
  const previous = reforge ? equipment : null;
  const previousImage = reforge ? equipmentPhoto : undefined;
  screen('analyzing', '');
  closeVnSession(true);
  hideTip();
  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.any([current.signal, AbortSignal.timeout(18_000)]),
      body: JSON.stringify({ image, previous, previousImage, chapter: currentChapter().id }),
    });
    const result = await response.json();
    if (current !== request) return;
    if (!response.ok || !result.recognized || !modes[result.effect]) {
      back(result.error || result.observation || '物品不清楚，請重新掃描。');
      return;
    }
    const bounds = artifactBounds(result.objectBox);
    const { photo: cropped, source } = await cropArtifact(image, bounds).catch(() => ({ photo: image }));
    if (current !== request) return;
    equipment = result;
    equipmentPhoto = image;
    const sameObject = reforge && result.sameObject === true && activeRecord;
    recordEquipment(cropped, Boolean(sameObject));
    const scanRecord = sameObject ? null : activeRecord;
    if (currentChapter().id === 'archive') familiarArchive = false;
    archiveChoice = false;
    artifactPhoto = cropped;
    artifactIsCutout = false;
    artifactShape = undefined;
    demo = false;
    const cutoutPromise = source
      ? requestArtifactCutout(source, bounds)
        .then((cutout) => {
          applyArtifactCutout(cutout, cropped, result, scanRecord);
          return Boolean(cutout?.photo);
        })
        .catch(() => false)
      : Promise.resolve(false);
    // Wait up to 2s for crisp cutout before revealing showcase, upgrading seamlessly if slower
    if (source) {
      await Promise.race([cutoutPromise, new Promise((resolve) => setTimeout(resolve, 2000))]);
      if (current !== request) return;
    }
    const contrast = Boolean(reforge && previous.effect !== result.effect && result.sideContrast === true);
    if (reforge) {
      mirrorConfession ||= contrast;
      if (battle?.equipConsumable) battle.equipConsumable(result);
    }
    showItemShowcase({
      reforge,
      contrast,
      refineMessage: reforge ? (previous.effect === result.effect ? '已重新鑑定 · 用途維持' : '已重新鑑定 · 武器覺醒') : '',
      pendingCutout: Boolean(source && !artifactIsCutout),
    });
  } catch {
    if (current === request) back('無法完成辨識。你可以重新掃描。');
  } finally {
    if (current === request) request = null;
  }
}

function showItemShowcase(ctx = {}) {
  showcaseContext = ctx;
  const spec = consumableSpec(equipment, currentChapter());
  const weapon = matchWeaponArchetype(equipment);
  const isFirstRegistration = !ctx.reforge && currentChapter().id === 'tutorial' && !hasTransformedOnce;
  screen('showcase', '');
  hideTip();
  const img = $('#showcase-photo');
  if (img) {
    if (artifactPhoto) {
      img.src = artifactPhoto;
      img.hidden = false;
    } else {
      img.src = '/assets/holding-hand.webp';
      img.hidden = false;
    }
  }
  const badge = $('#showcase-cutout-badge');
  if (badge) badge.hidden = !ctx.pendingCutout;
  $('#showcase-name').textContent = `辨識物品：${equipment.objectName}`;
  $('#showcase-title').textContent = equipment.title || `${equipment.objectName}・臨時魔杖`;

  // Populate Exclusive Weapon Archetype card
  const wIcon = $('#showcase-weapon-icon');
  const wName = $('#showcase-weapon-name');
  const wAffinity = $('#showcase-weapon-affinity');
  const wMatch = $('#showcase-weapon-match');
  const wStyle = $('#showcase-weapon-style');
  const wStats = $('#showcase-weapon-stats');
  const wReasons = $('#showcase-weapon-reasons');
  if (wIcon) wIcon.textContent = weapon.icon;
  if (wName) wName.textContent = weapon.name;
  if (wAffinity) wAffinity.textContent = `親和 ${weapon.affinityEmoji} ${weapon.affinityLabel}`;
  if (wMatch) wMatch.textContent = `契合度 ${weapon.matchScore}%`;
  if (wStyle) wStyle.textContent = `【${weapon.styleName}】${weapon.styleDesc}`;
  if (wStats) {
    wStats.innerHTML = [
      ['威力', weapon.stats.power],
      ['蓄速', weapon.stats.speed],
      ['破招', weapon.stats.breakPower],
      ['防禦', weapon.stats.guard],
    ].map(([label, val]) => `<div class="weapon-stat"><span>${label} ${val}</span><div class="weapon-stat-bar"><i style="width:${val}%"></i></div></div>`).join('');
  }
  if (wReasons) wReasons.textContent = `圖片特徵匹配：${weapon.matchReasons.join(' · ')}`;

  $('#showcase-effect').textContent = `右👌 共鳴：${spec.actionLabel}（×${spec.maxUses}）`;
  $('#showcase-desc').textContent = [equipment.observation, equipment.application].filter(Boolean).join(' ');
  $('#showcase-comment').textContent = isFirstRegistration
    ? 'Q 比：「專屬武器生成完畢！剛才感應期間收音很清楚，口頭同意聲明也順便存檔囉。」'
    : ctx.reforge
      ? 'Q 比：「附件角度與武器配置已更新！👌 繼續應戰，✊ 重拍。」'
      : 'Q 比：「專屬武器綁定完成！👌 確認繼續，✊ 重拍一件。」';
  playSound('forge', .7);
  if (isFirstRegistration) playVoice('kyubey-registered');
  readyAt = performance.now() + 650;
}

function confirmShowcase() {
  if (document.body.dataset.screen !== 'showcase' || !showcaseContext) return;
  const ctx = showcaseContext;
  showcaseContext = null;
  playSound('ready', .62);
  autoSave();
  if (ctx.reforge) {
    showRefine(ctx.refineMessage || '已重新鑑定', true, ctx.contrast);
    return;
  }
  if (!hasTransformedOnce && currentChapter().id === 'tutorial') {
    hasTransformedOnce = true;
    playTransformSplash(equipment.objectName, () => {
      autoSave();
      startOnboardingStep1();
    });
    return;
  }
  equip();
}

function retakeShowcase() {
  if (document.body.dataset.screen !== 'showcase') return;
  showcaseContext = null;
  if (stream && vision) beginScan();
  else back();
}

function clearTutorialUi() {
  tutorialPhase = null;
  newSpellDrill = null;
  if (tutorialBanner) {
    tutorialBanner.hidden = true;
    delete tutorialBanner.dataset.complete;
  }
}

function updateTutorialBanner() {
  if (!tutorialBanner) return;
  const badge = $('#tutorial-step-badge');
  const title = $('#tutorial-step-title');
  const desc = $('#tutorial-step-desc');
  const skip = $('#tutorial-step-skip');
  const fill = $('#tutorial-progress-fill');
  const label = $('#tutorial-progress-label');

  if (newSpellDrill) {
    const { spell, charge } = newSpellDrill;
    const spec = SPELLS[spell];
    const g = spellGestures[spell];
    const readyCast = charge >= 0.65;
    tutorialBanner.hidden = false;
    delete tutorialBanner.dataset.complete;
    badge.textContent = '新法術解鎖';
    title.textContent = `${spec.name}（左 ${g.emoji}）`;
    skip.hidden = false;
    desc.textContent = readyCast
      ? `蓄力達標！右 🖐️ 施放一次 ${spec.name} 即可開戰。`
      : `左 ${g.emoji} 蓄力達標後，右 🖐️ 施放確認！`;
    const pct = Math.min(100, Math.round((charge / 0.65) * 100));
    fill.style.width = `${pct}%`;
    label.textContent = readyCast ? '右 🖐️ 施放！' : `蓄力 ${pct}%`;
    return;
  }

  if (!tutorialPhase) {
    tutorialBanner.hidden = true;
    return;
  }

  tutorialBanner.hidden = false;
  skip.hidden = true;
  delete tutorialBanner.dataset.complete;
  if (tutorialPhase === 'manuscript-open') {
    badge.textContent = '步驟 1 / 4';
    title.textContent = '開啟「變身手冊」';
    desc.textContent = '手冊收錄專屬武器、法術手勢與存讀檔。比 👌👌 打開手冊！';
    fill.style.width = '25%';
    label.textContent = '👌👌 開啟手冊';
  } else if (tutorialPhase === 'manuscript-close') {
    badge.textContent = '步驟 1 / 4';
    title.textContent = '收起「變身手冊」';
    desc.textContent = '已打開手冊！比 👌👌 或 ✊ 1.2s 返回畫面。';
    fill.style.width = '65%';
    label.textContent = '👌👌 或 ✊ 返回';
  } else if (tutorialPhase === 'dual-logic') {
    badge.textContent = '步驟 2 / 4';
    title.textContent = '雙手分工';
    desc.textContent = '左手：選法術蓄力 ／ ✊ 防禦。右手：🖐️ 施放 ／ 👌 實物共鳴。準備好比 👌 練習防禦！';
    fill.style.width = '50%';
    label.textContent = '👌 繼續';
  } else if (tutorialPhase === 'guard-drill') {
    badge.textContent = '步驟 3 / 4';
    title.textContent = '左 ✊ 防禦';
    desc.textContent = '敵方聚氣時左 ✊ 展開護盾（抓準時機可完美格擋！）。擋下一次揮擊吧！';
    const guarding = Boolean(battle?.guarding);
    fill.style.width = guarding ? '80%' : '20%';
    label.textContent = guarding ? '🛡️ 護盾展開中！' : '左 ✊ 防禦';
  } else if (tutorialPhase === 'cast-drill') {
    badge.textContent = '步驟 4 / 4';
    title.textContent = '左 🖐️ 星火印';
    desc.textContent = '左 🖐️ 長蓄星火印，右 🖐️ 轟出擊中一次稻草偶！';
    const pct = Math.min(100, Math.round((battle?.charge || 0) * 100));
    fill.style.width = `${pct}%`;
    label.textContent = pct >= 25 ? `蓄力 ${pct}% · 右 🖐️ 施放！` : `左 🖐️ 蓄力 ${pct}%`;
  }
}

function startOnboardingStep1() {
  if (!unlockedSpells.includes('fire')) unlockedSpells.push('fire');
  setManuscriptTabVisible(true);
  resetFight();
  showArtifact();
  screen('equipped', '<button class="action primary" data-action="open-manuscript">📖 開啟變身手冊 👌👌</button>');
  tutorialPhase = 'manuscript-open';
  updateTutorialBanner();
  updateGestureHint();
}

function startOnboardingCombatSteps() {
  const chapter = currentChapter();
  if (chapter.preBattleLines?.length) {
    startVnSession({
      title: `${chapter.room} · 戰前序話`,
      lines: chapter.preBattleLines,
      finalLabel: '👌 進入試煉',
      prominentFinal: true,
      onComplete: () => {
        tutorialPhase = 'dual-logic';
        startFight({ tutorialStart: true });
      },
    });
    return;
  }
  tutorialPhase = 'dual-logic';
  startFight({ tutorialStart: true });
}

function advanceOnboardingFromLogic() {
  if (tutorialPhase !== 'dual-logic' || !battle) return;
  playSound('ready', .6);
  tutorialPhase = 'guard-drill';
  battle.tutorialDrill = 'guard';
  battle.beginAttack();
  updateTutorialBanner();
  updateGestureHint();
}

function startNewSpellDrill(chapter) {
  const spell = chapter.unlock;
  if (!spell) return false;
  if (!unlockedSpells.includes(spell)) unlockedSpells.push(spell);
  newSpellDrill = { chapter, spell, charge: 0 };
  readyAt = performance.now() + 550;
  updateTutorialBanner();
  updateGestureHint();
  return true;
}

function finishNewSpellDrill(skipped = false) {
  if (!newSpellDrill) return;
  const { chapter, spell } = newSpellDrill;
  taughtChapters.add(chapter.id);
  newSpellDrill = null;
  if (tutorialBanner) {
    tutorialBanner.dataset.complete = 'true';
    $('#tutorial-step-title').textContent = skipped ? `已跳過 ${SPELLS[spell].name} 練習` : `${SPELLS[spell].name} 演練完成！`;
    $('#tutorial-progress-fill').style.width = '100%';
    $('#tutorial-progress-label').textContent = '開始正式戰鬥';
    setTimeout(() => {
      if (!newSpellDrill && !tutorialPhase && tutorialBanner) tutorialBanner.hidden = true;
    }, 1100);
  }
  playSound(skipped ? 'ready' : `cast-${spell}`, .7);
  readyAt = performance.now() + 500;
  autoSave();
  updateGestureHint();
}

function startDemo() {
  request?.abort();
  request = null;
  artifactPhoto = '';
  artifactIsCutout = false;
  artifactShape = undefined;
  equipmentPhoto = '';
  equipment = samples[sampleIndex++ % samples.length];
  recordEquipment();
  if (currentChapter().id === 'archive') familiarArchive = false;
  archiveChoice = false;
  demo = true;
  showItemShowcase({ reforge: false, contrast: false, pendingCutout: false });
}

function equip(lost = false, silent = false) {
  resetFight();
  readyAt = performance.now() + 900;
  const chapter = currentChapter();
  if (finalActive) {
    if (lost) loadChapter();
    hideMonsterSpeech();
    arena.dataset.state = lost ? 'lost' : 'idle';
    screen(lost ? 'result' : 'equipped', `<button class="action primary" data-action="start">${lost ? '👌 重新迎戰' : '👌 開始終戰'}</button>`);
    showArtifact();
    if (lost && !silent) {
      startVnSession({
        title: `${finalChapter.room} · 再戰提示`,
        lines: [{ kind: 'kyubey', mood: 'alert', text: finalChapter.defeatHint || finalChapter.arrival }],
        finalLabel: '👌 重新迎戰',
        prominentFinal: true,
        onComplete: () => startFight(),
      });
    }
    return;
  }

  if (lost) arena.dataset.state = 'lost';
  screen(lost ? 'result' : 'equipped', `
    <button class="action primary" data-action="start">${lost ? '👌 重試本關' : '👌 開始迎戰'}</button>
    <button class="action" data-action="back">更換實物</button>
    ${demo ? '<button class="action" data-action="demo">下一件示範物品</button>' : ''}`);
  showArtifact();
  if (!lost && chapter.unlock) {
    if (!unlockedSpells.includes(chapter.unlock)) unlockedSpells.push(chapter.unlock);
    setManuscriptTabVisible(true);
  }
  if (silent) return;

  if (lost) {
    startVnSession({
      title: `${chapter.room} · 戰敗重整`,
      lines: [{ kind: 'kyubey', mood: 'alert', text: chapter.defeatHint || chapter.rule || chapter.arrival }],
      finalLabel: '👌 重新迎戰',
      prominentFinal: true,
      onComplete: () => startFight(),
    });
  } else {
    playSound('forge');
    const bonus = battleBonuses(chapter, equipment.effect, equipment, familiarArchive);
    const lines = [...(chapter.preBattleLines || [{ kind: 'monster', text: chapter.openingLine }])];
    if (bonus.hint) {
      lines.push({ kind: 'kyubey', mood: 'relief', text: `「順帶一提，你手上的『${equipment.objectName}』似乎特別合拍——${bonus.hint}」` });
    }
    startVnSession({
      title: `${chapter.room} · 戰前序話`,
      lines,
      finalLabel: '👌 開始迎戰',
      prominentFinal: true,
      onComplete: () => startFight(),
    });
  }
}

function explainEquipment(lead = '', detail) {
  const isOnboarding = currentChapter().id === 'tutorial' && !taughtChapters.has('tutorial') && !lead;
  const heading = isOnboarding
    ? `臨時魔杖登記完成 · ${equipment.objectName}`
    : `${equipment.objectName} · ${equipment.title}`;
  const spec = consumableSpec(equipment, currentChapter());
  const explanation = [
    lead,
    equipment.observation,
    `${equipment.application} 可引動「${spec.actionLabel}」（${spec.maxUses} 次），再用法術追擊。`,
  ].filter(Boolean).join(' ');
  const bonus = battleBonuses(currentChapter(), equipment.effect, equipment, familiarArchive);
  const onboardingDetail = `「正式魔杖還是缺貨喔！對了——剛才感應期間收音很清楚，我們已經把口頭同意聲明存檔囉。」`;
  revealTip(
    heading,
    explanation,
    detail || (isOnboarding ? onboardingDetail : bonus.hint || currentChapter().arrival),
    false,
    false,
    mirrorConfession && lead ? 'grief' : 'calm',
  );
}

function showRefine(message = '', refreshed = false, contrast = false) {
  if (battle?.phase !== 'reforge') return;
  request?.abort();
  request = null;
  arena.dataset.state = 'reforge';
  arena.dataset.fx = 'none';
  readyAt = performance.now() + 800;
  screen('reforge', `
    ${vision && !refreshed ? '<button class="action primary" data-action="refine">翻面再鑑定</button><button class="action" data-action="upload">用另一張照片鑑定</button>' : ''}
    <button class="action ${refreshed || !vision ? 'primary' : ''}" data-action="start">${refreshed ? '繼續對戰' : '沿用武器，繼續對戰'}</button>`);
  if (refreshed) {
    playSound('reforge');
    showArtifact();
    explainEquipment(message + '。', contrast
      ? '新角度的反差逼倒影轉身。繼續對戰時，趁鏡殼接縫敞開施法。Q 比說：「附件版本已更新。你的副本還沒有。」'
      : '');
    if (contrast && battle.crackMirror()) {
      setHealth(battle.playerHp, battle.bossHealth);
      arena.dataset.fx = 'crack';
      triggerMonsterShaken();
      showInnerThought('原來同一件東西翻過來，連濾鏡魔女都會認錯……', 5500);
      battleEffects.trigger('crack', arena, artifact, animationClock, equipment.dominantColor);
    }
  } else {
    revealTip('第一層濾鏡裂開了', message || (vision
      ? '趁它重整，把這件物品翻面給鏡子看。露出不同的角度與傷痕，或許就能扯破整面牆。'
      : '它正在重整。準備好實物與法術，一口氣敲碎最後一層濾鏡。'));
  }
}

function back(message = '') {
  if (battle?.phase === 'reforge') showRefine(message);
  else if (archiveChoice) showArchiveChoice(message);
  else landing(message);
}

function refine() {
  if (!vision || battle?.phase !== 'reforge') return;
  if (stream && video.readyState >= 2) beginScan();
  else void openCamera(true);
}

function startFight({ tutorialStart = false } = {}) {
  if (!equipment || !arenaStills.hidden || manuscript.open) return;
  const effect = equipment.effect;
  holdInput = {};
  pointerHold = null;
  prevRightPose = 'rest';
  lastHintKey = '';
  spellCastSeq = 0;
  renderedActionSeq = 0;
  consumableCooldownUntil = performance.now() + 900;
  const resumed = battle?.phase === 'reforge';
  const chapter = currentChapter();
  if (chapter.unlock && !unlockedSpells.includes(chapter.unlock)) unlockedSpells.push(chapter.unlock);
  if (resumed) {
    battle.resume(effect, equipment);
    before = '';
  } else {
    resetFight();
    battle = new Battle(effect, chapter, equipment, familiarArchive, unlockedSpells);
    if (tutorialStart) battle.tutorialDrill = 'logic';
  }
  const reflected = Boolean(chapter.secondSprite && battle.reforged);
  $('#enemy-sprite').src = `/assets/${reflected ? chapter.secondSprite : chapter.sprite}.webp`;
  $('#enemy-name').textContent = reflected ? chapter.secondName : chapter.enemy;
  $('#enemy-epithet').textContent = reflected ? '大頭貼認證通過' : chapter.epithet || '';
  $('.monster').dataset.reflected = String(reflected);
  setMonsterOrigin(reflected ? reflectedMonsterOrigin : chapter.origin);
  if (reflected) triggerMonsterEmerge();
  const { resonant, personal, mirrorReflector } = battle.bonuses;
  arena.dataset.weakness = resonant ? 'resonant' : personal ? 'personal' : mirrorReflector ? 'mirror' : '';
  selectHandMode(true);
  screen('fight', '');
  hideTip();
  hideMonsterSpeech();
  hideInnerThought();
  const onIntroDone = () => {
    if (document.body.dataset.screen !== 'fight' || !battle) return;
    if (finalActive) renderFinalAct();
    if (tutorialStart) {
      updateTutorialBanner();
      updateGestureHint();
    } else if (!finalActive && !chapter.isTutorial && chapter.unlock && !taughtChapters.has(chapter.id)) {
      startNewSpellDrill(chapter);
    }
  };
  if (!resumed || (reflected && chapter.id === 'mirror')) {
    startMonsterIntro({
      frames: reflected && chapter.id === 'mirror' ? 'mirrorShatter' : (!reflected && chapter.frames),
      screenTear: chapter.id === 'mirror' && !reflected,
      sprite: reflected ? chapter.secondSprite : chapter.sprite,
      room: chapter.room,
      orderLabel: reflected ? `${chapter.room} · 鏡面反轉` : (chapter.orderLabel || chapter.room),
      enemyName: reflected ? chapter.secondName : chapter.enemy,
      epithet: reflected ? '進出免刷卡，鏡頭認證通過' : (chapter.epithet || ''),
      glowColor: chapter.glowColor || '#efbd73',
      durationMs: chapter.isTutorial ? 1350 : 1950,
      onComplete: onIntroDone,
    });
  }
  lastFrame = null;
  vitalsDirty = true;
  renderFight();
  syncCombatHud();
  positionBattleVitals(true);
  arena.focus({ preventScroll: true });
}

function selectHandMode() {
  dualCombat = true;
  if (!battle) return;
  pointLock.update(null, 0);
  arena.dataset.handMode = 'dual';
  syncGuard();
  updateGestureHint();
}

function syncGuard() {
  const state = battle?.guarding ? 'armed' : battle?.shieldMs > 0 ? 'shield' : 'ready';
  arena.dataset.guard = state;
  document.body.dataset.guard = state;
}

function showGesturePicture(image, pose, direction = '', hand = 'right') {
  const key = pose === 'corridor' ? 'open' : pose;
  const left = hand === 'left' || !HAND_SPRITES.right[key];
  const src = key === 'pinch' && !left ? '/assets/hand-right-pinch.webp'
    : (left ? HAND_SPRITES.left[key] : HAND_SPRITES.right[key]) || HAND_SPRITES.right.open;
  if (image.getAttribute('src') !== src) image.src = src;
  image.dataset.flip = String(left && hand !== 'left');
  image.dataset.direction = direction;
  image.hidden = false;
}

function updateGestureHint(force = false) {
  const scene = document.body.dataset.screen;
  const handActive = Boolean(stream);
  let prompt;
  let priority = 1; // 3 = urgent (dodge / aim / tutorial), 2 = ready / item, 1 = normal

  if (['title', 'story', 'showcase', 'analyzing'].includes(scene) || vnSession) {
    prompt = null;
  } else if (tutorialPhase === 'manuscript-open' || tutorialPhase === 'manuscript-close') {
    priority = 3;
    prompt = {
      pose: 'pinch', second: 'pinch', hand: 'left',
      handLabel: '👌👌', badge: '步驟 1 / 4', tone: 'ready',
      primaryTag: '左 👌', secondaryTag: '右 👌', joiner: '+',
      title: tutorialPhase === 'manuscript-open' ? '👌👌 開啟手冊' : '👌👌 或 ✊ 收起手冊',
      label: '手冊內可查武器、法術與存檔',
    };
  } else if (tutorialPhase === 'dual-logic') {
    priority = 3;
    prompt = {
      pose: 'pinch', hand: 'right',
      handLabel: '👌', badge: '步驟 2 / 4', tone: 'nav',
      title: '👌 開始防禦練習',
      label: '左選法術/✊防禦 · 右🖐️施放',
    };
  } else if (tutorialPhase === 'guard-drill') {
    priority = 3;
    prompt = {
      pose: 'fist', hand: 'left',
      handLabel: '左 ✊', badge: '步驟 3 / 4', tone: 'guard',
      title: '左 ✊ 展開護盾！',
      label: '擋下稻草偶的一次揮擊',
    };
  } else if (tutorialPhase === 'cast-drill') {
    priority = 3;
    const readyToCast = (battle?.charge || 0) >= 0.25;
    prompt = readyToCast
      ? {
        pose: 'open', hand: 'right',
        handLabel: '右 🖐️', badge: '步驟 4 / 4', tone: 'ready',
        title: '右 🖐️ 轟出星火印！',
        label: '命中一次即可完成教學',
      }
      : {
        pose: 'open', hand: 'left',
        handLabel: '左 🖐️', badge: '步驟 4 / 4', tone: 'fire',
        title: '左 🖐️ 蓄力星火印',
        label: '蓄力後右 🖐️ 施放',
      };
  } else if (newSpellDrill) {
    priority = 3;
    const { spell, charge } = newSpellDrill;
    const g = spellGestures[spell];
    prompt = charge >= 0.65
      ? {
        pose: 'open', hand: 'right',
        handLabel: '右 🖐️', badge: '新法術確認', tone: 'ready',
        title: `右 🖐️ 施放${SPELLS[spell].name}`,
        label: '👌 可直接跳過',
      }
      : {
        pose: g.pose, hand: 'left',
        handLabel: `左 ${g.emoji}`, badge: '新法術解鎖', tone: spell,
        title: `左 ${g.emoji} ${SPELLS[spell].name}`,
        label: '蓄滿後右 🖐️ 施放（👌 跳過）',
      };
  } else if (scene === 'redemption' && redemptionBeat === 'signature' && handActive) {
    prompt = {
      pose: 'pinch', hand: 'right',
      handLabel: '👌', badge: '終幕', tone: 'nav',
      title: '👌 走向櫃檯',
      label: '前往撤回欄',
    };
  } else if (scene === 'redemption' && redemptionBeat === 'return' && handActive) {
    prompt = {
      pose: 'pinch', direction: 'down', hand: 'right',
      handLabel: '右 👌', badge: '驗證原件', tone: 'item',
      title: '👌 向下放下原件',
      label: '保持 👌 往下移動後鬆手',
    };
  } else if (scene === 'entry' && handActive) {
    prompt = {
      pose: 'pinch', hand: 'right',
      handLabel: '👌', badge: '魔杖登記', tone: 'nav',
      title: vision ? '👌 掃描實物' : '👌 進入演練',
      label: '舉日常小物入鏡生成專屬武器',
    };
  } else if (scene === 'scan' && handActive) {
    prompt = {
      pose: 'pinch', hand: 'right',
      handLabel: '📷', badge: '舉物入鏡', tone: 'item',
      title: '穩住自動拍 ／ 👌 立即拍',
      label: '✌️ 改用示範物品',
    };
  } else if (scene === 'equipped' || scene === 'result') {
    prompt = {
      pose: 'pinch', hand: 'right',
      handLabel: '👌', badge: scene === 'result' ? '再戰' : '迎戰', tone: 'nav',
      title: scene === 'result' ? '👌 重試本關' : '👌 開始迎戰',
      label: '👌👌 開啟變身手冊',
    };
  } else if (scene === 'reforge') {
    prompt = vision
      ? {
        pose: 'pinch', second: 'open', secondDirection: 'left', hand: 'both',
        handLabel: '重鑄', badge: '二階段', tone: 'item',
        primaryTag: '👌 續戰', secondaryTag: '👈揮翻面', joiner: '或',
        title: '翻面再鑑定 或 👌 續戰',
        label: '翻面可震裂鏡殼',
      }
      : {
        pose: 'pinch', hand: 'right',
        handLabel: '👌', badge: '續戰', tone: 'nav',
        title: '👌 繼續對戰',
        label: '迎戰照片本人',
      };
  } else if (scene === 'corridor') {
    prompt = {
      pose: 'corridor', direction: 'both', hand: 'both',
      handLabel: '🖐️', badge: '校園長廊', tone: 'nav',
      title: '🖐️ 左右揮掌前進',
      label: '每揮一次邁出一步',
    };
  } else if (scene === 'chapter-clear' && handActive) {
    prompt = {
      pose: 'pinch', hand: 'right', handLabel: '👌',
      badge: '終戰', tone: 'ready', title: '👌 推開契約門', label: '前往契約結算舞台',
    };
  } else if (scene === 'archive-choice' && handActive) {
    prompt = {
      pose: 'pinch', second: 'victory', hand: 'both',
      handLabel: '取捨', badge: '實物選擇', tone: 'item',
      primaryTag: '👌 沿用', secondaryTag: '✌️ 換物', joiner: '或',
      title: '👌 沿用原件 ／ ✌️ 換物',
      label: '沿用可延長反擊窗口',
    };
  } else if (scene === 'ending' && handActive) {
    prompt = {
      pose: 'pinch', hand: 'right',
      handLabel: '👌', badge: '終幕', tone: 'nav',
      title: '👌 回到標題',
      label: '可重玩或讀取存檔',
    };
  } else if (scene === 'fight' && battle) {
    const { phase, aim, interruptReady } = battle;
    const openingSpell = battle.itemOpening?.spell;
    const itemReady = battle.tactic;
    const suggestedSpell = [battle.weakness, currentChapter().unlock, ...unlockedSpells]
      .find((spell) => unlockedSpells.includes(spell) && spell !== battle.immunity) || 'fire';
    const safe = aim === 'left' ? 'right' : 'left';
    const safeEmoji = safe === 'left' ? '👈' : '👉';
    const safeLabel = safe === 'left' ? '左' : '右';

    if (['transfigure', 'won', 'lost', 'reforge'].includes(phase)) {
      prompt = null;
    } else if (battle.aimingLightning) {
      priority = 3;
      const laneEmoji = battle.bossLane === 'left' ? '👈 左' : battle.bossLane === 'right' ? '👉 右' : '☝️ 中';
      prompt = {
        pose: 'point', direction: battle.bossLane === 'center' ? 'center' : battle.bossLane, hand: 'right',
        handLabel: '⚡ 鎖定', badge: '瞬雷方位', tone: 'lightning',
        title: `右 ${laneEmoji} 瞄準弱點落雷！`,
        label: '打對本體方位觸發暴擊麻痺',
      };
    } else if (dodgePhases.includes(phase)) {
      // Chapter 4 stability fix: immediate, unified safe-side dodge cue (never hijacked by !pairedHands!)
      priority = 3;
      prompt = {
        pose: 'point',
        second: itemReady ? 'pinch' : undefined,
        direction: safe,
        hand: 'right',
        handLabel: `右 ${safeEmoji}`, badge: '⚠️ 抓擊閃避', tone: 'dodge',
        primaryTag: `${safeEmoji} ${safeLabel}閃`,
        secondaryTag: itemReady ? '右 👌 驗件' : '',
        joiner: '或',
        title: `右 ${safeEmoji} 往${safeLabel}閃避！`,
        label: itemReady ? `抓擊穿透防禦 · 或右 👌 ${itemReady.title}` : '抓擊穿透防禦（滿蓄 🤟 風印可切斷）',
      };
    } else if (openingSpell) {
      priority = 2;
      if (battle.chargeElement === openingSpell && interruptReady) {
        prompt = {
          pose: 'open', hand: 'right',
          handLabel: '右 🖐️', badge: '⚡ 追擊就緒', tone: 'ready',
          title: `右 🖐️ 轟出${SPELLS[openingSpell].name}！`,
          label: '趁破綻立即施放',
        };
      } else {
        const g = spellGestures[openingSpell];
        prompt = {
          pose: g.pose, hand: 'left',
          handLabel: `左 ${g.emoji}`,
          badge: `追擊 ${SPELLS[openingSpell].name}`, tone: openingSpell,
          title: `左 ${g.emoji} ${SPELLS[openingSpell].name}`,
          label: '蓄滿後右 🖐️ 追擊',
        };
      }
    } else if (itemReady) {
      priority = 2;
      prompt = {
        pose: 'pinch', hand: 'right',
        handLabel: '右 👌',
        badge: '✦ 實物破綻', tone: 'item',
        title: battle.chapter.id === 'mirror' ? '對準補光 → 右 👌' : `右 👌 ${itemReady.title}`,
        label: battle.chapter.id === 'mirror' ? '移物截光後比 👌' : '出示實物創造破綻',
      };
    } else if (battle.chargeElement === battle.immunity) {
      priority = 2;
      const g = spellGestures[suggestedSpell];
      prompt = {
        pose: g.pose, hand: 'left',
        handLabel: `左 ${g.emoji}`,
        badge: '免疫換招', tone: suggestedSpell,
        title: `左 ${g.emoji} 改用${SPELLS[suggestedSpell].name}`,
        label: `免疫${SPELLS[battle.immunity].name}`,
      };
    } else if (interruptReady) {
      priority = 2;
      const spec = SPELLS[battle.chargeElement];
      prompt = {
        pose: 'open', hand: 'right',
        handLabel: spec?.allowSwipeCast ? '右 🖐️/揮' : '右 🖐️',
        badge: '⚡ 破招就緒', tone: 'ready',
        title: spec?.requiresAim ? `右 🖐️ 鎖定${spec.name}方位！` : `右 🖐️ 施放${spec?.name || '法術'}！`,
        label: '可打斷敵方聚氣',
      };
    } else if (phase === 'windup' || phase === 'counter') {
      const g = spellGestures[suggestedSpell];
      prompt = {
        pose: g.pose, hand: 'left',
        handLabel: `左 ${g.emoji}`,
        badge: suggestedSpell === battle.weakness ? '弱點推薦' : '蓄力破招', tone: suggestedSpell,
        title: `左 ${g.emoji} ${SPELLS[suggestedSpell].name}`,
        label: '來不及則左 ✊ 完美格擋',
      };
    } else if (phase === 'staggered' || phase === 'exposed') {
      const spell = battle.chargeElement !== 'none' ? battle.chargeElement : suggestedSpell;
      const g = spellGestures[spell];
      prompt = {
        pose: g.pose, hand: 'left',
        handLabel: `左 ${g.emoji}`, badge: '✦ 破防爆發', tone: 'ready',
        title: `左 ${g.emoji} 蓄力 → 右 🖐️ 痛擊`,
        label: `推薦 ${SPELLS[spell].name}`,
      };
    } else if (stream && !pairedHands && (trackedHands.left || trackedHands.right)) {
      // Quiet low-priority reminder only during idle/recover so it NEVER hijacks dodge/cast cues!
      prompt = {
        pose: 'open', second: 'fist', hand: 'left',
        handLabel: '🙌', badge: '雙手分工', tone: 'nav',
        primaryTag: '左選技/✊盾', secondaryTag: '右🖐️施放', joiner: '+',
        title: '雙手入鏡更好操作',
        label: '左蓄力防禦 · 右施放實物',
      };
    } else {
      prompt = {
        pose: 'fist', hand: 'left',
        handLabel: '左 ✊', badge: '備戰', tone: 'guard',
        title: '左 ✊ 防禦待機',
        label: '👌👌 變身手冊',
      };
    }
  }

  if (!prompt) {
    gestureHint.hidden = true;
    lastHintPriority = 0;
    return;
  }

  // Anti-flicker debounce for non-urgent transitions during combat
  const now = performance.now();
  const nextSig = `${prompt.pose}|${prompt.direction || ''}|${prompt.title}|${prompt.tone || ''}`;
  if (!force && scene === 'fight' && gestureHint.dataset.sig && gestureHint.dataset.sig !== nextSig) {
    if (priority < 3 && priority <= lastHintPriority && now - lastHintRenderedAt < 520) {
      return;
    }
  }
  gestureHint.dataset.sig = nextSig;
  lastHintRenderedAt = now;
  lastHintPriority = priority;

  gestureHint.hidden = false;
  gestureHint.dataset.tone = prompt.tone || 'nav';
  gestureHint.dataset.dual = String(Boolean(prompt.second));

  const handPill = $('#gesture-hand-pill');
  const stageBadge = $('#gesture-stage-badge');
  const titleEl = $('#gesture-title');
  const captionEl = $('#gesture-caption');
  const secondarySlot = $('#gesture-slot-secondary');
  const joinerEl = $('#gesture-joiner');
  const primaryTag = $('#gesture-primary-tag');
  const secondaryTag = $('#gesture-secondary-tag');
  const motionCue = $('#gesture-motion-cue');

  if (handPill) {
    handPill.textContent = prompt.handLabel || (prompt.hand === 'left' ? '左' : prompt.hand === 'right' ? '右' : '雙手');
    handPill.dataset.hand = prompt.hand || 'both';
  }
  if (stageBadge) stageBadge.textContent = prompt.badge || '指引';

  showGesturePicture(firstGesture, prompt.pose, prompt.direction, prompt.hand);
  if (primaryTag) {
    primaryTag.textContent = prompt.primaryTag || '';
    primaryTag.hidden = !prompt.primaryTag;
  }

  if (prompt.second) {
    if (secondarySlot) secondarySlot.hidden = false;
    if (joinerEl) {
      joinerEl.textContent = prompt.joiner || '或';
      joinerEl.hidden = false;
    }
    if (secondaryTag) {
      secondaryTag.textContent = prompt.secondaryTag || '';
      secondaryTag.hidden = !prompt.secondaryTag;
    }
    showGesturePicture(secondGesture, prompt.second, prompt.secondDirection, 'right');
  } else {
    if (secondarySlot) secondarySlot.hidden = true;
    if (joinerEl) joinerEl.hidden = true;
    if (secondaryTag) secondaryTag.hidden = true;
    secondGesture.hidden = true;
  }

  if (motionCue) {
    const dir = prompt.direction || '';
    if (['left', 'right', 'both', 'down'].includes(dir) && !prompt.second) {
      motionCue.dataset.dir = dir;
      motionCue.textContent = dir === 'left' ? '❮❮' : dir === 'right' ? '❯❯' : dir === 'down' ? '︾' : '❮  ❯';
      motionCue.hidden = false;
    } else {
      motionCue.hidden = true;
      delete motionCue.dataset.dir;
    }
  }

  if (titleEl) titleEl.textContent = prompt.title || prompt.label || '';
  if (captionEl) captionEl.textContent = prompt.title ? (prompt.label || '') : '';
}

function queueCombatReaction() {
  // Active combat stays completely silent — dialogue is presented pre- and post-battle only.
}

function setCombatControls() {
  // Bottom combat skill & retreat buttons removed per Issue #6; compact skill strip is rendered in renderSkillStrip().
}

function renderFinalAct(withEntrance = false) {
  const act = battle.act;
  const index = String(battle.actIndex + 1);
  if (!act || arena.dataset.act === index) return;
  arena.dataset.act = index;
  $('#enemy-sprite').src = `/assets/${act.sprite}.webp`;
  setMonsterOrigin(act.origin);
  const label = $('#boss-stage');
  label.textContent = `${index} / ${finalChapter.acts.length} · ${act.title}`;
  label.hidden = false;
  vitalsDirty = true;
  const finishActIntro = () => {
    updateHandReflection(trackedHands);
    positionBattleVitals(true);
    const lines = battle.actIndex === 0 ? finalChapter.preBattleLines : [
      { kind: 'kyubey', mood: 'alert', voice: `kyubey-act${index}`, text: act.line },
    ];
    startVnSession({ title: `${finalChapter.room} · ${act.title}`, lines, finalLabel: '👌 迎戰', prominentFinal: true });
  };
  if (withEntrance) {
    startMonsterIntro({ frames: battle.actIndex === 1 ? 'kyubeyAwake' : undefined, sprite: act.sprite, room: finalChapter.room,
      orderLabel: `${index} / ${finalChapter.acts.length}`, enemyName: act.title, epithet: finalChapter.epithet,
      glowColor: finalChapter.glowColor, durationMs: 1450, onComplete: finishActIntro });
  } else finishActIntro();
}

function renderMonsterMotion(phase, aim) {
  const chapter = currentChapter();
  if (!motionChapters.has(chapter.id) || battle.reforged) return;
  const pose = ['sidestep', 'counter'].includes(phase) ? '-attack' : ['windup', 'echo'].includes(phase) ? '-ready' : '';
  const image = $('#enemy-sprite');
  const path = `/assets/${chapter.sprite}${pose}.webp`;
  if (image.getAttribute('src') !== path) image.src = path;
  image.dataset.reversed = String(chapter.id === 'archive' && pose === '-attack' && aim === 'left');
  if (chapter.id === 'flood') {
    const reflection = $('#flood-echo');
    const reflected = phase === 'tide-cue' ? `/assets/${chapter.sprite}-ready.webp` : path;
    if (reflection.getAttribute('src') !== reflected) reflection.src = reflected;
  }
}

function syncBattleScenery(phase, fx, spellHit) {
  const chapter = currentChapter();
  const setup = battle.itemOpening;
  const followup = spellHit && battle.lastTacticFollowup;
  let target;
  let presentation;
  if (setup?.original || followup?.original) {
    target = $('#contract-seal');
    if (setup?.original) presentation = target;
  }
  if (chapter.id === 'archive') {
    const pose = phase === 'sidestep-cue' ? 'reach' : phase === 'sidestep' ? 'grab'
      : setup ? 'inspect' : followup ? 'split' : '';
    returnerHand.hidden = !pose;
    returnerHand.dataset.pose = pose;
    returnerHand.dataset.side = battle.aim;
    if (setup || followup) {
      target = $('#palm-seal');
      if (setup) presentation = target;
    }
  }
  if (chapter.id === 'mirror') {
    if (setup) {
      arena.dataset.mirrorWorld = 'offset';
      $('#mirror-world-echo').src = $('#enemy-sprite').src;
    } else if (followup) {
      arena.dataset.mirrorWorld = 'revealed';
    } else if (phase !== 'reforge' && !(phase === 'recover' && arena.dataset.mirrorWorld === 'revealed')) {
      delete arena.dataset.mirrorWorld;
    }
    if (followup) target = $('#mirror-seam');
  }
  if (target) {
    const travel = spellTravelMs[fx.split('-')[1]] || 0;
    arena.style.setProperty('--impact-delay', `${travel}ms`);
  }
  return { target, presentation, proof: setup?.original ? records[0] : undefined };
}

function drawMirrorRoom() {
  if (!arena.dataset.mirrorWorld) return;
  const canvas = $('#mirror-world-3d');
  mirrorRoomLoad ??= import('./corridor-3d.js').then(({ createCorridor3D }) => {
    mirrorRoom = createCorridor3D(canvas);
    mirrorRoom.setChapter('mirror');
  }).catch(() => {});
  if (!mirrorRoom) return;
  const open = arena.dataset.mirrorWorld === 'revealed';
  const frameKey = `${open}/${canvas.clientWidth}/${canvas.clientHeight}`;
  if (canvas.dataset.frame === frameKey) return;
  mirrorRoom.draw({ progress: open ? .87 : .69, x: 0, y: 0, roll: 0 }, true);
  canvas.dataset.frame = frameKey;
}

function beginMonsterFarewell() {
  const defeated = battle;
  const chapter = currentChapter();
  monsterSpeechToken++;
  hideInnerThought();
  const depart = () => {
    if (battle !== defeated || document.body.dataset.screen !== 'fight') return;
    arena.dataset.departing = 'true';
    playSound('echo', .35);
    battleDeparture = { battle: defeated, due: animationClock + 770 };
  };
  const farewellVoice = finalActive ? 'kyubey-lastwords' : `${chapter.id}-last`;
  const postLines = chapter.postBattleLines?.length
    ? chapter.postBattleLines
    : chapter.lastWords
      ? [{ kind: finalActive ? 'kyubey' : 'monster', text: chapter.lastWords }]
      : [];
  if (postLines.length) {
    const lines = postLines.map((line, index) => index === 0 && chapter.lastWords && VOICE_MAP[farewellVoice]
      ? { ...line, text: chapter.lastWords, voice: farewellVoice }
      : line);
    startVnSession({
      title: `${chapter.room} · 戰後餘波`,
      lines,
      finalLabel: chapterIndex < chapters.length - 1 ? '👌 踏入長廊' : '👌 繼續',
      prominentFinal: true,
      onComplete: depart,
    });
  } else {
    depart();
  }
}

function finishMonsterDeparture() {
  const departure = battleDeparture;
  if (!departure || animationClock < departure.due) return;
  battleDeparture = undefined;
  if (battle !== departure.battle || document.body.dataset.screen !== 'fight') return;
  playSound('clear', .68);
  if (chapterIndex < chapters.length - 1) {
    startCorridor(currentChapter());
    autoSave();
  } else {
    resetFight();
    arena.dataset.state = 'won';
    if (finalActive) showRedemption('signature');
    else {
      showChapterVictory();
      autoSave();
    }
  }
}

function getMirrorCollision() {
  if (battle?.chapter.id !== 'mirror' || !battle.tactic || arenaIntroLock) return null;
  const stage = arena.getBoundingClientRect();
  if (!stage.width || !stage.height) return null;
  const monster = $('.monster');
  const sprite = monster.getBoundingClientRect();
  const hand = trackedHands.right || (!dualCombat && trackedHands.left);
  return mirrorCollision({
    width: stage.width,
    height: stage.height,
    eye: { x: sprite.left - stage.left + sprite.width * Number(monster.dataset.sourceX || .5),
      y: sprite.top - stage.top + sprite.height * Number(monster.dataset.sourceY || .45) },
    shape: artifactShape,
    item: equipment,
    aim: stream && hand ? 1 - hand.x : undefined,
    alternate: battle.aim,
  });
}

function renderFight(mirrorHit = null) {
  const { phase, ready, fx, aim, detail, bossHealth, round, effect, interruptReady } = battle;
  const state = `${phase}/${fx}/${round}/${effect}/${spellCastSeq}/${battle.actIndex}/${Boolean(battle.soakMs)}`;
  const hintKey = `${phase}/${aim}/${battle.chargeElement}/${Boolean(interruptReady)}`;
  if (state === before) {
    if (hintKey !== lastHintKey) {
      lastHintKey = hintKey;
      updateGestureHint();
    }
    return;
  }
  before = state;
  lastHintKey = hintKey;
  const newAction = renderedActionSeq !== spellCastSeq;
  renderedActionSeq = spellCastSeq;
  const spellHit = newAction && /^(cast|interrupt)-/.test(fx);
  syncGuard();
  if (finalActive && phase !== 'transfigure' && !document.body.dataset.intro) renderFinalAct();
  arena.dataset.state = phase;
  arena.dataset.fx = fx;
  document.body.dataset.fx = fx;
  arena.dataset.kind = effect;
  arena.dataset.lure = String(effect === 'lure' && ['windup', 'counter'].includes(phase));
  arena.dataset.aim = aim;
  arena.dataset.round = String(round);
  arena.dataset.original = String(Boolean(battle.itemOpening?.original));
  renderMonsterMotion(phase, aim);
  const immunity = battle.immunity;
  const weakness = battle.weakness;
  if (immunity) arena.dataset.immune = immunity;
  else delete arena.dataset.immune;
  if (weakness && weakness !== immunity) arena.dataset.elementWeakness = weakness;
  else delete arena.dataset.elementWeakness;
  const bossRule = $('#boss-rule');
  const enemyRule = immunity ? `當前免疫 · ${SPELLS[immunity].name}`
    : dodgePhases.includes(phase) ? '抓擊無法格擋' : phase === 'echo' ? '殘影 · 等本體現身' : battle.act?.rule || '';
  const openingHint = battle.itemOpening && `追擊 · ${SPELLS[battle.itemOpening.spell].name}`;
  const reactionHint = battle.tactic && `實物 · ${battle.tactic.title}`;
  const weaknessHint = weakness && weakness !== immunity && !openingHint && `弱點 · ${SPELLS[weakness].name}`;
  bossRule.textContent = [openingHint || reactionHint, enemyRule, weaknessHint, battle.soakMs > 0 && '浸濕 · 雷擊加成'].filter(Boolean).join(' ／ ');
  bossRule.hidden = !bossRule.textContent;
  const attackCue = $('#attack-cue');
  const cues = currentChapter().attackCues;
  const cue = currentChapter().id === 'bells' && phase === 'echo' ? '07:59 · 下一位答到'
    : cues && ['tide-cue', 'windup', 'counter'].includes(phase) ? `組員回覆「${cues[(round - 1) % cues.length]}」`
    : finalActive && dodgePhases.includes(phase) ? '縫線裂開 · 黑觸手逼近' : '';
  attackCue.textContent = cue;
  attackCue.hidden = !cue;
  audio.setPhase(phase === 'staggered' ? 'exposed' : phase);
  const isArenaReady = Boolean(ready || phase === 'exposed' || phase === 'staggered' || interruptReady);
  arena.classList.toggle('ready', isArenaReady);
  document.body.dataset.arenaReady = String(isArenaReady);
  setCombatControls(phase);
  updateGestureHint();
  const scenery = syncBattleScenery(phase, fx, spellHit);
  if (fx !== 'none') {
    battleEffects.trigger(fx, arena, artifact, animationClock, equipment.dominantColor, { ...scenery, mirrorHit });
    if (fx.startsWith('lure-')) arena.dataset.broken = fx.slice(5);
  }
  if (spellHit) {
    triggerMonsterShaken();
    if (battle.lastElementWeakness) {
      arena.classList.remove('element-hit');
      void arena.offsetWidth;
      arena.style.setProperty('--element-delay', `${spellTravelMs[fx.split('-')[1]] || 0}ms`);
      arena.classList.add('element-hit');
    }
  }
  setHealth(battle.playerHp, bossHealth);
  syncCombatHud();
  if (phase === 'lost') {
    playSound(fx);
    equip(true);
    return;
  }
  if (phase === 'won' || phase === 'reforge' || phase === 'transfigure') {
    const next = () => {
      if (phase === 'transfigure') {
        renderFinalAct(true);
        setHealth(battle.playerHp, battle.bossHp);
      } else if (phase === 'reforge') {
        showRefine();
      } else {
        beginMonsterFarewell();
      }
    };
    $('#battle-status').textContent = detail;
    if (spellHit) {
      playSound(fx);
      afterImpact(fx, 3, next);
    } else if (pendingImpact) {
      pendingImpact = { ...pendingImpact, priority: 3, action: next };
    } else if (!battleDeparture && !monsterSpeechDone) next();
    return;
  }
  // Tutorial Step 3 -> Step 4 & Step 4 -> Free Fight progression
  if (tutorialPhase === 'guard-drill' && battle.tutorialBlockedCount >= 1) {
    tutorialPhase = 'cast-drill';
    battle.tutorialDrill = 'cast';
    playSound('ready', .7);
    updateTutorialBanner();
    updateGestureHint();
  } else if (tutorialPhase === 'cast-drill' && battle.tutorialHitCount >= 1) {
    onboardingCompleted = true;
    taughtChapters.add('tutorial');
    tutorialPhase = null;
    battle.tutorialDrill = null;
    if (tutorialBanner) {
      tutorialBanner.dataset.complete = 'true';
      $('#tutorial-step-badge').textContent = '教學完成';
      $('#tutorial-step-title').textContent = '所有基礎手勢都學會了！';
      $('#tutorial-step-desc').textContent = '現在自由使用星火印與實物擊倒參考文獻稻草偶吧！';
      $('#tutorial-progress-fill').style.width = '100%';
      $('#tutorial-progress-label').textContent = '完成';
      setTimeout(() => {
        if (!tutorialPhase && !newSpellDrill && tutorialBanner) tutorialBanner.hidden = true;
      }, 2200);
    }
    autoSave();
    updateGestureHint();
  }
  const aimLabel = aim === 'left' ? '左' : '右';

  let title = '';
  let body = detail;
  if (phase === 'echo') {
    playSound('echo');
    title = '冷光試探';
    body = '等冷光殘影散開再出手。';
  } else if (phase === 'tide-cue') {
    playSound('echo', .48, { pan: aim === 'left' ? -.6 : .6 });
    title = `水面倒影先轉向${aimLabel}側`;
  } else if (phase === 'sidestep-cue') {
    playSound('sidestep', .92, { pan: aim === 'left' ? -.92 : .92, maxDelay: .14 });
    title = `${currentChapter().enemy}即將出手`;
  } else if (phase === 'sidestep') {
    title = `${currentChapter().enemy}撲向${aimLabel}側`;
    body = `往${aim === 'left' ? '右' : '左'}閃開抓擊！`;
  } else if (phase === 'staggered') {
    playSound('staggered');
    title = fx === 'interrupt-fire' ? '星焰破招成功' : fx === 'interrupt-lightning' ? '閃雷破招成功' : '攻勢已被打斷';
    body ||= '趁硬直破防狀態繼續蓄力痛擊！';
    if (fx.startsWith('interrupt-')) {
      playSound(fx);
    }
  } else if (phase === 'windup' || phase === 'counter') {
    if (ready) playSound('ready');
    if (newAction) playSound(fx);
    if (fx.startsWith('evade-')) playSound(fx);
    title = '敵方聚氣中';
    body ||= '蓄力達到門檻可打斷攻擊。';
  } else if (phase === 'exposed') {
    playSound(fx);
    title = battle.itemOpening?.title || '對方露出破綻';
  } else {
    const grabbed = fx.startsWith('grab-');
    if (fx !== 'none') playSound(fx);
    if (fx === 'cast-fire') {
      title = '星火印命中';
    } else if (fx === 'cast-lightning') {
      title = '瞬雷裂印命中';
    } else if (fx === 'guard') {
      title = '左手握拳防禦成功';
      body = '護盾減傷生效，準備反擊。';
    } else if (grabbed) {
      title = '遭到攫取';
    } else if (fx === 'miss') {
      title = '遭到正面重擊';
    } else {
      title = '怪物重整架勢';
    }
  }
  if (fx === 'resist') {
    playSound('resist');
    body = detail;
  }
  $('#battle-status').textContent = [title, body].filter(Boolean).join('。');
}

function activeInputStance() {
  if (holdInput.guard) return 'guard';
  const heldSpell = unlockedSpells.find((spell) => holdInput[spell]);
  if (heldSpell) return heldSpell;
  if (!stream || !tracker) return 'idle';
  const hand = trackedHands.left;
  if (hand?.pose === 'fist') return 'guard';
  const spell = unlockedSpells.find((element) => spellGestures[element].pose === hand?.pose);
  if (spell && (spell !== 'water' || pointingTarget(hand, video.videoWidth / video.videoHeight) === 'up')) return spell;
  return 'idle';
}

function castChargedSpell({ viaSwipe = false } = {}) {
  if (!battle || manuscript.open || game.dataset.speaker || vnSession || arenaIntroLock || document.body.dataset.screen !== 'fight') return false;
  if (battle.charge < 0.08) return false;
  const castResult = battle.releaseCast({ viaSwipe });
  if (castResult === 'aiming') {
    lightningAimHover = { lane: null, since: 0 };
    playGestureSfx('aim-start');
    syncCombatHud();
    updateGestureHint(true);
    return true;
  }
  if (castResult) {
    spellCastSeq++;
    renderFight();
    syncCombatHud();
  }
  return Boolean(castResult);
}

function fireLightningAtLane(lane) {
  if (!battle?.aimingLightning) return false;
  lightningAimHover = { lane: null, since: 0 };
  const ok = battle.confirmLightningAim(lane);
  if (ok) {
    spellCastSeq++;
    renderFight();
    syncCombatHud();
    updateGestureHint(true);
  }
  return ok;
}

function triggerConsumable() {
  if (!battle || manuscript.open || game.dataset.speaker || vnSession || arenaIntroLock || document.body.dataset.screen !== 'fight') return false;
  const collision = getMirrorCollision();
  if (collision && !collision.count) {
    $('#battle-status').textContent = '實物還沒碰到鏡光。等光束接觸輪廓再捏合。';
    return false;
  }
  if (!battle.useConsumable(collision?.count)) return false;
  spellCastSeq++;
  renderFight(collision);
  syncCombatHud();
  return true;
}

function strike(side) {
  if (!battle || manuscript.open || game.dataset.speaker || vnSession || arenaIntroLock) return;
  if (!dodgePhases.includes(battle.phase)) {
    castChargedSpell();
    return;
  }
  if (side === battle.aim) showInnerThought('聲音和紅光指的是危險的一側。轉向另一邊！', 2400);
  battle.activate(side);
  renderFight();
  syncCombatHud();
}

function handlePointing(hands, now, aspect) {
  const dodging = dodgePhases.includes(battle.phase);
  if (!dodging) {
    $('#aim-reticle').hidden = true;
    pointLock.update(null, 0);
    return;
  }
  const pointer = dualCombat ? trackedHands.right : hands.find(({ pose }) => pose === 'point');
  const pointed = pointingTarget(pointer, aspect);
  const target = ['left', 'right', 'center'].includes(pointed) ? pointed : null;
  const locked = pointLock.update(target, now, 160);
  const reticle = $('#aim-reticle');
  reticle.hidden = !target;
  if (!target) return;
  const required = battle.aim === 'left' ? 'right' : 'left';
  reticle.dataset.target = target;
  reticle.dataset.lock = locked && target === required && battle.phase === 'sidestep' ? 'ready' : 'aiming';
  if (!locked) return;
  if (target === required) {
    pointLock.spent = true;
    strike(target);
  } else if (target === battle.aim) {
    coach('往紅光或風聲的另一側指，不必揮動手臂。');
  }
}

function holdGestureTrigger(key, active, holdMs, now, action) {
  if (!active) {
    if (gestureNavState.key === key) gestureNavState = { key: '', since: 0 };
    return false;
  }
  if (gestureNavState.key !== key) {
    gestureNavState = { key, since: now };
    return false;
  }
  if (now - gestureNavState.since >= holdMs) {
    gestureNavState = { key: '', since: 0 };
    readyAt = now + 950;
    action();
    return true;
  }
  return false;
}

function handleManuscriptGesture(hands, gestures, now) {
  if (document.body.dataset.screen === 'title' || document.body.dataset.screen === 'analyzing' || confirmDialog?.open) return false;
  const pinches = hands.filter((hand) => hand.pose === 'pinch');
  if (!pinches.length) dualPinchLatched = false;
  if (pinches.length === 2) {
    dualPinchSince ??= now;
    if (!dualPinchLatched && now - dualPinchSince >= 280) {
      dualPinchLatched = true;
      if (manuscript.open) closeManuscript();
      else openManuscript();
    }
    return true;
  }
  dualPinchSince = null;
  if (dualPinchLatched) return true;
  if (!manuscript.open) return false;

  // Support single-hand ✊ hold to return from sub-panel or close manuscript back to game!
  const fistBar = $('#manuscript-fist-bar');
  const hasFist = hands.some((h) => h.pose === 'fist') && !(trackedHands.left && ['point', 'victory', 'three'].includes(trackedHands.left.pose));
  if (hasFist && now >= readyAt) {
    if (!manuscriptFistHold.since) {
      manuscriptFistHold = { since: now, lastTickAt: now };
      playGestureSfx('select');
    }
    const targetMs = manuscriptSubMode === 'main' ? MANUSCRIPT_BACK_MS : 950;
    const elapsed = now - manuscriptFistHold.since;
    const pct = Math.min(100, Math.round((elapsed / targetMs) * 100));
    if (fistBar) fistBar.style.setProperty('--hold-pct', `${pct}%`);
    if (now - manuscriptFistHold.lastTickAt >= 260) {
      manuscriptFistHold.lastTickAt = now;
      playGestureSfx('hold-tick', { progress: pct / 100 });
    }
    if (elapsed >= targetMs) {
      manuscriptFistHold = { since: 0, lastTickAt: 0 };
      if (fistBar) fistBar.style.setProperty('--hold-pct', '0%');
      readyAt = now + 700;
      playGestureSfx('back');
      if (manuscriptSubMode !== 'main') setManuscriptView('main');
      else closeManuscript();
    }
    return true;
  }
  if (manuscriptFistHold.since) {
    manuscriptFistHold = { since: 0, lastTickAt: 0 };
    if (fistBar) fistBar.style.setProperty('--hold-pct', '0%');
  }

  handleMenuGestures(manuscriptSubMode === 'main' ? 'manuscript-main' : 'manuscript-slots', now);
  return true;
}

function handleRedemptionGestures(hands, gestures, now) {
  if (now < readyAt) return;
  if (redemptionBeat === 'signature') {
    if (gestures.includes('pinch') || gestures.includes('right')) {
      playGestureSfx('ok');
      approachContract();
    }
    return;
  }
  if (redemptionBeat === 'return') {
    if (returnPinch && now - returnPinch.started > 1900) returnPinch = undefined;
    if (!returnPinch) {
      const hand = hands.find(({ stablePose, y }) => stablePose === 'pinch' && y <= .75);
      if (hand) returnPinch = { id: hand.id, y: hand.y, started: now, lowered: false };
      return;
    }
    const hand = hands.find(({ id }) => id === returnPinch.id);
    if (!hand) return;
    if (hand.pose === 'pinch' && hand.y >= returnPinch.y + .13) returnPinch.lowered = true;
    if (hand.stablePose && hand.stablePose !== 'pinch') {
      if (returnPinch.lowered && hand.y >= returnPinch.y + .09) returnOriginal();
      else returnPinch = undefined;
    }
    return;
  }
  if (redemptionBeat !== 'invite' || reflectionSyncAt !== undefined) return;

  const palms = hands.filter(({ stablePose }) => stablePose === 'open');
  const spread = palms.length === 2 && Math.abs(palms[0].x - palms[1].x) >= .22
    && Math.abs(palms[0].y - palms[1].y) <= .36;
  const message = spread ? '再用力拉開一點！' : palms.length === 2 ? '🖐️🖐️ 把契約拉向兩側' : '雙手 🖐️ 向兩側拉開契約';
  const instruction = $('#embrace-instruction');
  if (instruction.textContent !== message) instruction.textContent = message;
  embraceHint.dataset.tracking = spread ? 'open' : 'waiting';
  if (!spread || now - lastEmbraceSample > 220) embraceStartedAt = undefined;
  lastEmbraceSample = now;
  if (!spread) return;
  embraceStartedAt ??= now;
  if (now - embraceStartedAt >= 580) tearContract();
}

function handleGestures(hands, gestures, now, aspect) {
  const screenName = document.body.dataset.screen;
  const primary = trackedHands.left || trackedHands.right || hands[0];
  const pose = primary?.pose || 'rest';

  if (screenName === 'title') {
    if (!cameraCalibrated) {
      if (stream && tracker && (gestures.includes('pinch') || hands.some((h) => h.pose === 'pinch'))) {
        playGestureSfx('ok');
        completeCalibration();
      }
      return;
    }
    if (now >= readyAt) handleMenuGestures('title', now);
    return;
  }

  if (screenName === 'showcase') {
    if (now >= readyAt) {
      if (gestures.includes('pinch')) {
        readyAt = now + 800;
        playGestureSfx('ok');
        confirmShowcase();
      } else if (gestures.includes('fist')) {
        readyAt = now + 800;
        playGestureSfx('back');
        retakeShowcase();
      }
    }
    return;
  }

  if (screenName === 'redemption') {
    handleRedemptionGestures(hands, gestures, now);
    return;
  }

  if (screenName === 'corridor') {
    if (gestures.includes('left') || gestures.includes('right')) stepCorridor();
    return;
  }

  if (screenName !== 'fight' && now >= readyAt && hands.length) {
    if (screenName === 'story') {
      if (gestures.includes('pinch')) {
        readyAt = now + 520;
        advancePrologue();
        return;
      }
      if (gestures.includes('fist')) {
        readyAt = now + 520;
        prevPrologueLine();
        return;
      }
    } else if (screenName === 'entry') {
      if (gestures.includes('pinch')) {
        readyAt = now + 900;
        playGestureSfx('ok');
        if (stream && vision) beginScan();
        else startDemo();
        return;
      }
    } else if (screenName === 'equipped' || screenName === 'result') {
      if (tutorialPhase === 'manuscript-open') return;
      if (gestures.includes('pinch')) {
        readyAt = now + 800;
        playGestureSfx('ok');
        startFight();
        return;
      }
    } else if (screenName === 'reforge') {
      const refinement = $('[data-action="refine"]');
      if (refinement && gestures.includes('left')) {
        readyAt = now + 950;
        playGestureSfx('select');
        refine();
        return;
      }
      if (gestures.includes('pinch')) {
        readyAt = now + 800;
        playGestureSfx('ok');
        startFight();
        return;
      }
    } else if (screenName === 'chapter-clear') {
      if (gestures.includes('pinch') || gestures.includes('right')) {
        readyAt = now + 850;
        playGestureSfx('ok');
        enterFinalStage();
        return;
      }
    } else if (screenName === 'archive-choice') {
      if (holdGestureTrigger('archive-swap', pose === 'victory', 620, now, () => {
        playGestureSfx('select');
        ($('[data-action="swap-gear"]') || $('[data-action="demo"]'))?.click();
      })) return;
      if (gestures.includes('pinch')) {
        readyAt = now + 850;
        playGestureSfx('ok');
        $('[data-action="keep-gear"]')?.click();
        return;
      }
    } else if (screenName === 'ending') {
      if (gestures.includes('pinch')) {
        readyAt = now + 850;
        playGestureSfx('ok');
        showTitleScreen();
        return;
      }
    }
  }

  if (!battle || screenName !== 'fight') return;

  // Tutorial Step 2: wait for 👌 to advance from dual-logic explanation to guard drill
  if (tutorialPhase === 'dual-logic') {
    if (now >= readyAt && gestures.includes('pinch')) {
      readyAt = now + 650;
      playGestureSfx('ok');
      advanceOnboardingFromLogic();
    }
    return;
  }

  // Subsequent Chapters New-Spell Quick Check
  if (newSpellDrill) {
    const rightPose = trackedHands.right?.pose || 'rest';
    if (now >= readyAt && gestures.includes('pinch')) {
      playGestureSfx('ok');
      finishNewSpellDrill(true);
      prevRightPose = rightPose;
      return;
    }
    if (newSpellDrill.charge >= 0.65 && rightPose === 'open' && prevRightPose !== 'open') {
      finishNewSpellDrill(false);
    }
    prevRightPose = rightPose;
    return;
  }

  // Lightning Directional Aim Mode: point 👉 / 👈 / ☝️ with right hand to drop targeted lightning!
  if (battle.aimingLightning) {
    const pointer = trackedHands.right || hands[0];
    let lane = null;
    if (pointer) {
      const pt = pointingTarget(pointer, aspect);
      if (pt === 'left' || pt === 'right') lane = pt;
      else if (pt === 'up' || pt === 'center') lane = 'center';
      else if (pointer.pose === 'point' || pointer.pose === 'open') {
        const mx = 1 - pointer.x;
        lane = mx < 0.36 ? 'left' : mx > 0.64 ? 'right' : 'center';
      }
    }
    if (lane !== lightningAimHover.lane) {
      lightningAimHover = { lane, since: now };
      if (lane) playGestureSfx('aim-lock', { pan: lane === 'left' ? -0.6 : lane === 'right' ? 0.6 : 0 });
    }
    const lockMs = battle.weapon?.style === 'prism_focus' ? 120 : 210;
    if (lane && now - lightningAimHover.since >= lockMs) {
      castCooldownUntil = now + 450;
      fireLightningAtLane(lane);
    }
    prevRightPose = trackedHands.right?.pose || 'rest';
    return;
  }

  const right = trackedHands.right;
  const rightPose = right?.pose || 'rest';
  if (rightPose !== 'pinch') {
    rightPinchSince = null;
    rightPinchUsed = false;
  }
  const mayUseItem = now >= readyAt && now >= consumableCooldownUntil && battle.canUseItem && !tutorialPhase;
  if (rightPose === 'pinch') rightPinchSince ??= now;
  if (mayUseItem && rightPinchSince !== null && !rightPinchUsed && now - rightPinchSince >= 230) {
    rightPinchUsed = true;
    prevRightPose = rightPose;
    playGestureSfx('ok');
    consumableCooldownUntil = now + (triggerConsumable() ? 950 : 180);
    return;
  }

  const dodging = dodgePhases.includes(battle.phase);
  handlePointing(hands, now, aspect);
  if (dodging) {
    const safeSide = battle.aim === 'left' ? 'right' : 'left';
    // Allow high-charge Wind cast/swipe to slice incoming grab!
    if (battle.chargeElement === 'wind' && battle.charge >= 0.45 && now >= castCooldownUntil
      && ((rightPose === 'open' && prevRightPose !== 'open') || gestures.includes('left') || gestures.includes('right'))) {
      castCooldownUntil = now + 420;
      castChargedSpell({ viaSwipe: true });
      prevRightPose = rightPose;
      return;
    }
    if (dodgePhases.includes(battle.phase) && gestures.includes(safeSide)) strike(safeSide);
    prevRightPose = rightPose;
    return;
  }
  if (now < readyAt) {
    prevRightPose = rightPose;
    return;
  }
  if (tutorialPhase === 'guard-drill') {
    prevRightPose = rightPose;
    return;
  }

  // Swipe cast for Wind spell OR Gale Blade weapon!
  const swiped = gestures.includes('left') || gestures.includes('right');
  const canSwipeCast = battle.chargeElement === 'wind' || battle.weapon?.style === 'swipe_burst';
  if (swiped && canSwipeCast && battle.charge >= 0.12 && now >= castCooldownUntil) {
    castCooldownUntil = now + (battle.weapon?.style === 'swipe_burst' ? 320 : 420);
    castChargedSpell({ viaSwipe: true });
    prevRightPose = rightPose;
    return;
  }

  if (battle.charge >= 0.12 && rightPose === 'open' && prevRightPose !== 'open' && now >= castCooldownUntil) {
    castCooldownUntil = now + 450;
    castChargedSpell();
  }
  prevRightPose = rightPose;
}

function updateHandReflection(hands, now = performance.now()) {
  const scene = document.body.dataset.screen;
  const endingScene = scene === 'redemption' && ['return', 'invite'].includes(redemptionBeat);
  const double = scene === 'fight' && finalActive && arena.dataset.act === '2' && !document.body.dataset.intro && !arena.dataset.departing;
  handReflection.hidden = !endingScene && !double;
  if (handReflection.hidden) {
    lastReflectionSample = undefined;
    return;
  }
  const synced = endingScene && reflectionSyncAt !== undefined;
  handReflection.dataset.mode = synced ? 'synced' : double ? 'lead' : 'holding';
  const item = $('#reflection-item');
  const originalPhoto = endingScene && records[0]?.photo;
  item.dataset.cutout = String(Boolean(endingScene && records[0]?.cutout));
  item.hidden = !originalPhoto;
  if (originalPhoto && item.getAttribute('src') !== originalPhoto) item.src = originalPhoto;
  else if (!originalPhoto) item.removeAttribute('src');
  for (const side of ['left', 'right']) {
    const hand = hands[side];
    const previous = lastReflectionSample?.[side];
    const delta = now - (lastReflectionSample?.at ?? now);
    const advance = double && delta > 0 && delta < 230 ? Math.min(2, 135 / delta) : 0;
    const dx = hand && previous ? Math.max(-.16, Math.min(.16, (hand.x - previous.x) * advance)) : 0;
    const dy = hand && previous ? Math.max(-.13, Math.min(.13, (hand.y - previous.y) * advance)) : 0;
    const image = $(`#reflection-${side}`);
    const pose = synced ? 'open' : endingScene && side === 'right' ? 'pinch' : hand?.pose || 'rest';
    const src = endingScene && !synced && side === 'right' ? '/assets/hand-left-pinch.webp' : HAND_SPRITES[side][pose] || HAND_SPRITES[side].rest;
    if (image.getAttribute('src') !== src) image.src = src;
    const echoX = hand ? (hand.x + dx - (side === 'left' ? .73 : .27)) * 65 : 0;
    image.style.setProperty('--echo-x', `${echoX}%`);
    if (side === 'right') item.style.setProperty('--echo-x', `${echoX * 1.6}%`);
    image.style.setProperty('--echo-y', `${endingScene && !synced && side === 'right' ? -14 : hand ? (hand.y + dy - .6) * 55 : 0}%`);
    const playerHand = $(`.hand-${side}`);
    if (endingScene) playerHand.dataset.embrace = String(synced);
  }
  lastReflectionSample = { ...hands, at: now };
}

function moveVirtualHands(hands) {
  let left = hands.find((hand) => hand.side === 'left') || null;
  let right = hands.find((hand) => hand.side === 'right') || null;
  if (hands.length === 2 && (!left || !right)) {
    const sorted = [...hands].sort((a, b) => b.x - a.x);
    left = sorted[0];
    right = sorted[1];
  }
  trackedHands = { left, right };
  pairedHands = hands.length === 2;
  for (const [side, hand] of [['left', left], ['right', right]]) {
    const glove = $(`.hand-${side}`);
    glove.dataset.pose = hand?.pose || 'rest';
    glove.style.setProperty('--dx', hand ? `${((1 - hand.x) - (side === 'left' ? .27 : .73)) * 22}vw` : '0px');
    glove.style.setProperty('--dy', hand ? `${(hand.y - .62) * 27}vh` : '0px');
    const wrist = hand?.landmarks[0];
    const bend = wrist ? Math.max(-27, Math.min(27, (wrist.x - hand.x) * 290)) : 0;
    glove.style.setProperty('--bend', `${bend}deg`);
  }
  applyHandVisuals();
  updateHandReflection(trackedHands);
}

function readHands(now) {
  if (!tracker || !stream || video.readyState < 2 || lastVideoTime === video.currentTime || now - lastDetection < 60) return;
  lastDetection = now;
  lastVideoTime = video.currentTime;
  try {
    const result = tracker.detectForVideo(video, now);
    const aspect = video.videoWidth / video.videoHeight;
    const scene = document.body.dataset.screen;
    const openPalmTravel = scene === 'story' || scene === 'corridor' || scene === 'chapter-clear'
      || scene === 'redemption' && redemptionBeat === 'signature';
    const { hands, gestures } = gestureReader.read(result, now, aspect, openPalmTravel);

    // Full interaction lock while Kyubey is appraising the item
    if (scene === 'analyzing') {
      drawHands(canvas, video, hands);
      setTracking('鑑定鎖定中…');
      return;
    }

    drawHands(canvas, video, hands);
    moveVirtualHands(hands);

    const poseLabels = { open: '🖐️', victory: '✌️', fist: '✊', pinch: '👌', point: '☝️', thumb: '👍', three: '🤟', neutral: '…' };
    const lText = trackedHands.left ? `左${poseLabels[trackedHands.left.pose] || ''}` : '';
    const rText = trackedHands.right ? `右${poseLabels[trackedHands.right.pose] || ''}` : '';
    setTracking(hands.length ? [lText, rText].filter(Boolean).join(' · ') : '將手伸入鏡中');

    // Confirm dialog gesture hold (👌 1.5s confirm / ✊ 1.5s cancel)
    if (handleConfirmDialogGestures(hands, now)) return;

    if (transformSplash && !transformSplash.hidden) {
      if (now >= readyAt && gestures.includes('pinch')) {
        readyAt = now + 520;
        playGestureSfx('ok');
        finishTransformSplash();
      }
      return;
    }
    if (document.body.dataset.intro) {
      if (now >= readyAt && gestures.includes('pinch')) {
        readyAt = now + 520;
        playGestureSfx('ok');
        advanceMonsterIntro();
      }
      return;
    }

    // Unified VN overlay (in-game Kyubey & pre/post-battle narratives): 👌 next, ✊ prev
    if (vnSession) {
      if (handleManuscriptGesture(hands, gestures, now)) return;
      if (now >= readyAt) {
        if (gestures.includes('pinch')) {
          readyAt = now + 520;
          advancePrologue();
        } else if (gestures.includes('fist')) {
          readyAt = now + 520;
          prevPrologueLine();
        }
      }
      return;
    }

    if (game.dataset.speaker) {
      if (now >= speakerReadyAt && gestures.includes('pinch')) {
        playGestureSfx('ok');
        dismissSpeaker();
      }
      return;
    }

    arena.classList.toggle('lit', hands.length > 0);
    if (hands.length) {
      arena.style.setProperty('--hand-x', `${(1 - hands[0].x) * 100}%`);
      arena.style.setProperty('--hand-y', `${hands[0].y * 100}%`);
    }
    const swipe = gestures.find((gesture) => gesture === 'left' || gesture === 'right');
    if (swipe) swipeFeedback = { direction: swipe, until: now + 480 };

    if (handleManuscriptGesture(hands, gestures, now)) {
      rightPinchSince = null;
      rightPinchUsed = false;
      return;
    }
    if (scene === 'scan') {
      checkStable(hands, now);
      if (now >= readyAt) {
        const soloPose = (trackedHands.left || trackedHands.right || hands[0])?.pose;
        if (gestures.includes('pinch')) {
          readyAt = now + 950;
          playGestureSfx('ok');
          capture();
        } else {
          holdGestureTrigger('scan-demo', soloPose === 'victory', 850, now, startDemo);
        }
      }
    } else handleGestures(hands, gestures, now, aspect);
  } catch {
    tracker.close();
    tracker = null;
    trackerRequest = null;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    arena.classList.remove('lit');
    moveVirtualHands([]);
    setTracking('手勢偵測中止，請重開鏡頭');
  }
}

function positionBattleVitals() {
  vitalsDirty = false;
}

function frame(now) {
  if (!document.hidden && (manuscript.open || confirmDialog?.open || game.dataset.speaker || vnSession)) {
    lastFrame = null;
    lastAnimation = undefined;
    readHands(now);
  } else if (!document.hidden && !guide.open) {
    if (lastAnimation !== undefined) animationClock += Math.min(now - lastAnimation, 160);
    lastAnimation = now;
    const sc = document.body.dataset.screen;
    if (sc === 'redemption') {
      if (redemptionBeat === 'invite' && reflectionSyncAt !== undefined && animationClock >= reflectionSyncAt) showRedemption('embrace');
      if (redemptionBeat === 'embrace' && animationClock >= redemptionEndsAt) showEnding();
    } else if (sc === 'corridor') {
      const dt = lastFrame !== null ? Math.min(now - lastFrame, 160) : 0;
      lastFrame = now;
      const previous = corridorWalk.progress;
      const pose = corridorWalk.tick(dt, holdWalk);
      if (pose.progress !== previous) {
        drawCorridorPose(pose);
        updateCorridorHud();
        if (pose.contact) playSound('evade', .24, { pan: pose.contact * .3 });
        if (pose.progress >= 1) finishCorridor();
      }
      syncCombatHud();
    } else if (battle && sc === 'fight') {
      const emerging = arenaIntroLock || Boolean(document.body.dataset.intro);
      const dt = lastFrame !== null ? Math.min(now - lastFrame, 160) : 0;
      lastFrame = now;
      if (dt > 0 && !emerging) {
        if (newSpellDrill) {
          const leftHand = trackedHands.left;
          const matchPose = spellGestures[newSpellDrill.spell]?.pose;
          const isHolding = Boolean(holdInput[newSpellDrill.spell])
            || (leftHand?.pose === matchPose && (newSpellDrill.spell !== 'water' || pointingTarget(leftHand, video.videoWidth / video.videoHeight) === 'up'));
          if (isHolding) {
            newSpellDrill.charge = Math.min(1, newSpellDrill.charge + dt / (SPELLS[newSpellDrill.spell].chargeSec * 900));
          } else {
            newSpellDrill.charge = Math.max(0, newSpellDrill.charge - dt / 2400);
          }
          updateTutorialBanner();
          updateGestureHint();
        } else if (tutorialPhase !== 'dual-logic') {
          battle.setLeftStance(activeInputStance(), dt);
          battle.tick(dt);
          if (tutorialPhase === 'guard-drill' || tutorialPhase === 'cast-drill') {
            updateTutorialBanner();
          }
        }
      }
      renderFight();
      drawMirrorRoom();
      syncCombatHud();
      if (!emerging && vitalsDirty) positionBattleVitals();
      if (emerging) {
        const windupLabel = $('#boss-windup-label');
        if (windupLabel) windupLabel.textContent = document.body.dataset.intro === 'showcase' ? `${currentChapter().enemy} · 現身` : '登場中';
      }
    } else if (['entry', 'equipped', 'result', 'reforge', 'archive-choice', 'chapter-clear'].includes(sc)) {
      syncCombatHud();
    }
    const arenaVisible = ['entry', 'equipped', 'fight', 'result', 'reforge', 'archive-choice', 'chapter-clear', 'corridor'].includes(sc);
    if (arenaVisible) {
      const aim = sc === 'fight' && getMirrorCollision();
      mirrorContacts.hidden = !aim;
      if (aim && mirrorContacts.dataset.count !== String(aim.count)) {
        mirrorContacts.dataset.count = String(aim.count);
        mirrorContacts.textContent = `光束接觸 ${aim.count} / 2`;
      }
      battleEffects.setMirrorAim(aim || null, artifactShape ? $('#artifact-photo') : null, battle?.phase === 'counter');
      battleEffects.draw(animationClock);
    }
    flushImpact();
    finishMonsterDeparture();
    readHands(now);
  } else {
    lastFrame = null;
    lastAnimation = undefined;
  }
  requestAnimationFrame(frame);
}

panel.addEventListener('click', (event) => {
  switch (event.target.closest('[data-action]')?.dataset.action) {
    case 'title-start':
      void unlockAudioAndScore().then(() => playSound('popup', .68));
      showPrologue(0);
      break;
    case 'title-skip':
      metGuide = true;
      void unlockAudioAndScore();
      enterCampaign(true);
      break;
    case 'camera':
      storyPlaying = false;
      clearTimeout(storyTimer);
      if (!soundOn) $('#sound').click();
      void openCamera(false);
      break;
    case 'enter':
      if (stream && vision) beginScan();
      else if (stream) startDemo();
      else void openCamera(true);
      break;
    case 'demo': startDemo(); break;
    case 'upload': upload.click(); break;
    case 'capture': capture(); break;
    case 'back': back(); break;
    case 'refine': refine(); break;
    case 'start': startFight(); break;
    case 'story-prev': showPrologue(storyIndex - 1); break;
    case 'story-next': advancePrologue(); break;
    case 'story-enter-scan':
      metGuide = true;
      void unlockAudioAndScore();
      enterCampaign(true);
      break;
    case 'story-play': storyPlaying = !storyPlaying; showPrologue(storyIndex); break;
    case 'story-skip': showPrologue(prologue.length - 1); break;
    case 'walk-step': stepCorridor(); break;
    case 'keep-gear':
      familiarArchive = true;
      archiveChoice = false;
      equip();
      break;
    case 'swap-gear':
      if (stream && video.readyState >= 2) beginScan();
      else void openCamera(true);
      break;
    case 'final-stage': enterFinalStage(); break;
    case 'redemption-next': approachContract(); break;
    case 'redemption-return': returnOriginal(); break;
    case 'embrace': tearContract(); break;
    case 'redemption-finish': showEnding(); break;
    case 'open-manuscript': openManuscript(); break;
    case 'restart':
      showTitleScreen();
      break;
  }
});

$('#btn-calibrate-camera')?.addEventListener('click', () => {
  void unlockAudioAndScore();
  void openCamera(false);
});
$('#btn-title-new')?.addEventListener('click', () => {
  if (!cameraCalibrated) return;
  startNewGame();
});
vnBox?.addEventListener('click', (event) => {
  if (event.target.closest('button')) return;
  advancePrologue();
});
$('#vn-prev')?.addEventListener('click', (event) => {
  event.stopPropagation();
  prevPrologueLine();
});
$('#vn-skip')?.addEventListener('click', (event) => {
  event.stopPropagation();
  finishVnTypewriter();
  if (vnSession) {
    closeVnSession(false);
    return;
  }
  metGuide = true;
  enterCampaign(true);
});
$('#btn-showcase-confirm')?.addEventListener('click', () => confirmShowcase());
$('#btn-showcase-retake')?.addEventListener('click', () => retakeShowcase());

// Lightning directional lane click fallback
lightningLanes?.addEventListener('click', (event) => {
  const btn = event.target.closest('.lane-beacon');
  if (btn?.dataset.lane) fireLightningAtLane(btn.dataset.lane);
});

// Collapsed top-right system popover menu sync
function closeSysMenu() {
  if (sysMenu?.matches(':popover-open')) sysMenu.hidePopover?.();
}
sysMenu?.addEventListener('toggle', (event) => {
  sysMenuTrigger?.setAttribute('aria-expanded', String(event.newState === 'open'));
});

$('#manuscript-opt-main')?.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-opt-action]');
  if (!btn) return;
  const action = btn.dataset.optAction;
  if (action === 'save') {
    setManuscriptView('save');
  } else if (action === 'load') {
    setManuscriptView('load');
  } else if (action === 'title') {
    const yes = await askConfirm('回到標題畫面', '確定要回到標題畫面嗎？未手動儲存的戰鬥進度將會遺失。');
    if (yes) {
      if (manuscript.open) manuscript.close();
      showTitleScreen();
    }
  }
});
$('#manuscript-slot-back')?.addEventListener('click', () => setManuscriptView('main'));

manuscriptTab.addEventListener('click', () => openManuscript());
$('#manuscript-close').addEventListener('click', closeManuscript);
manuscript.addEventListener('close', () => {
  if (pendingLesson) taughtChapters.add(pendingLesson.id);
  pendingLesson = null;
  delete manuscript.dataset.closing;
  delete document.body.dataset.manuscriptOpen;
  clearMenuGestureHold();
  manuscriptTab.classList.remove('returned');
  requestAnimationFrame(() => manuscriptTab.classList.add('returned'));
  readyAt = performance.now() + 480;
  gestureReader.tracks.clear();
  lastFrame = null;
  lastAnimation = undefined;
  duckScore();
  queueStory();
  if (tutorialPhase === 'manuscript-close') {
    startOnboardingCombatSteps();
    return;
  }
  if (document.body.dataset.screen === 'fight') arena.focus({ preventScroll: true });
});

upload.addEventListener('change', async () => {
  const file = upload.files[0];
  upload.value = '';
  if (!file) return;
  if (file.size > 20_000_000) {
    revealTip('這張照片太大了', '請選擇 20 MB 以下的照片。');
    return;
  }
  const previousPanel = panel.firstElementChild;
  try {
    const image = await createImageBitmap(file);
    const data = jpeg(image, [0, 0, image.width, image.height], false);
    image.close();
    if (previousPanel === panel.firstElementChild) void analyze(data);
  } catch {
    if (previousPanel === panel.firstElementChild) revealTip('我讀不到這張照片', '請試試另一張 JPG、PNG 或 WebP。');
  }
});

$('#full').addEventListener('click', () => {
  closeSysMenu();
  if (document.fullscreenElement) void document.exitFullscreen();
  else fullscreen();
});
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement);
  $('#full').setAttribute('aria-pressed', active);
  $('#full').textContent = active ? '⛶ 退出全螢幕' : '⛶ 全螢幕';
});
$('#camera-off').addEventListener('click', () => disableCamera());
$('#lens').addEventListener('click', () => {
  closeSysMenu();
  if (!mirror.hidden) disableCamera();
  else void openCamera();
});
window.addEventListener('blur', () => {
  holdInput = {};
  pointerHold = null;
});
$('#tip-close').addEventListener('click', () => {
  stopVoice();
  hideTip();
});
$('#monster-speech-close').addEventListener('click', hideMonsterSpeech);
speakerShade.addEventListener('click', dismissSpeaker);
window.addEventListener('resize', () => {
  vitalsDirty = true;
  refreshCachedHandPositions();
  positionSpeaker();
  if (document.body.dataset.screen === 'corridor' && corridorPose) drawCorridorPose(corridorPose);
});
corridorCanvas.addEventListener('webglcontextlost', () => {
  corridor3D = null;
  delete corridorPortal.dataset.renderer;
});

$('#guide-open').addEventListener('click', () => {
  closeSysMenu();
  if (!canTalkToGuide()) return;
  if (!$('#conversation').children.length) appendDialogue('Q 比', guideHint());
  hideTip();
  document.body.dataset.guideOpen = 'true';
  audio.updateChargeHum(false);
  guide.showModal();
  duckScore();
});
$('#guide-quick-chips')?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-quick-q]');
  if (!btn || guiding) return;
  const field = $('#guide-question');
  if (field) {
    field.value = btn.dataset.quickQ;
    $('#guide-form')?.requestSubmit();
  }
});
$('#guide-close').addEventListener('click', () => guide.close());
guide.addEventListener('close', () => {
  delete document.body.dataset.guideOpen;
  duckScore();
  lastFrame = null;
  lastAnimation = undefined;
  scan.stableSince = 0;
  gestureReader.tracks.clear();
  pointLock.update(null, 0);
  queueStory();
});
$('#guide-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const field = $('#guide-question');
  const question = field.value.trim();
  if (!question || guiding) return;
  guiding = true;
  const send = $('#guide-form button');
  send.disabled = true;
  field.value = '';
  appendDialogue('你', question);
  let answer = guideHint();
  let live = false;
  try {
    if (vision) {
      const response = await fetch('/api/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, context: guideContext(), history: dialogue.slice(-6) }),
        signal: AbortSignal.timeout(18_000),
      });
      if (response.ok) {
        const result = await response.json();
        if (result.answer) {
          answer = result.answer;
          live = true;
        }
      }
    }
  } catch {
    // Local tips remain available if the provider is slow or unavailable.
  } finally {
    dialogue.push({ role: 'user', text: question }, { role: 'model', text: answer });
    dialogue = dialogue.slice(-6);
    appendDialogue(live ? 'Q 比' : 'Q 比 · 提示', answer);
    guiding = false;
    send.disabled = false;
  }
});
$('#sound').addEventListener('click', async () => {
  closeSysMenu();
  const button = $('#sound');
  button.disabled = true;
  try {
    if (!soundOn) await audio.unlock();
    soundOn = !soundOn;
    audio.setMuted(!soundOn);
    button.setAttribute('aria-pressed', soundOn);
    button.textContent = soundOn ? '🔇 關閉聲音' : '🔊 開啟聲音';
    if (soundOn) {
      updateScore();
      duckScore();
      void Promise.allSettled([...new Set([...Object.values(SFX_MAP), ...Object.values(VOICE_MAP)])].map((file) => audio.loadBuffer(file)));
    } else {
      stopVoice();
    }
  } catch {
    revealTip('音效尚未開啟', '目前的瀏覽器無法播放音效。');
  } finally {
    button.disabled = false;
  }
});

laptopPopupClose?.addEventListener('click', () => {
  if (document.body.dataset.screen === 'story' && storyIndex === 0) advancePrologue();
});
transformSplash?.addEventListener('click', () => {
  finishTransformSplash();
});
bossIntroSplash?.addEventListener('click', () => {
  advanceMonsterIntro();
});
$('#fourth-wall-close')?.addEventListener('click', () => stopFourthWallEgg());
arena?.addEventListener('click', () => {
  if (['stills', 'sprite', 'tear'].includes(document.body.dataset.intro)) advanceMonsterIntro();
});

// Gameplay keyboard shortcuts intentionally removed per Issue #6 (gesture-first + pointer menu fallback).

document.addEventListener('visibilitychange', () => {
  embraceStartedAt = undefined;
  returnPinch = undefined;
  lastFrame = null;
  lastAnimation = undefined;
  holdInput = {};
  holdWalk = false;
  pointerHold = null;
  audio.updateChargeHum(false);
  scan.stableSince = 0;
  gestureReader.tracks.clear();
  pointLock.update(null, 0);
  queueStory();
});
window.addEventListener('pagehide', () => disableCamera());
loadChapter();
showTitleScreen();
requestAnimationFrame(frame);
async function checkConnection() {
  const badge = $('#connection');
  try {
    const response = await fetch('/api/status', { cache: 'no-store', signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const status = await response.json();
    vision = status.vision === true;
    if (Array.isArray(status.sceneVideos)) {
      for (const stem of status.sceneVideos) availableSceneVideos.add(stem);
    }
    badge.textContent = vision ? 'Gemini 已設定' : '本機正常・Gemini 未設定';
  } catch {
    vision = false;
    badge.textContent = '遊戲伺服器未回應';
  } finally {
    $('#connection').classList.toggle('live', vision);
    if (document.body.dataset.screen === 'entry') entryActions();
  }
}
window.addEventListener('online', checkConnection);
void checkConnection();
