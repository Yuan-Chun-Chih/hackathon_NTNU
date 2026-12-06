import { Battle, SPELLS } from './battle.js';
import { GestureReader, loadHandTracker, mirrorPoint, drawHands, pointingTarget, PointLock } from './hands.js';
import { BattleEffects, spellTravelMs } from './effects.js';
import { CorridorWalk } from './walk.js';
import { drawGesture } from './gesture-prompts.js';
import { chapters, hiddenChapter, prologue, redemption, secondVisit } from './campaign.js';
import { battleBonuses, consumableSpec } from './item-traits.js';
import { AbyssalAudioEngine, BGM_TRACKS, SFX_MAP } from './audioEngine.js';

const $ = (selector) => document.querySelector(selector);
const game = $('#game');
const corridorCanvas = $('#corridor-3d');
const corridorPortal = $('#corridor-portal');
const panel = $('#panel');
const storyScene = $('#story-scene');
const arena = $('#arena');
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
const aiFirstGesture = $('#gesture-ai-first');
const aiSecondGesture = $('#gesture-ai-second');
const monsterSpeech = $('#monster-speech');
const speakerShade = $('#speaker-shade');
const speakerMonster = $('#speaker-monster');
const sceneVeil = $('#scene-veil');
const innerThought = $('#inner-thought');
const manuscript = $('#manuscript');
const manuscriptTab = $('#manuscript-open');
const spellGestures = {
  fire: { pose: 'open', label: '張掌', use: '蓄滿容易破招，命中後持續灼燒。', key: '1' },
  lightning: { pose: 'victory', label: '食指和中指比 V', use: '很快達到破招門檻，適合抓住短破綻。', key: '2' },
  water: { pose: 'point', label: '單伸食指朝上', use: '浸濕敵人，下一次有效雷擊增加三成傷害。', key: '3' },
  stone: { pose: 'thumb', label: '握拳豎起拇指', use: '命中後短暫形成護壁。', key: '4' },
  wind: { pose: 'three', label: '伸出食指、中指、無名指', use: '最快蓄力，適合閃過抓擊後立即反擊。', key: '5' },
};
const guidePortraits = ['calm', 'alert', 'grief', 'relief'];
const motionChapters = new Set(['bells', 'flood', 'mirror', 'archive']);
const completionKey = 'abyssal-cleared-v1';
let completedRun = false;
try { completedRun = localStorage.getItem(completionKey) === 'true'; } catch { /* This tab can still track completion. */ }
let secondRun = completedRun;
let hiddenActive = false;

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
const GRIMOIRE_SKETCHES = {
  open: '/assets/sketch-open-fire.webp',
  victory: '/assets/sketch-victory-lightning.webp',
  fist: '/assets/sketch-fist-guard.webp',
  cast: '/assets/sketch-right-cast.webp',
  pinch: '/assets/sketch-pinch.webp',
  point: '/assets/sketch-point-left.webp',
  corridor: '/assets/sketch-walk-corridor.webp',
};
for (const sideMap of Object.values(HAND_SPRITES)) {
  for (const url of new Set(Object.values(sideMap))) {
    const preload = new Image();
    preload.src = url;
  }
}
for (const url of Object.values(GRIMOIRE_SKETCHES)) {
  const preload = new Image();
  preload.src = url;
}
const audio = new AbyssalAudioEngine('/audio');
const EMERGE_VIDEOS = {
  bells: '/assets/emerge-bells.mp4',
  flood: '/assets/emerge-flood.mp4',
  mirror: '/assets/emerge-mirror.mp4',
  archive: '/assets/emerge-archive.mp4',
  surety: '/assets/emerge-surety.mp4',
};
const preloadedVideos = new Set();
const dodgePhases = ['sidestep-cue', 'sidestep'];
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
  { objectName: '不鏽鋼湯匙', title: '匙面折光', effect: 'reflect', material: 'metal', sizeClass: 'small', dominantColor: '#BBC8D4', application: '放大亮面匙身的反光，將光束送回守衛的眼核。' },
  { objectName: '鑰匙圈', title: '回聲誘導', effect: 'lure', material: 'metal', sizeClass: 'small', dominantColor: '#BC9C6F', personalItem: true, soundSource: true, application: '放大金屬環碰撞的聲音，把守衛引去另一側石柱。' },
  { objectName: '瓦楞紙板', title: '紙幕突襲', effect: 'veil', material: 'paper-wood', sizeClass: 'large', dominantColor: '#B68354', opaque: true, application: '放大不透光的紙板，遮住守衛視線，趁它失焦追擊。' },
  { objectName: '透明水瓶', title: '瓶壁水霧', effect: 'reflect', material: 'plastic', sizeClass: 'medium', dominantColor: '#98C2D7', consumableKind: 'steam_douse', application: '借瓶壁的水霧抹去倒影，讓守衛朝錯側出手。' },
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
let arenaVideoToken = 0;
let arenaVideoLock = false;
let arenaVideoTimer;
let storyVideoToken = 0;
let storyVideoTimer;
let lastMonsterReaction = -Infinity;
let lastCoaching = -Infinity;
let dialogue = [];
let guiding = false;
let chapterIndex = 0;
let storyIndex = 0;
let storyPlaying = false;
let storyTimer;
let metGuide = false;
let handPreference = 'auto';
let dualCombat = false;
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

const currentChapter = () => hiddenActive ? hiddenChapter : chapters[chapterIndex];
const canTalkToGuide = () => {
  const scene = document.body.dataset.screen;
  if (hiddenActive) return scene === 'ending';
  return scene === 'story' ? Boolean(prologue[storyIndex].meeting) : metGuide;
};
const canEnterHidden = () => secondRun && !hiddenActive && chapterIndex === chapters.length - 1
  && document.body.dataset.screen === 'chapter-clear';
const SOUND_ALIAS = {
  'cast-fire': 'strike',
  'cast-lightning': 'reflect',
  'interrupt-fire': 'forge',
  'interrupt-lightning': 'reforge',
  'cast-water': 'veil', 'interrupt-water': 'veil',
  'cast-stone': 'reflect', 'interrupt-stone': 'forge',
  'cast-wind': 'evade', 'interrupt-wind': 'evade', resist: 'veil',
  guard: 'veil',
  staggered: 'veil',
  consumable: 'forge',
};

function playSound(kind, volume = 1, options) {
  const mapped = SOUND_ALIAS[kind] || kind;
  if (soundOn && SFX_MAP[mapped]) void audio.playSfx(mapped, volume, options).catch(() => {});
}

function updateScore() {
  const scene = document.body.dataset.screen;
  if (!soundOn) return;
  const track = ['story', 'redemption', 'ending'].includes(scene) ? 'prologue' : currentChapter().id;
  void audio.playBgm(track).catch(() => {});
  const upcoming = track === 'prologue' ? 'bells' : chapters[chapterIndex + 1]?.id;
  if (upcoming) void audio.loadBuffer(BGM_TRACKS[upcoming]).catch(() => {});
}

function duckScore() {
  const narration = ['story', 'redemption', 'ending', 'chapter-clear'].includes(document.body.dataset.screen);
  audio.duckBgm(narration || guide.open || manuscript.open || Boolean(game.dataset.speaker));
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
  speakerTimer = setTimeout(dismissSpeaker, Math.max(3900, Math.min(9800, length * 118)));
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

function openManuscript(lesson = null) {
  if (manuscript.open || guide.open || !unlockedSpells.length) return;
  dismissSpeaker();
  pendingLesson = lesson;
  manuscript.dataset.lesson = String(Boolean(lesson));
  $('#manuscript-chapter').textContent = lesson ? `${lesson.room} · 新法術` : '已學會的法術';
  $('#manuscript-title').textContent = lesson ? SPELLS[lesson.unlock].name : '煉金手稿';
  $('#manuscript-close').textContent = lesson ? '單手捏合收起' : '雙手同時捏合收起';
  drawGesture($('#manuscript-pinch-left'), 'pinch', '', 'left');
  if (!lesson) drawGesture($('#manuscript-pinch-right'), 'pinch', '', 'right');
  $('#manuscript-rule').textContent = currentChapter().rule || currentChapter().arrival;
  const list = $('#manuscript-spells');
  list.replaceChildren();
  const visible = lesson ? [lesson.unlock] : unlockedSpells;
  for (const spell of visible) {
    const item = document.createElement('li');
    const icon = document.createElement('canvas');
    icon.width = icon.height = 120;
    icon.setAttribute('aria-hidden', 'true');
    const { pose, label, use } = spellGestures[spell];
    drawGesture(icon, pose, '', 'left');
    const copy = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = SPELLS[spell].name;
    copy.append(name, `左手${label}。${use}`);
    item.append(icon, copy);
    list.append(item);
  }
  holdInput = {};
  holdWalk = false;
  embraceStartedAt = undefined;
  lastFrame = null;
  pointLock.update(null, 0);
  $('#aim-reticle').hidden = true;
  manuscript.showModal();
  duckScore();
}

function teachChapter() {
  const chapter = currentChapter();
  if (!chapter.unlock || taughtChapters.has(chapter.id)) return false;
  if (!unlockedSpells.includes(chapter.unlock)) unlockedSpells.push(chapter.unlock);
  manuscriptTab.hidden = false;
  openManuscript(chapter);
  return true;
}

function closeManuscript() {
  if (!manuscript.open || manuscript.dataset.closing === 'true') return;
  if (!manuscript.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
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
  ], { duration: 320, easing: 'cubic-bezier(.42,0,.7,.9)', fill: 'forwards' });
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

function stopArenaVideo(immediate = false) {
  arenaVideoToken++;
  clearTimeout(arenaVideoTimer);
  arenaVideoLock = false;
  delete arena.dataset.videoActive;
  const clip = $('#monster-emerge-video');
  if (!clip) return;
  clip.onended = null;
  clip.onerror = null;
  clip.pause();
  if (immediate) {
    clip.hidden = true;
    delete clip.dataset.fading;
    return;
  }
  clip.dataset.fading = 'true';
  const token = arenaVideoToken;
  setTimeout(() => {
    if (token !== arenaVideoToken) return;
    clip.hidden = true;
    delete clip.dataset.fading;
  }, 440);
}

function playArenaVideo(src, maxDurationMs = 3600, { lockCombat = false } = {}) {
  const clip = $('#monster-emerge-video');
  if (!src || !clip || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    stopArenaVideo(true);
    return false;
  }
  const token = ++arenaVideoToken;
  clearTimeout(arenaVideoTimer);
  arenaVideoLock = lockCombat;
  arena.dataset.videoActive = 'true';
  delete clip.dataset.fading;
  clip.hidden = false;
  clip.muted = true;
  if (!clip.getAttribute('src') || clip.getAttribute('src') !== src) clip.src = src;
  clip.currentTime = 0;
  const finish = () => {
    if (token !== arenaVideoToken) return;
    stopArenaVideo(false);
  };
  clip.onended = finish;
  clip.onerror = () => {
    if (token !== arenaVideoToken) return;
    stopArenaVideo(true);
  };
  arenaVideoTimer = setTimeout(finish, maxDurationMs);
  void clip.play()?.catch?.(() => {
    if (token === arenaVideoToken) stopArenaVideo(true);
  });
  return true;
}

function stopStoryVideo(immediate = false) {
  storyVideoToken++;
  clearTimeout(storyVideoTimer);
  const clip = $('#story-video');
  if (!clip) return;
  clip.onended = null;
  clip.onerror = null;
  clip.pause();
  if (immediate) {
    clip.hidden = true;
    delete clip.dataset.fading;
    return;
  }
  clip.dataset.fading = 'true';
  const token = storyVideoToken;
  setTimeout(() => {
    if (token !== storyVideoToken) return;
    clip.hidden = true;
    delete clip.dataset.fading;
  }, 400);
}

function playStoryVideo(src, maxDurationMs = 4600) {
  const clip = $('#story-video');
  if (!src || !clip || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    stopStoryVideo(true);
    return false;
  }
  const token = ++storyVideoToken;
  clearTimeout(storyVideoTimer);
  delete clip.dataset.fading;
  clip.hidden = false;
  clip.muted = true;
  if (!clip.getAttribute('src') || clip.getAttribute('src') !== src) clip.src = src;
  clip.currentTime = 0;
  const finish = () => {
    if (token !== storyVideoToken) return;
    stopStoryVideo(false);
  };
  clip.onended = finish;
  clip.onerror = () => {
    if (token !== storyVideoToken) return;
    stopStoryVideo(true);
  };
  storyVideoTimer = setTimeout(finish, maxDurationMs);
  void clip.play()?.catch?.(() => {
    if (token === storyVideoToken) stopStoryVideo(true);
  });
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

function showMonsterSpeech({ text, tone = 'eerie', clueHint = '' }) {
  if (!monsterSpeech || !text) return;
  const toneLabels = { eerie: '低語', shaken: '動搖', defiant: '警戒', revealing: '真相' };
  monsterSpeech.hidden = false;
  monsterSpeech.dataset.tone = tone;
  $('#monster-speech-name').textContent = currentChapter().enemy;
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
  if (['story', 'ending', 'scan', 'analyzing'].includes(document.body.dataset.screen)) return;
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
  if (monsterSpeech) monsterSpeech.hidden = true;
  clearSpeaker('monster');
}

async function requestMonsterReaction({ trigger = 'opening', question = '', weaknessHit = false, weaknessReason = '' } = {}) {
  if (hiddenActive) return null;
  if (trigger !== 'chat' && game.dataset.speaker) return null;
  const now = performance.now();
  if (trigger === 'counter' && now - lastMonsterReaction < 15000) return null;
  lastMonsterReaction = now;
  const chapter = currentChapter();
  const token = ++monsterSpeechToken;
  const fallbackText = weaknessHit ? chapter.weaknessReply : chapter.openingLine;
  if (trigger === 'opening' || weaknessHit) {
    showMonsterSpeech({
      text: fallbackText,
      tone: weaknessHit ? 'shaken' : 'eerie',
      clueHint: weaknessHit ? '手中的實物正克制這名守衛' : '',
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
    if (result?.speech) {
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
  if (changed) {
    dismissSpeaker();
    pendingImpact = undefined;
    gestureNavState = { key: '', since: 0 };
    readyAt = Math.max(readyAt, performance.now() + 750);
  }
  if (name !== 'redemption') {
    delete document.body.dataset.redemption;
    embraceHint.hidden = true;
    stopStoryVideo(true);
  }
  if (name !== 'fight' && !(name === 'equipped' && hiddenActive)) stopArenaVideo(true);
  returnProof.hidden = name !== 'redemption' || redemptionBeat !== 'return';
  if (name !== 'ending') delete document.body.dataset.ending;
  storyScene.hidden = !['story', 'redemption', 'ending'].includes(name);
  $('#story-caption').hidden = !['story', 'redemption'].includes(name);
  $('#guide-open').hidden = !canTalkToGuide();
  if (['story', 'redemption', 'ending', 'scan', 'analyzing', 'chapter-clear'].includes(name)) {
    hideMonsterSpeech();
    hideInnerThought();
  }
  if (name !== 'fight') $('#aim-reticle').hidden = true;
  ledger.hidden = name !== 'ending';
  $('.combat-controls').hidden = name === 'fight' ? false : true;
  panel.hidden = name === 'fight';
  panel.innerHTML = markup;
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
  const tip = $('#guide-tip');
  tip.dataset.center = centered ? 'true' : 'false';
  tip.dataset.mood = mood;
  $('.guide-portrait').src = `/assets/ember-elf-silver-${guidePortraits.includes(mood) ? mood : 'calm'}.webp`;
  tip.hidden = false;
  $('#tip-heading').textContent = title;
  $('#tip-text').textContent = text;
  const followup = $('#tip-detail');
  followup.hidden = !detail;
  followup.textContent = detail;
  focusSpeaker('guide', title.length + text.length + detail.length + (persistent ? 12 : 0));
}

function hideTip() {
  const tip = $('#guide-tip');
  tip.hidden = true;
  tip.dataset.center = 'false';
  delete tip.dataset.reflection;
  clearSpeaker('guide');
}

function coach(text) {
  const time = performance.now();
  if (time - lastCoaching < 4400) return;
  lastCoaching = time;
  revealTip('看守衛的動作', text);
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
  if (hiddenActive && document.body.dataset.screen === 'ending') return '謝謝你把筆交給我。光還在，只是我再也不用拿自己的名字去點燈了。';
  if (document.body.dataset.screen === 'chapter-clear') return currentChapter().clue;
  if (battle?.phase === 'echo' || dodgePhases.includes(battle?.phase)) return currentChapter().arrival;
  if (battle?.phase === 'reforge') return '試著翻轉物品，再讓煉金鏡辨識你剛露出的那一面，也能重新充能手邊的實物效果。';
  if (!equipment) return '找一件有明顯外形或材質的日常物品，把手和物品放進金框。我會根據這一關的怪物告訴你怎麼用。';
  return `${currentChapter().rule || currentChapter().arrival} 雙手捏合可翻開手稿，查看已學會的法術。`;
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
  seals.setAttribute('aria-label', `${chapter.enemy} 護甲 ${bHp} / ${bMax}`);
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

function getHandCanvasPositions() {
  const arenaRect = arena.getBoundingClientRect();
  if (!arenaRect.width || !arenaRect.height) return { leftPos: null, rightPos: null };
  const lRect = $('.hand-left')?.getBoundingClientRect();
  const rRect = $('.hand-right')?.getBoundingClientRect();
  const leftPos = lRect && lRect.width
    ? [(lRect.left - arenaRect.left + lRect.width * 0.48) / arenaRect.width, (lRect.top - arenaRect.top + lRect.height * 0.34) / arenaRect.height]
    : null;
  const rightPos = rRect && rRect.width
    ? [(rRect.left - arenaRect.left + rRect.width * 0.48) / arenaRect.width, (rRect.top - arenaRect.top + rRect.height * 0.34) / arenaRect.height]
    : null;
  return { leftPos, rightPos };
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

function syncCombatHud() {
  const chargeHud = $('#charge-hud');
  const chargeLabel = $('#charge-label');
  const chargeBar = $('#charge-bar');
  const windupBar = $('#boss-windup-bar');
  const windupLabel = $('#boss-windup-label');
  const consumableBtn = $('#use-consumable');
  const leftHand = $('.hand-left');
  const scene = document.body.dataset.screen;
  const active = Boolean(battle && scene === 'fight');
  const showAmbient = ['entry', 'equipped', 'fight', 'result', 'reforge', 'archive-choice', 'chapter-clear', 'corridor'].includes(scene);
  const { leftPos, rightPos } = getHandCanvasPositions();

  applyHandVisuals();

  if (!active) {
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
    if (chargeLabel) chargeLabel.textContent = scene === 'corridor' ? '揮手穿越通道' : '依手稿的手勢蓄力';
    if (scene !== 'corridor') {
      if (windupBar) windupBar.style.width = '0%';
      if (windupLabel) windupLabel.textContent = '守衛觀察中';
    }
    if (consumableBtn) {
      consumableBtn.disabled = true;
      consumableBtn.textContent = '使用實物 (0) [F]';
    }
    return;
  }

  const { chargeElement, charge, interruptReady, guarding, shieldMs, bossChargeProgress, consumable, itemUses, phase, playerHp, bossHp } = battle;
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

  const pct = Math.round(charge * 100);
  if (chargeHud) {
    chargeHud.dataset.element = chargeElement;
    chargeHud.dataset.ready = String(interruptReady);
  }
  if (chargeBar) chargeBar.style.width = `${pct}%`;
  if (chargeLabel) {
    if (guarding) chargeLabel.textContent = dodgePhases.includes(phase) ? '抓擊無法防禦，往安全側閃' : '防禦中';
    else if (shieldMs > 0 && chargeElement === 'none') chargeLabel.textContent = '煉金結界護盾運作中';
    else if (SPELLS[chargeElement]) {
      const spec = SPELLS[chargeElement];
      chargeLabel.textContent = interruptReady ? `${spec.name} ${pct}% · ${dualCombat ? '右手張掌' : '捏合'}施放` : `${spec.name} ${pct}%（${Math.round(spec.interruptThreshold * 100)}% 可破招）`;
    } else {
      chargeLabel.textContent = unlockedSpells.length < 2 ? '張掌蓄火' : '用左手選擇法術';
    }
  }

  if (windupBar) windupBar.style.width = `${Math.round((bossChargeProgress || 0) * 100)}%`;
  if (windupLabel) {
    if (phase === 'staggered') windupLabel.textContent = '動作已被打斷——硬直連擊窗口！';
    else if (phase === 'exposed') windupLabel.textContent = '守衛破防露出空隙！';
    else if (phase === 'windup' || phase === 'counter') windupLabel.textContent = '守衛正在聚力攻擊——高蓄力法術可打斷！';
    else if (phase === 'sidestep' || phase === 'sidestep-cue') windupLabel.textContent = '守衛準備橫撲——指向安全側閃避！';
    else if (phase === 'recover') windupLabel.textContent = '守衛重整架勢中';
    else windupLabel.textContent = '守衛窺探中';
  }

  if (consumableBtn) {
    const uses = itemUses ?? 0;
    const itemName = equipment?.objectName || '實物';
    const tactic = battle.tactic;
    const specLabel = tactic?.title || consumable?.badge || '使用實物';
    consumableBtn.disabled = !battle.canUseItem;
    consumableBtn.textContent = `${specLabel} (${uses}) [F]`;
    consumableBtn.title = `${itemName}：${tactic?.detail || consumable?.actionLabel || '煉金實物效果'}（剩餘 ${uses} 次）`;
  }

  for (const spell of unlockedSpells) {
    const button = $(`#btn-charge-${spell}`);
    if (button) button.dataset.active = String(holdInput[spell] || chargeElement === spell && !guarding);
  }
  const guardBtn = $('#btn-guard');
  if (guardBtn) guardBtn.dataset.active = String(holdInput.guard || guarding);
}

function resetFight(preserveEffects = false) {
  battle = null;
  pendingImpact = undefined;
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
  arena.classList.remove('ready');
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
  $('#boss-stage').hidden = true;
  $('#boss-rule').hidden = true;
  syncCombatHud();
}

function loadChapter() {
  const chapter = currentChapter();
  arena.dataset.chapter = chapter.id;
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
  $('#enemy-name').textContent = chapter.enemy;
  $('#room-name').textContent = chapter.room;
  triggeredCombatBeats.clear();
  const emergeSrc = EMERGE_VIDEOS[chapter.id];
  if (emergeSrc && !preloadedVideos.has(emergeSrc)) {
    preloadedVideos.add(emergeSrc);
    fetch(emergeSrc).catch(() => {});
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

function storyImage(asset) {
  const image = $('#story-image');
  const source = `/assets/${asset}.webp`;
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

function showPrologue(index) {
  const previous = storyIndex;
  storyIndex = Math.max(0, Math.min(prologue.length - 1, index));
  if (storyIndex !== previous) triggerSceneVeil(storyIndex > previous ? 'right' : 'left');
  const scene = prologue[storyIndex];
  if (scene.meeting) {
    metGuide = true;
    storyPlaying = false;
  }
  storyScene.dataset.motion = scene.motion;
  storyImage(scene.image);
  if (storyIndex + 1 < prologue.length) {
    const preload = new Image();
    preload.src = `/assets/${prologue[storyIndex + 1].image}.webp`;
  }
  screen('story', `
    ${storyIndex > 0 ? '<button class="action" data-action="story-prev">上一幕</button>' : ''}
    <button class="action primary" data-action="story-next">${scene.meeting ? '跟上燼燈' : '下一幕'}</button>
    ${!stream ? '<button class="action" data-action="camera">開鏡與音效</button>' : ''}
    ${scene.meeting ? '' : `<button class="action" data-action="story-play" aria-pressed="${storyPlaying}">${storyPlaying ? '暫停播放' : '自動播放'}</button>
    <button class="action" data-action="story-skip">跳到相遇</button>`}`);
  setStoryCaption(secondRun && storyIndex === 1 ? { ...scene, detail: secondVisit.receipt } : scene);
  if (scene.meeting) {
    revealTip('我叫燼燈', secondRun ? secondVisit.meeting : scene.guide, '', true, true, secondRun ? 'grief' : 'alert');
    $('#guide-tip').dataset.reflection = secondRun ? 'lead' : 'lag';
    $('#guide-reflection-image').src = $('.guide-portrait').src;
  }
  else hideTip();
  if (scene.sound) playSound(scene.sound, .68);
  queueStory();
}

function queueStory() {
  clearTimeout(storyTimer);
  if (!storyPlaying || document.hidden || guide.open || manuscript.open || game.dataset.speaker || document.body.dataset.screen !== 'story') return;
  const scene = prologue[storyIndex];
  const duration = Math.max(4900, Math.min(8200, (scene.text.length + (scene.detail?.length || 0)) * 108));
  storyTimer = setTimeout(() => showPrologue(storyIndex + 1), duration);
}

function advancePrologue() {
  if (storyIndex === prologue.length - 1) enterCampaign();
  else showPrologue(storyIndex + 1);
}

function enterCampaign() {
  if (!metGuide) {
    showPrologue(prologue.length - 1);
    return;
  }
  storyPlaying = false;
  clearTimeout(storyTimer);
  triggerSceneVeil();
  chapterIndex = 0;
  hiddenActive = false;
  records = [];
  activeRecord = null;
  archiveChoice = false;
  familiarArchive = false;
  mirrorConfession = false;
  loadChapter();
  landing();
  revealTip(currentChapter().room, currentChapter().arrival, '選一件手邊的實物，拿給我看看。', true, false);
  showInnerThought(currentChapter().innerThought, 6500);
  void requestMonsterReaction({ trigger: 'opening' });
}

function updateCorridorHud() {
  const pct = Math.round(corridorWalk.progress * 100);
  const bossBar = $('#boss-hp-bar');
  const bossText = $('#boss-hp-text');
  const windupBar = $('#boss-windup-bar');
  const windupLabel = $('#boss-windup-label');
  const seals = $('#boss-seals');
  if (bossBar) bossBar.style.width = `${pct}%`;
  if (bossText) bossText.textContent = `${pct}%`;
  if (windupBar) windupBar.style.width = `${pct}%`;
  if (windupLabel) windupLabel.textContent = pct >= 100 ? '踏入深處' : '張掌左右揮動，每揮一次走一步';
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
  $('#enemy-name').textContent = `通往${chapters[corridorTargetIndex]?.room || '下一層'}`;
  screen('corridor', `
    <button class="action primary" data-action="walk-step">向前邁步 <kbd>W</kbd></button>`);
  updateCorridorHud();
  const detail = clearedChapter.id === 'mirror' && mirrorConfession
    ? '「她回去以後，還是每天替母親留一盞燈。我知道那是我教她的。但母親等的人，從此是她了。」'
    : clearedChapter.detail || '';
  revealTip(clearedChapter.clueTitle, clearedChapter.clue, detail, true, false, clearedChapter.id === 'mirror' ? 'grief' : 'relief');
  showInnerThought('背後浮現一條幽暗的長廊。舉起手掌，左右揮動就能邁步。', 5300);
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
    void requestMonsterReaction({ trigger: 'opening' });
    return;
  }
  equip();
  revealTip(currentChapter().room, currentChapter().arrival, '', true);
  showInnerThought(currentChapter().innerThought, 6500);
  void requestMonsterReaction({ trigger: 'opening' });
}

function showChapterVictory() {
  const chapter = currentChapter();
  const final = chapterIndex === chapters.length - 1;
  screen('chapter-clear', final
    ? `${secondRun ? '<button class="action primary" data-action="hidden">推開無名門</button>' : ''}
    <button class="action${secondRun ? '' : ' primary'}" data-action="erase">劃掉領取簽名</button><button class="action" data-action="take">帶走清冊</button>`
    : `<button class="action primary" data-action="advance">前往${chapters[chapterIndex + 1].room}</button>`);
  const detail = final && secondRun ? secondVisit.doorway : chapter.id === 'mirror' && mirrorConfession
    ? '「她回去以後，還是每天替母親留一盞燈。我知道那是我教她的。但母親等的人，從此是她了。」'
    : chapter.detail || '';
  revealTip(chapter.clueTitle, chapter.clue, detail, true, false, 'relief');
}

function enterHiddenChamber() {
  if (!canEnterHidden() || !equipment) return;
  monsterSpeechToken++;
  hideTip();
  triggerSceneVeil('door');
  hiddenActive = true;
  familiarArchive = false;
  loadChapter();
  for (const { sprite } of hiddenChapter.acts.slice(1)) {
    const image = new Image();
    image.src = `/assets/${sprite}.webp`;
  }
  for (const { image } of Object.values(redemption)) {
    const preload = new Image();
    preload.src = `/assets/${image}.webp`;
  }
  equip();
  playArenaVideo('/assets/nameless-door.mp4', 4400, { lockCombat: false });
}

function advanceChapter() {
  if (document.body.dataset.screen !== 'chapter-clear' || chapterIndex >= chapters.length - 1) return;
  startCorridor(currentChapter());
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
  revealTip('歸還庫門前', message || '沿用手上這件，閃避後的反擊窗口會多 240 毫秒。也可以換一件隨身實物，看看歸物者會怎麼認它。', '', true);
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
  document.body.dataset.redemption = beat;
  const { action, label } = {
    signature: { action: 'redemption-next', label: '帶原件到櫃檯' },
    return: { action: 'redemption-return', label: '把原件放回櫃檯' },
    invite: { action: 'embrace', label: '伸手擁抱' },
    embrace: { action: 'redemption-finish', label: '查看歸還存根' },
  }[beat];
  screen('redemption', `<button class="action primary" data-action="${action}">${label}</button>`);
  syncCombatHud();
  readyAt = performance.now() + 620;
  triggerSceneVeil();
  storyScene.dataset.motion = beat === 'invite' ? 'hold' : 'push';
  storyImage(scene.image);
  if (beat === 'embrace') playStoryVideo('/assets/ember-hug.mp4', 4600);
  else stopStoryVideo(true);
  setStoryCaption(scene);
  if (beat === 'return') {
    const original = records[0];
    const photo = $('#return-proof-photo');
    $('#return-proof-name').textContent = original?.name || equipment?.objectName || '最初帶入地城的物品';
    photo.hidden = !original?.photo;
    if (original?.photo) photo.src = original.photo;
    else {
      photo.removeAttribute('src');
      $('#story-text').textContent = '我把第一次帶進地城的東西舉到燈下。櫃檯上的副本一點點失去顏色，燼燈把存根往我這邊推了推。';
    }
  }
  $('#story-title').focus({ preventScroll: true });
  embraceHint.hidden = beat !== 'invite';
  if (beat === 'invite') {
    drawGesture($('#embrace-left'), 'open', '', 'left');
    drawGesture($('#embrace-right'), 'open', '', 'right');
    delete embraceHint.dataset.tracking;
    $('#embrace-instruction').textContent = '張開雙手，向兩側伸展';
  } else if (beat === 'embrace') playSound('clear', .46);
}

function embraceEmber() {
  if (document.body.dataset.screen === 'redemption' && redemptionBeat === 'invite') showRedemption('embrace');
}

function approachEmber() {
  if (document.body.dataset.screen === 'redemption' && redemptionBeat === 'signature') showRedemption('return');
}

function returnOriginal() {
  if (document.body.dataset.screen !== 'redemption' || redemptionBeat !== 'return') return;
  playSound('reflect', .52);
  showRedemption('invite');
}

function showEnding(choice) {
  const release = choice === 'release';
  const scene = document.body.dataset.screen;
  if (chapterIndex !== chapters.length - 1 || hiddenActive !== release) return;
  if (release ? scene !== 'redemption' || redemptionBeat !== 'embrace' : scene !== 'chapter-clear') return;
  const firstEnding = !completedRun;
  completedRun = true;
  try { localStorage.setItem(completionKey, 'true'); } catch { /* Keep completion for this tab. */ }
  triggerSceneVeil();
  storyScene.dataset.motion = 'hold';
  storyImage(release ? redemption.morning.image : 'prologue-return-room');
  screen('ending', `<button class="action primary" data-action="restart">${firstEnding ? '再下一次地城' : '重看序章'}</button>`);
  document.body.dataset.ending = choice;
  const date = new Date();
  if (choice !== 'release') date.setDate(date.getDate() + 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  $('#ledger-date').dateTime = `${year}-${month}-${day}`;
  $('#ledger-date').textContent = `${year} / ${month} / ${day}`;
  const firstRecord = records[0];
  $('#ledger-item').textContent = firstRecord?.name || equipment.objectName;
  $('#ledger-use').textContent = firstRecord?.uses.join('、') || equipment.title;
  const photo = $('#ledger-photo');
  photo.hidden = !firstRecord?.photo;
  if (firstRecord?.photo) photo.src = firstRecord.photo;
  else photo.removeAttribute('src');
  $('#ledger-sample').hidden = Boolean(firstRecord?.photo);
  showRecordList();
  $('#ledger-status').textContent = { erase: '領取撤銷', take: '已歸還', release: '本人取回' }[choice];
  $('#ledger-signature').textContent = choice === 'release' ? '燼燈 · 本人署名' : '與原筆跡相符';
  ledger.dataset.cancelled = String(choice === 'erase');
  if (release) {
    $('#story-caption').hidden = false;
    setStoryCaption(redemption.morning);
    $('#story-title').focus({ preventScroll: true });
  } else if (choice === 'erase') {
    revealTip('結局 · 無人領取', '你劃掉了領取簽名。回到櫃檯時，燼燈不在，燈底下卻壓著一張她自己的招領單。',
      '你走出門。第二天，家門口多了一個和你一模一樣的腳印。它從門內向外走。', true, false, 'grief');
  } else {
    revealTip('結局 · 暫代保管', '你把清冊帶回地面。紙上每一個名字都還在，包括燼燈沒敢念出的那一個。',
      '你路過鏡子，倒影停在櫃檯沒有跟來。它掀開桌上的記錄簿，用你的筆跡寫下了「已領回」。', true, false, 'relief');
  }
}

function entryActions() {
  screen('entry', `
    <button class="action primary" data-action="enter">${stream ? (vision ? '掃描實物' : '開始演練') : '開鏡入場'}</button>
    ${vision ? '<button class="action" data-action="upload">上傳並辨識</button>' : ''}
    <button class="action" data-action="demo">離線演練</button>`);
}

function landing(message = '') {
  request?.abort();
  request = null;
  resetFight();
  equipment = null;
  activeRecord = null;
  equipmentPhoto = '';
  artifactPhoto = '';
  showArtifact();
  hideTip();
  entryActions();
  if (message) revealTip('煉金之鏡', message);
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
  try {
    const media = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'user' }, width: { ideal: 960 }, height: { ideal: 720 } },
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
    $('#lens').textContent = '關鏡';
    $('#hand-mode').hidden = false;
    const track = media.getVideoTracks()[0];
    track.addEventListener('ended', () => {
      if (stream === media) disableCamera('鏡頭已中斷。');
    }, { once: true });
    if (startScan && (battle?.phase === 'reforge' || archiveChoice)) {
      beginScan();
    } else if (document.body.dataset.screen === 'entry' && !equipment) {
      if (vision && startScan) beginScan();
      else landing(vision ? '鏡頭已開啟。舉掌維持或捏合即可掃描實物。' : '鏡頭已開啟。可捏合直接進入演練與手勢戰鬥。');
    } else if (document.body.dataset.screen === 'story') {
      showPrologue(storyIndex);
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
    if (revision === cameraRevision) setTracking(tracker ? '將手伸入鏡中' : '手勢無法載入，可用按鍵');
  } catch {
    if (revision === cameraRevision) disableCamera('無法開啟攝影機。可檢查瀏覽器權限或上傳照片。');
  } finally {
    if (revision === cameraRevision) mirror.dataset.opening = 'false';
  }
}

function disableCamera(message = '') {
  cameraRevision++;
  mirror.dataset.opening = 'false';
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  mirror.hidden = true;
  $('#lens').setAttribute('aria-pressed', 'false');
  $('#lens').textContent = '開鏡';
  lastVideoTime = -1;
  gestureReader.tracks.clear();
  moveVirtualHands([]);
  pointLock.update(null, 0);
  $('#aim-reticle').hidden = true;
  if (battle) selectHandMode(false);
  arena.classList.remove('lit');
  if (['entry', 'scan'].includes(document.body.dataset.screen)) back(message);
  else if (document.body.dataset.screen === 'story') showPrologue(storyIndex);
  else if (message) revealTip('鏡頭中斷', message);
  updateGestureHint();
}

function beginScan() {
  const reforge = battle?.phase === 'reforge';
  if (!reforge) resetFight();
  scan = { stableSince: 0, palm: null, frame: null };
  screen('scan', `
    <button class="action primary" data-action="capture">立即掃描 <kbd>Space</kbd></button>
    <button class="action" data-action="back">返回</button>`);
  revealTip(
    reforge ? '讓我看看它的另一面' : '把手和物品放進金框',
    reforge ? '翻個面，或露出剛才沒拍到的部位。停穩後，鏡子會再擷取一次。' : '把物品的一面朝向鏡頭。停穩後，金框會自動拍照。',
    reforge ? 'Gemini 會比較上一張照片和這次金框內拍到的畫面。' : '只有金框裡的一張照片會送往 Gemini。',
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

async function cropArtifact(photoUrl, box) {
  if (!Array.isArray(box) || box.length !== 4 || !box.every((value) => Number.isInteger(value) && value >= 0 && value <= 1000)) return photoUrl;
  const [top, left, bottom, right] = box;
  if (bottom - top < 36 || right - left < 36) return photoUrl;
  const image = new Image();
  image.src = photoUrl;
  await image.decode();
  const padding = 22;
  const x = Math.max(0, left - padding);
  const y = Math.max(0, top - padding);
  const width = Math.min(1000, right + padding) - x;
  const height = Math.min(1000, bottom + padding) - y;
  return jpeg(image, [
    x * image.naturalWidth / 1000, y * image.naturalHeight / 1000,
    width * image.naturalWidth / 1000, height * image.naturalHeight / 1000,
  ], false);
}

function showArtifact() {
  artifact.hidden = !artifactPhoto;
  if (!artifactPhoto) {
    $('#artifact-photo').removeAttribute('src');
    return;
  }
  $('#artifact-photo').src = artifactPhoto;
  $('#artifact-name').textContent = equipment.objectName;
  artifact.dataset.effect = equipment.effect;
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
  screen('analyzing', '<button class="action" data-action="back">取消鑑定</button>');
  revealTip('我正在鑑定', `我得看看它的形狀和表面，才知道能怎麼對付${currentChapter().enemy}。`, '', true);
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
    const cropped = await cropArtifact(image, result.objectBox).catch(() => image);
    if (current !== request) return;
    equipment = result;
    equipmentPhoto = image;
    recordEquipment(cropped, reforge && result.sameObject === true);
    if (currentChapter().id === 'archive') familiarArchive = false;
    archiveChoice = false;
    artifactPhoto = cropped;
    demo = false;
    if (reforge) {
      const contrast = previous.effect !== result.effect && result.sideContrast === true;
      mirrorConfession ||= contrast;
      if (battle?.equipConsumable) battle.equipConsumable(result);
      showRefine(previous.effect === result.effect ? '已重新鑑定 · 用途維持' : '已重新鑑定 · 武器覺醒', true, contrast);
    }
    else equip();
  } catch {
    if (current === request) back('無法完成辨識。你可以重新掃描。');
  } finally {
    if (current === request) request = null;
  }
}

function startDemo() {
  request?.abort();
  request = null;
  artifactPhoto = '';
  equipmentPhoto = '';
  equipment = samples[sampleIndex++ % samples.length];
  recordEquipment();
  if (currentChapter().id === 'archive') familiarArchive = false;
  archiveChoice = false;
  demo = true;
  equip();
}

function equip(lost = false) {
  resetFight();
  readyAt = performance.now() + 1000;
  if (hiddenActive) {
    if (lost) loadChapter();
    hideMonsterSpeech();
    arena.dataset.state = lost ? 'lost' : 'idle';
    screen(lost ? 'result' : 'equipped', `<button class="action primary" data-action="start">${lost ? '重試無名門' : '靠近燼燈'}</button>`);
    showArtifact();
    showInnerThought(lost ? '三道印又合在一起了。燈還亮著，可以再試一次。' : hiddenChapter.arrival, 7800);
    return;
  }
  if (lost) arena.dataset.state = 'lost';
  screen(lost ? 'result' : 'equipped', `
    <button class="action primary" data-action="start">${lost ? '重試本關' : '迎戰'} <kbd>${!lost && tracker && stream ? '捏合' : 'Enter'}</kbd></button>
    <button class="action" data-action="back">更換實物</button>
    ${demo ? '<button class="action" data-action="demo">下一件示範物品</button>' : ''}`);
  showArtifact();
  if (!lost) teachChapter();
  if (lost) {
    revealTip('再等它出手', currentChapter().arrival, currentChapter().rule, false, false, 'alert');
  } else {
    playSound('forge');
    explainEquipment();
    const bonus = battleBonuses(currentChapter(), equipment.effect, equipment, familiarArchive);
    const hasWeakness = bonus.resonant || bonus.personal || bonus.mirrorReflector;
    showInnerThought(
      hasWeakness
        ? `握著「${equipment.objectName}」的時候，前面的守衛好像有些不安……`
        : `只要握緊「${equipment.objectName}」，這裡就還沒辦法取代我。`,
      5800,
    );
    void requestMonsterReaction({
      trigger: hasWeakness ? 'counter' : 'opening',
      weaknessHit: hasWeakness,
      weaknessReason: bonus.hint || equipment.observation,
    });
  }
}

function explainEquipment(lead = '', detail) {
  const heading = `${equipment.objectName} · ${equipment.title}`;
  const spec = consumableSpec(equipment, currentChapter());
  const explanation = [
    lead,
    equipment.observation,
    `${equipment.application} 可引動「${spec.actionLabel}」（${spec.maxUses} 次），再用法術追擊。`,
  ].filter(Boolean).join(' ');
  const bonus = battleBonuses(currentChapter(), equipment.effect, equipment, familiarArchive);
  revealTip(heading, explanation, detail || bonus.hint || currentChapter().arrival, false, false, mirrorConfession && lead ? 'grief' : 'calm');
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
      ? '新角度的反差逼倒影轉身。繼續對戰時，趁鏡殼接縫敞開施法。燼燈低聲說：「當年那面鏡子看著我，也只是翻了個面。」'
      : '');
    if (contrast && battle.crackMirror()) {
      setHealth(battle.playerHp, battle.bossHealth);
      arena.dataset.fx = 'crack';
      triggerMonsterShaken();
      showInnerThought('原來同一件東西翻過來，連鏡眼都會認錯……', 5500);
      battleEffects.trigger('crack', arena, artifact, animationClock, equipment.dominantColor);
    }
  } else {
    revealTip('第一層護甲碎了', message || (vision
      ? '趁它重整，把物品翻過來看看。剛露出的亮面或輪廓，也許能換個打法。'
      : '它正在重整。趁這個空檔準備好，接著打破最後一層護甲。'));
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

function startFight() {
  if (!equipment || manuscript.open || teachChapter()) return;
  const effect = equipment.effect;
  holdInput = {};
  pointerHold = null;
  prevRightPose = 'rest';
  lastHintKey = '';
  spellCastSeq = 0;
  renderedActionSeq = 0;
  consumableCooldownUntil = performance.now() + 900;
  const resumed = battle?.phase === 'reforge';
  if (resumed) {
    battle.resume(effect, equipment);
    before = '';
  } else {
    resetFight();
    battle = new Battle(effect, currentChapter(), equipment, familiarArchive, unlockedSpells);
  }
  const chapter = currentChapter();
  const reflected = Boolean(chapter.secondSprite && battle.reforged);
  $('#enemy-sprite').src = `/assets/${reflected ? chapter.secondSprite : chapter.sprite}.webp`;
  $('#enemy-name').textContent = reflected ? '鏡中代領者' : chapter.enemy;
  $('.monster').dataset.reflected = String(reflected);
  setMonsterOrigin(reflected ? [.51, .19] : chapter.origin);
  if (reflected) triggerMonsterEmerge();
  const { resonant, personal, mirrorReflector } = battle.bonuses;
  arena.dataset.weakness = resonant ? 'resonant' : personal ? 'personal' : mirrorReflector ? 'mirror' : '';
  selectHandMode(Boolean(stream) && (handPreference === 'dual' || handPreference === 'auto' && pairedHands));
  screen('fight', '');
  if (!resumed && !reflected && EMERGE_VIDEOS[chapter.id]) {
    if (!playArenaVideo(EMERGE_VIDEOS[chapter.id], 3600, { lockCombat: true })) triggerMonsterEmerge();
  }
  hideTip();
  if (battle.round === 1) {
    coach(`${chapter.rule || chapter.arrival} 雙手捏合可翻開手稿。`);
  }
  lastFrame = null;
  renderFight();
  syncCombatHud();
  arena.focus({ preventScroll: true });
}

function selectHandMode(dual) {
  dualCombat = dual;
  if (!battle) return;
  pointLock.update(null, 0);
  arena.dataset.handMode = dual ? 'dual' : 'single';
  const control = $('#hand-mode');
  control.textContent = dual ? '雙手模式' : '單手模式';
  control.setAttribute('aria-pressed', String(dual));
  control.title = dual ? '切換至單手' : '切換至雙手';
  control.hidden = !stream;
  syncGuard();
  updateGestureHint();
}

function syncGuard() {
  arena.dataset.guard = battle?.guarding ? 'armed' : battle?.shieldMs > 0 ? 'shield' : 'ready';
}

function applyParchmentSketch(canvasEl, svgEl, pose, direction, hand, showArt) {
  const artImg = $('#gesture-ai-img');
  const key = document.body.dataset.screen === 'corridor'
    ? 'corridor'
    : (hand === 'right' && pose === 'open')
      ? 'cast'
      : pose;
  const src = GRIMOIRE_SKETCHES[key];
  if (artImg && showArt && src && direction !== 'down' && !(pose === 'open' && direction) && (pose !== 'point' || ['left', 'right'].includes(direction))) {
    artImg.src = src;
    artImg.dataset.flip = String(pose === 'point' && direction === 'right');
    artImg.hidden = false;
    canvasEl.hidden = true;
    svgEl.hidden = true;
    secondGesture.hidden = true;
    aiSecondGesture.hidden = true;
    $('#gesture-ai-badge').textContent = 'AI手繪稿';
    artImg.onerror = () => {
      artImg.hidden = true;
      drawGesture(canvasEl, pose, direction, hand);
      canvasEl.hidden = false;
      $('#gesture-ai-badge').textContent = '墨線草圖';
    };
    return;
  }
  if (artImg) artImg.hidden = true;
  drawGesture(canvasEl, pose, direction, hand);
  canvasEl.hidden = false;
  svgEl.hidden = true;
  $('#gesture-ai-badge').textContent = '墨線草圖';
}

function updateGestureHint() {
  const scene = document.body.dataset.screen;
  const handActive = Boolean(stream);
  let prompt;
  if (scene === 'story' && handActive) {
    const isMeeting = Boolean(prologue[storyIndex]?.meeting);
    prompt = { pose: 'open', direction: 'right', label: isMeeting ? '張掌往右揮，跟上燼燈' : '張掌右揮前進 · 左揮回看' };
  } else if (scene === 'redemption' && redemptionBeat === 'signature' && handActive) {
    prompt = { pose: 'open', direction: 'right', label: '張掌往右揮，走向櫃檯' };
  } else if (scene === 'redemption' && redemptionBeat === 'return' && handActive) {
    prompt = { pose: 'pinch', direction: 'down', hand: 'right', label: '捏住原件，向下移動後鬆手' };
  } else if (scene === 'entry' && handActive) {
    prompt = {
      pose: vision ? 'open' : 'pinch',
      second: 'victory',
      label: vision ? '捏合／開掌掃描實物 · 比YA離線演練' : '捏合／開掌進入演練',
    };
  } else if (scene === 'scan' && handActive) {
    prompt = { pose: 'pinch', label: '穩定舉物自動掃描 · 捏合拍照 · YA離線切換' };
  } else if (scene === 'equipped' || scene === 'result') {
    prompt = { pose: 'pinch', label: scene === 'result' ? '捏合 / 開掌：重試本關' : '捏合 / 開掌：迎戰' };
  } else if (scene === 'reforge') {
    prompt = vision
      ? { pose: 'pinch', second: 'open', label: '捏合繼續對戰 · 左揮翻面鑑定' }
      : { pose: 'pinch', label: '捏合沿用武器繼續對戰' };
  } else if (scene === 'corridor') {
    prompt = { pose: 'corridor', label: '張掌左右揮動 · 每揮一次走一步' };
  } else if (scene === 'chapter-clear' && handActive) {
    const final = chapterIndex === chapters.length - 1;
    prompt = final
      ? secondRun ? { pose: 'victory', label: '比 V 推開無名門 · 左揮劃掉簽名 · 右揮帶走清冊' }
        : { pose: 'open', direction: 'left', second: 'victory', label: '左揮劃掉簽名 · 右揮帶走清冊' }
      : { pose: 'open', direction: 'right', label: '張掌往右揮，前往下一關' };
  } else if (scene === 'archive-choice' && handActive) {
    prompt = { pose: 'pinch', second: 'victory', label: '捏合 / 右揮沿用實物 · 左揮/YA換物' };
  } else if (scene === 'ending' && handActive) {
    prompt = { pose: 'pinch', label: '捏合 / 開掌：重看序章' };
  } else if (scene === 'fight' && battle) {
    const { phase, aim, interruptReady } = battle;
    const openingSpell = battle.itemOpening?.spell;
    const itemReady = battle.tactic;
    const safe = aim === 'left' ? 'right' : 'left';
    const side = safe === 'left' ? '左' : '右';
    if (['transfigure', 'won', 'lost', 'reforge'].includes(phase)) {
      prompt = null;
    } else if (openingSpell) {
      if (battle.chargeElement === openingSpell && interruptReady) {
        prompt = dualCombat ? { pose: 'open', hand: 'right', label: `右手張掌 · 施放${SPELLS[openingSpell].name}` }
          : { pose: 'pinch', label: `捏合 · 施放${SPELLS[openingSpell].name}` };
      } else {
        prompt = { pose: spellGestures[openingSpell].pose, hand: 'left', label: `${spellGestures[openingSpell].label}蓄力 · ${SPELLS[openingSpell].name}追擊` };
      }
    } else if (dodgePhases.includes(phase)) {
      prompt = {
        pose: 'point',
        second: itemReady ? 'pinch' : undefined,
        direction: phase === 'sidestep' ? safe : 'both',
        label: `指向安全側${phase === 'sidestep' ? `（${side}）` : ''}閃避${itemReady ? ' · 右手捏合出示實物' : ''}`,
      };
    } else if (itemReady) {
      prompt = { pose: 'pinch', hand: 'right', label: `${dualCombat ? '右手' : '空手'}捏合 · ${itemReady.title}` };
    } else if (battle.chargeElement === battle.immunity) {
      const alternative = unlockedSpells.find((spell) => spell !== battle.immunity);
      if (alternative) prompt = { pose: spellGestures[alternative].pose, hand: 'left', label: `牠擋得住${SPELLS[battle.immunity].name}，換一招` };
    } else if (interruptReady) {
      prompt = dualCombat ? { pose: 'open', hand: 'right', label: '右手張掌施放' } : { pose: 'pinch', label: '捏合施放' };
    } else if (phase === 'windup' || phase === 'counter') {
      const spell = currentChapter().unlock || (battle.mechanic === 'sidestep' ? 'wind' : 'fire');
      prompt = { pose: spellGestures[spell].pose, hand: 'left', label: `${dualCombat ? '左手' : ''}${spellGestures[spell].label}蓄力 · ${SPELLS[spell].name}` };
    } else if (phase === 'staggered' || phase === 'exposed') {
      prompt = dualCombat ? { pose: 'open', hand: 'right', label: '趁破綻蓄力，右手張掌施放' } : { pose: 'pinch', label: '趁破綻蓄力，再捏合施放' };
    } else {
      prompt = { pose: 'fist', hand: 'left', label: '握拳防禦 · 雙手捏合翻手稿' };
    }
  }
  gestureHint.hidden = !prompt;
  if (!prompt) return;
  applyParchmentSketch(firstGesture, aiFirstGesture, prompt.pose, prompt.direction, prompt.hand, !prompt.second);
  if (prompt.second) {
    applyParchmentSketch(secondGesture, aiSecondGesture, prompt.second, '', 'right', false);
  } else {
    secondGesture.hidden = true;
    aiSecondGesture.hidden = true;
  }
  $('#gesture-caption').textContent = prompt.label;
}

function queueCombatReaction(fx) {
  const chapter = currentChapter();
  const beats = chapter.combatBeats;
  const ratio = battle.bossHp / battle.bossMaxHp;
  const followup = battle.lastTacticFollowup;
  const reaction = followup && ['item', followup.reply, `${followup.title} · ${SPELLS[followup.spell].name}追擊成功`];
  const choices = [
    reaction,
    (ratio <= .80 || battle.round >= 2) && beats?.mid1 && ['mid1', beats.mid1.speech, beats.mid1.clue],
    ratio <= .48 && beats?.mid2 && ['mid2', beats.mid2.speech, beats.mid2.clue],
    fx.startsWith('interrupt-') && !hiddenActive && ['interrupt', '「你看穿了我的起手式……」', '蓄力法術打斷了攻勢'],
  ];
  const next = choices.find((entry) => entry && !triggeredCombatBeats.has(`${chapter.id}/${entry[0]}`));
  if (next) {
    const [key, text, clueHint] = next;
    afterImpact(fx, key === 'interrupt' ? 1 : 2, () => {
      triggeredCombatBeats.add(`${chapter.id}/${key}`);
      showMonsterSpeech({ text, tone: key === 'mid1' ? 'revealing' : 'shaken', clueHint });
    });
  }
}

function setCombatControls(phase) {
  const controls = $('#combat-buttons');
  const layout = dodgePhases.includes(phase) ? 'dodge' : 'spells';
  const signature = `${layout}/${unlockedSpells.length}`;
  if (controls.dataset.layout !== signature) {
    controls.dataset.layout = signature;
    if (layout === 'dodge') {
      controls.innerHTML = '<button class="action" data-strike="left">左閃 <kbd>Q</kbd></button><button class="action" data-strike="right">右閃 <kbd>E</kbd></button>';
    } else {
      controls.innerHTML = [
        ...unlockedSpells.map((spell) => `<button class="action" id="btn-charge-${spell}" data-hold="${spell}">${SPELLS[spell].name} <kbd>${spellGestures[spell].key}</kbd></button>`),
        '<button class="action" id="btn-guard" data-hold="guard">🛡️ 雙拳防禦 <kbd>S</kbd></button>',
        '<button class="action primary" id="btn-cast" data-cast="true">✨ 施放 <kbd>Space</kbd></button>',
      ].join('');
    }
  }
}

function renderHiddenAct() {
  const act = battle.act;
  const index = String(battle.actIndex + 1);
  if (!act || arena.dataset.act === index) return;
  arena.dataset.act = index;
  $('#enemy-sprite').src = `/assets/${act.sprite}.webp`;
  setMonsterOrigin(act.origin);
  const label = $('#boss-stage');
  label.textContent = `${index} / ${hiddenChapter.acts.length} · ${act.title}`;
  label.hidden = false;
  if (battle.actIndex) triggerMonsterEmerge();
  showMonsterSpeech({ text: act.line, tone: 'revealing' });
  playSound('reforge', .74);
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

function renderFight() {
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
  if (hiddenActive && phase !== 'transfigure') renderHiddenAct();
  arena.dataset.state = phase;
  arena.dataset.fx = fx;
  arena.dataset.kind = effect;
  arena.dataset.lure = String(effect === 'lure' && ['windup', 'counter'].includes(phase));
  arena.dataset.aim = aim;
  renderMonsterMotion(phase, aim);
  const immunity = battle.immunity;
  if (immunity) arena.dataset.immune = immunity;
  else delete arena.dataset.immune;
  const bossRule = $('#boss-rule');
  const enemyRule = immunity ? `當前免疫 · ${SPELLS[immunity].name}`
    : dodgePhases.includes(phase) ? '抓擊無法格擋' : phase === 'echo' ? '殘影 · 等本體現身' : battle.act?.rule || '';
  const openingHint = battle.itemOpening && `追擊 · ${SPELLS[battle.itemOpening.spell].name}`;
  const reactionHint = battle.tactic && `實物 · ${battle.tactic.title}`;
  bossRule.textContent = [openingHint || reactionHint, enemyRule, battle.soakMs > 0 && '浸濕 · 雷擊加成'].filter(Boolean).join(' ／ ');
  bossRule.hidden = !bossRule.textContent;
  audio.setPhase(phase === 'staggered' ? 'exposed' : phase);
  arena.classList.toggle('ready', ready || phase === 'exposed' || phase === 'staggered' || interruptReady);
  setCombatControls(phase);
  updateGestureHint();
  if (fx !== 'none') {
    battleEffects.trigger(fx, arena, artifact, animationClock, equipment.dominantColor);
    if (fx.startsWith('lure-')) arena.dataset.broken = fx.slice(5);
  }
  if (spellHit) triggerMonsterShaken();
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
        renderHiddenAct();
        setHealth(battle.playerHp, battle.bossHp);
      } else if (phase === 'reforge') {
        showRefine();
      } else {
        playSound('clear', .68);
        if (chapterIndex < chapters.length - 1) startCorridor(currentChapter());
        else {
          resetFight();
          arena.dataset.state = 'won';
          if (hiddenActive) showRedemption('signature');
          else showChapterVictory();
        }
      }
    };
    $('#battle-status').textContent = detail;
    if (spellHit) {
      playSound(fx);
      afterImpact(fx, 3, next);
    } else if (pendingImpact) {
      pendingImpact = { ...pendingImpact, priority: 3, action: next };
    } else next();
    return;
  }
  if (spellHit) queueCombatReaction(fx);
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
    title = fx === 'interrupt-fire' ? '烈焰破招成功' : fx === 'interrupt-lightning' ? '雷鳴破招成功' : '守衛動作被打斷';
    body ||= '趁硬直破防狀態繼續蓄力痛擊！';
    if (fx.startsWith('interrupt-')) {
      playSound(fx);
    }
  } else if (phase === 'windup' || phase === 'counter') {
    if (ready) playSound('ready');
    if (newAction) playSound(fx);
    if (fx.startsWith('evade-')) playSound(fx);
    title = '守衛聚力中';
    body ||= '蓄力達到門檻可打斷攻擊。';
  } else if (phase === 'exposed') {
    playSound(fx);
    title = battle.itemOpening?.title || '守衛露出破綻';
    if (battle.itemOpening) showInnerThought(detail, 3300);
  } else {
    const grabbed = fx.startsWith('grab-');
    if (fx !== 'none') playSound(fx);
    if (fx === 'cast-fire') {
      title = '火焰魔彈命中';
    } else if (fx === 'cast-lightning') {
      title = '連鎖雷弧貫穿';
    } else if (fx === 'guard') {
      title = '雙拳防禦成功';
      body = '僅受輕微震傷，蓄力已為你保留。';
      showInnerThought('雙拳架住了衝擊……這點傷不礙事，法術蓄力還在！', 3600);
    } else if (grabbed) {
      title = '遭到攫取';
      coach(currentChapter().arrival);
      showInnerThought('好冰……沒防住就被打散了蓄力！', 4200);
    } else if (fx === 'miss') {
      title = '遭到正面重擊';
      showInnerThought('胸口發麻……不握拳格擋或先手破招，蓄力會直接被打斷！', 4200);
    } else {
      title = '怪物重整架勢';
    }
  }
  if (fx === 'resist') {
    playSound('resist');
    showInnerThought(detail, 3000);
    body = detail;
  }
  if (spellHit && battle.lastTacticFollowup) showInnerThought(detail, 3200);
  $('#battle-status').textContent = [title, body].filter(Boolean).join('。');
}

function activeInputStance() {
  if (holdInput.guard) return 'guard';
  const heldSpell = unlockedSpells.find((spell) => holdInput[spell]);
  if (heldSpell) return heldSpell;
  if (!stream || !tracker) return 'idle';
  const hand = dualCombat ? trackedHands.left : trackedHands.left || trackedHands.right;
  if (hand?.pose === 'fist') return 'guard';
  const spell = unlockedSpells.find((element) => spellGestures[element].pose === hand?.pose);
  if (spell && (spell !== 'water' || pointingTarget(hand, video.videoWidth / video.videoHeight) === 'up')) return spell;
  return 'idle';
}

function castChargedSpell() {
  if (!battle || battle.blocksPlayerAttack || manuscript.open || game.dataset.speaker || document.body.dataset.screen !== 'fight') return false;
  if (battle.charge < 0.08) {
    coach('先用手稿裡的手勢蓄力，再張開右手施放。');
    return false;
  }
  const castOk = battle.releaseCast();
  if (castOk) {
    spellCastSeq++;
    renderFight();
    syncCombatHud();
  }
  return castOk;
}

function triggerConsumable() {
  if (!battle || manuscript.open || game.dataset.speaker || document.body.dataset.screen !== 'fight') return false;
  if (!battle.useConsumable()) return false;
  spellCastSeq++;
  renderFight();
  syncCombatHud();
  return true;
}

function strike(side) {
  if (!battle || manuscript.open || game.dataset.speaker) return;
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
  const pinches = hands.filter((hand) => hand.pose === 'pinch');
  if (!pinches.length) dualPinchLatched = false;
  if (pinches.length === 2 && unlockedSpells.length) {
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
  if (pendingLesson && gestures.includes('pinch') && now >= readyAt) {
    dualPinchLatched = true;
    closeManuscript();
  }
  return true;
}

function handleRedemptionGestures(hands, gestures, now) {
  if (now < readyAt) return;
  if (redemptionBeat === 'signature') {
    if (gestures.includes('right')) approachEmber();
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
  if (redemptionBeat !== 'invite') return;

  const palms = hands.filter(({ stablePose }) => stablePose === 'open');
  const spread = palms.length === 2 && Math.abs(palms[0].x - palms[1].x) >= .22
    && Math.abs(palms[0].y - palms[1].y) <= .36;
  const message = spread ? '保持張開，燼燈正走過來' : palms.length === 2 ? '雙手再往兩側張開一些' : '張開雙手，向兩側伸展';
  const instruction = $('#embrace-instruction');
  if (instruction.textContent !== message) instruction.textContent = message;
  embraceHint.dataset.tracking = spread ? 'open' : 'waiting';
  if (!spread || now - lastEmbraceSample > 220) embraceStartedAt = undefined;
  lastEmbraceSample = now;
  if (!spread) return;
  embraceStartedAt ??= now;
  if (now - embraceStartedAt >= 580) embraceEmber();
}

function handleGestures(hands, gestures, now, aspect) {
  const screenName = document.body.dataset.screen;
  const primary = trackedHands.left || trackedHands.right || hands[0];
  const pose = primary?.pose || 'rest';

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
      if (gestures.includes('left')) {
        readyAt = now + 750;
        if (storyIndex > 0) showPrologue(storyIndex - 1);
        return;
      }
      if (gestures.includes('right')) {
        readyAt = now + 850;
        playSound('evade', .31);
        advancePrologue();
        return;
      }
    } else if (screenName === 'entry') {
      if (holdGestureTrigger('entry-demo', pose === 'victory', 620, now, startDemo)) return;
      if (gestures.includes('pinch')) {
        readyAt = now + 950;
        if (stream && vision) beginScan();
        else startDemo();
        return;
      }
      if (holdGestureTrigger('entry-scan', pose === 'open', 580, now, () => {
        if (stream && vision) beginScan();
        else startDemo();
      })) return;
    } else if (screenName === 'equipped' || screenName === 'result') {
      if (gestures.includes('left')) {
        readyAt = now + 900;
        back();
        return;
      }
      if (demo && holdGestureTrigger('equipped-demo', pose === 'victory', 620, now, startDemo)) return;
      if (gestures.includes('pinch')) {
        startFight();
        return;
      }
      if (holdGestureTrigger('equipped-start', pose === 'open', 580, now, startFight)) return;
    } else if (screenName === 'reforge') {
      const refinement = $('[data-action="refine"]');
      if (refinement) {
        if (gestures.includes('left')) {
          readyAt = now + 950;
          refine();
          return;
        }
        if (holdGestureTrigger('reforge-scan', pose === 'victory', 620, now, refine)) return;
      }
      if (gestures.includes('pinch')) {
        startFight();
        return;
      }
      if (holdGestureTrigger('reforge-go', pose === 'open', 580, now, startFight)) return;
    } else if (screenName === 'chapter-clear') {
      const final = chapterIndex === chapters.length - 1;
      if (final) {
        if (gestures.includes('right')) { showEnding('take'); return; }
        if (gestures.includes('left') || gestures.includes('pinch')) { showEnding('erase'); return; }
        if (holdGestureTrigger('ending-v', pose === 'victory', 620, now, () => {
          if (canEnterHidden()) enterHiddenChamber();
          else showEnding('take');
        })) return;
        if (holdGestureTrigger('ending-erase', pose === 'open', 620, now, () => showEnding('erase'))) return;
      } else {
        if (gestures.includes('right')) {
          advanceChapter();
          return;
        }
      }
    } else if (screenName === 'archive-choice') {
      if (gestures.includes('left')) { ($('[data-action="swap-gear"]') || $('[data-action="demo"]'))?.click(); return; }
      if (gestures.includes('pinch') || gestures.includes('right')) { $('[data-action="keep-gear"]')?.click(); return; }
      if (holdGestureTrigger('archive-swap', pose === 'victory', 620, now, () => ($('[data-action="swap-gear"]') || $('[data-action="demo"]'))?.click())) return;
      if (holdGestureTrigger('archive-keep', pose === 'open', 580, now, () => $('[data-action="keep-gear"]')?.click())) return;
    } else if (screenName === 'ending') {
      if (gestures.includes('pinch')) { $('[data-action="restart"]')?.click(); return; }
      if (holdGestureTrigger('ending-restart', pose === 'open', 680, now, () => $('[data-action="restart"]')?.click())) return;
    }
  }

  if (!battle || screenName !== 'fight') return;
  if (!dualCombat && handPreference === 'auto' && pairedHands) selectHandMode(true);
  const right = trackedHands.right;
  const rightPose = right?.pose || 'rest';
  if (rightPose !== 'pinch') {
    rightPinchSince = null;
    rightPinchUsed = false;
  }
  const mayUseItem = now >= readyAt && now >= consumableCooldownUntil && battle.canUseItem;
  if (dualCombat && rightPose === 'pinch') rightPinchSince ??= now;
  if (mayUseItem && (dualCombat
    ? rightPinchSince !== null && !rightPinchUsed && now - rightPinchSince >= 230
    : gestures.includes('pinch') && (battle.charge < .12 || dodgePhases.includes(battle.phase)))) {
    rightPinchUsed = dualCombat;
    prevRightPose = rightPose;
    consumableCooldownUntil = now + 950;
    triggerConsumable();
    return;
  }
  const dodging = dodgePhases.includes(battle.phase);
  handlePointing(hands, now, aspect);
  if (dodging) {
    const safeSide = battle.aim === 'left' ? 'right' : 'left';
    if (dodgePhases.includes(battle.phase) && gestures.includes(safeSide)) strike(safeSide);
    return;
  }
  if (now < readyAt) return;
  if (dualCombat) {
    if (battle.charge >= 0.12 && rightPose === 'open' && prevRightPose !== 'open' && now >= castCooldownUntil) {
      castCooldownUntil = now + 450;
      castChargedSpell();
    }
  } else {
    if (gestures.includes('pinch') && battle.charge >= .12 && now >= castCooldownUntil) {
      castCooldownUntil = now + 450;
      castChargedSpell();
    } else if (mayUseItem && (gestures.includes('left') || gestures.includes('right'))) {
      consumableCooldownUntil = now + 950;
      triggerConsumable();
    }
  }
  prevRightPose = rightPose;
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
}

function readHands(now) {
  if (!tracker || !stream || video.readyState < 2 || lastVideoTime === video.currentTime || now - lastDetection < 60) return;
  lastDetection = now;
  lastVideoTime = video.currentTime;
  try {
    const result = tracker.detectForVideo(video, now);
    const aspect = video.videoWidth / video.videoHeight;
    const scene = document.body.dataset.screen;
    const openPalmTravel = scene === 'story' || scene === 'corridor' || scene === 'chapter-clear' && chapterIndex < chapters.length - 1
      || scene === 'redemption' && redemptionBeat === 'signature';
    const { hands, gestures } = gestureReader.read(result, now, aspect, openPalmTravel);
    if (game.dataset.speaker) {
      if (now >= speakerReadyAt && gestures.includes('pinch')) dismissSpeaker();
      return;
    }
    drawHands(canvas, video, hands);
    moveVirtualHands(hands);
    arena.classList.toggle('lit', hands.length > 0);
    if (hands.length) {
      arena.style.setProperty('--hand-x', `${(1 - hands[0].x) * 100}%`);
      arena.style.setProperty('--hand-y', `${hands[0].y * 100}%`);
    }
    const swipe = gestures.find((gesture) => gesture === 'left' || gesture === 'right');
    if (swipe) swipeFeedback = { direction: swipe, until: now + 480 };
    const poseLabels = { open: '張掌', victory: '比 V', fist: '握拳', pinch: '捏合', point: '指點', thumb: '拇指朝上', three: '三指', neutral: '追蹤中' };
    const lText = trackedHands.left ? `左:${poseLabels[trackedHands.left.pose] || trackedHands.left.pose}` : '';
    const rText = trackedHands.right ? `右:${poseLabels[trackedHands.right.pose] || trackedHands.right.pose}` : '';
    setTracking(hands.length ? [lText, rText].filter(Boolean).join(' · ') : '將手伸入鏡中');
    if (handleManuscriptGesture(hands, gestures, now)) {
      rightPinchSince = null;
      rightPinchUsed = false;
      return;
    }
    if (document.body.dataset.screen === 'scan') {
      checkStable(hands, now);
      if (now >= readyAt) {
        const soloPose = (trackedHands.left || trackedHands.right || hands[0])?.pose;
        if (gestures.includes('pinch')) {
          readyAt = now + 950;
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
    setTracking('手勢偵測中止，可用按鍵');
  }
}

function frame(now) {
  if (!document.hidden && (manuscript.open || game.dataset.speaker)) {
    lastFrame = null;
    lastAnimation = undefined;
    readHands(now);
  } else if (!document.hidden && !guide.open) {
    if (lastAnimation !== undefined) animationClock += Math.min(now - lastAnimation, 160);
    lastAnimation = now;
    if (document.body.dataset.screen === 'redemption') {
      if (redemptionBeat === 'embrace' && animationClock >= redemptionEndsAt) showEnding('release');
    } else if (document.body.dataset.screen === 'corridor') {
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
    } else if (battle && document.body.dataset.screen === 'fight') {
      const emerging = arenaVideoLock && arena.dataset.videoActive === 'true';
      const dt = lastFrame !== null ? Math.min(now - lastFrame, 160) : 0;
      const prevCharge = battle.charge;
      if (dt > 0 && !emerging) {
        battle.setLeftStance(activeInputStance(), dt);
        battle.tick(dt);
      }
      lastFrame = now;
      if (!emerging && prevCharge >= 0.12 && battle.charge === 0 && (battle.fx === 'miss' || battle.fx.startsWith('grab-'))) {
        showInnerThought('蓄力被打斷了！遭到攻擊前要先雙拳防禦，或蓄滿法術直接破招！', 4400);
        playSound('hit', .85);
      }
      renderFight();
      syncCombatHud();
      if (emerging) {
        const windupLabel = $('#boss-windup-label');
        if (windupLabel) windupLabel.textContent = '守衛正從幽暗深處現形……';
      }
    } else {
      syncCombatHud();
    }
    battleEffects.draw(animationClock);
    flushImpact();
    readHands(now);
  } else {
    lastFrame = null;
    lastAnimation = undefined;
  }
  requestAnimationFrame(frame);
}

panel.addEventListener('click', (event) => {
  switch (event.target.closest('[data-action]')?.dataset.action) {
    case 'camera':
      storyPlaying = false;
      clearTimeout(storyTimer);
      if (!soundOn) $('#sound').click();
      void openCamera(false);
      break;
    case 'enter':
      fullscreen();
      if (stream && vision) beginScan();
      else if (stream) startDemo();
      else void openCamera(true);
      break;
    case 'demo': fullscreen(); startDemo(); break;
    case 'upload': upload.click(); break;
    case 'capture': capture(); break;
    case 'back': back(); break;
    case 'refine': refine(); break;
    case 'start': startFight(); break;
    case 'story-prev': showPrologue(storyIndex - 1); break;
    case 'story-next': advancePrologue(); break;
    case 'story-play': storyPlaying = !storyPlaying; showPrologue(storyIndex); break;
    case 'story-skip': showPrologue(prologue.length - 1); break;
    case 'advance': advanceChapter(); break;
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
    case 'erase': showEnding('erase'); break;
    case 'take': showEnding('take'); break;
    case 'hidden': enterHiddenChamber(); break;
    case 'redemption-next': approachEmber(); break;
    case 'redemption-return': returnOriginal(); break;
    case 'embrace': embraceEmber(); break;
    case 'redemption-finish': showEnding('release'); break;
    case 'restart':
      secondRun = completedRun;
      hiddenActive = false;
      metGuide = false;
      storyPlaying = false;
      unlockedSpells = [];
      taughtChapters.clear();
      manuscriptTab.hidden = true;
      records = [];
      $('#ledger-photo').removeAttribute('src');
      showRecordList();
      landing();
      showPrologue(0);
      break;
  }
});

manuscriptTab.addEventListener('click', () => openManuscript());
$('#manuscript-close').addEventListener('click', closeManuscript);
manuscript.addEventListener('close', () => {
  if (pendingLesson) taughtChapters.add(pendingLesson.id);
  pendingLesson = null;
  delete manuscript.dataset.closing;
  manuscriptTab.classList.remove('returned');
  requestAnimationFrame(() => manuscriptTab.classList.add('returned'));
  readyAt = performance.now() + 480;
  gestureReader.tracks.clear();
  lastFrame = null;
  lastAnimation = undefined;
  duckScore();
  queueStory();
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
  if (document.fullscreenElement) void document.exitFullscreen();
  else fullscreen();
});
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement);
  $('#full').setAttribute('aria-pressed', active);
  $('#full').textContent = active ? '退出全螢幕' : '全螢幕';
});
$('#retreat').addEventListener('click', () => equip());
$('#hand-mode').addEventListener('click', () => {
  if (!battle || !stream) return;
  handPreference = dualCombat ? 'single' : 'dual';
  selectHandMode(handPreference === 'dual');
  if (dualCombat) revealTip('雙手分工', '左手選法術蓄力，右手張掌施放。', '右手單獨捏合可使用實物。雙手一起捏合會翻開手稿。');
  arena.focus({ preventScroll: true });
});
$('#camera-off').addEventListener('click', () => disableCamera());
$('#lens').addEventListener('click', () => {
  if (!mirror.hidden) disableCamera();
  else void openCamera();
});
$('#combat-buttons').addEventListener('pointerdown', (event) => {
  const holdBtn = event.target.closest('[data-hold]');
  if (!holdBtn || manuscript.open || document.body.dataset.screen !== 'fight') return;
  event.preventDefault();
  const kind = holdBtn.dataset.hold;
  holdInput = { [kind]: true };
  pointerHold = kind;
  syncCombatHud();
});
function releasePointerHold() {
  if (!pointerHold) return;
  holdInput[pointerHold] = false;
  pointerHold = null;
  syncCombatHud();
}
window.addEventListener('pointerup', releasePointerHold);
window.addEventListener('pointercancel', releasePointerHold);
window.addEventListener('blur', () => {
  holdInput = {};
  pointerHold = null;
});
$('#combat-buttons').addEventListener('click', (event) => {
  const strikeBtn = event.target.closest('[data-strike]');
  if (strikeBtn) {
    strike(strikeBtn.dataset.strike);
    arena.focus({ preventScroll: true });
    return;
  }
  const castBtn = event.target.closest('[data-cast]');
  if (castBtn) {
    castChargedSpell();
    arena.focus({ preventScroll: true });
  }
});
$('#use-consumable')?.addEventListener('click', () => {
  triggerConsumable();
  arena.focus({ preventScroll: true });
});
$('#tip-close').addEventListener('click', hideTip);
$('#monster-speech-close').addEventListener('click', hideMonsterSpeech);
speakerShade.addEventListener('click', dismissSpeaker);
window.addEventListener('resize', () => {
  positionSpeaker();
  if (document.body.dataset.screen === 'corridor' && corridorPose) drawCorridorPose(corridorPose);
});
corridorCanvas.addEventListener('webglcontextlost', () => {
  corridor3D = null;
  delete corridorPortal.dataset.renderer;
});

$('#guide-open').addEventListener('click', () => {
  if (!canTalkToGuide()) return;
  if (!$('#conversation').children.length) appendDialogue('燼燈', guideHint());
  hideTip();
  guide.showModal();
  duckScore();
  $('#guide-question').focus();
});
$('#guide-close').addEventListener('click', () => guide.close());
guide.addEventListener('close', () => {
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
    appendDialogue(live ? '燼燈' : '燼燈 · 提示', answer);
    guiding = false;
    send.disabled = false;
    if (guide.open) field.focus();
  }
});
$('#sound').addEventListener('click', async () => {
  const button = $('#sound');
  button.disabled = true;
  try {
    if (!soundOn) await audio.unlock();
    soundOn = !soundOn;
    audio.setMuted(!soundOn);
    button.setAttribute('aria-pressed', soundOn);
    button.textContent = soundOn ? '關閉聲音' : '開啟聲音';
    if (soundOn) {
      updateScore();
      duckScore();
      void Promise.allSettled([...new Set(Object.values(SFX_MAP))].map((file) => audio.loadBuffer(file)));
    }
  } catch {
    revealTip('殿裡沒有回音', '目前的瀏覽器無法播放音效。');
  } finally {
    button.disabled = false;
  }
});

document.addEventListener('keydown', (event) => {
  if (guide.open || manuscript.open || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (game.dataset.speaker) {
    if (['Enter', 'Space', 'Escape'].includes(event.code)) {
      event.preventDefault();
      dismissSpeaker();
    }
    return;
  }
  if (event.target.closest('input, textarea, select')) return;
  const phase = document.body.dataset.screen;
  if (event.target.closest('button') && !(phase === 'fight' && event.target.closest('.combat-controls'))) return;
  if (event.code === 'Space' && phase === 'scan') {
    event.preventDefault();
    capture();
  } else if (event.code === 'Enter' && ['equipped', 'result', 'reforge'].includes(phase)) {
    event.preventDefault();
    startFight();
  } else if (phase === 'story' && ['Enter', 'ArrowRight', 'ArrowLeft'].includes(event.code)) {
    event.preventDefault();
    if (event.code === 'ArrowLeft') showPrologue(storyIndex - 1);
    else advancePrologue();
  } else if (phase === 'redemption' && ['Enter', 'ArrowRight'].includes(event.code)) {
    event.preventDefault();
    if (redemptionBeat === 'signature') approachEmber();
    else if (redemptionBeat === 'return') returnOriginal();
    else if (redemptionBeat === 'invite') embraceEmber();
    else showEnding('release');
  } else if (phase === 'corridor') {
    if (['KeyW', 'ArrowUp', 'Space'].includes(event.code)) {
      event.preventDefault();
      holdWalk = true;
      stepCorridor();
    }
  } else if (phase === 'fight' && battle) {
    const spell = unlockedSpells.find((element) => ['Digit', 'Numpad'].some((prefix) => event.code === prefix + spellGestures[element].key));
    if (spell) {
      event.preventDefault();
      holdInput = { guard: holdInput.guard, [spell]: true };
      syncCombatHud();
    } else if (['KeyS', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
      event.preventDefault();
      holdInput.guard = true;
      syncCombatHud();
    } else if (event.code === 'Space') {
      event.preventDefault();
      castChargedSpell();
    } else if (event.code === 'KeyF') {
      event.preventDefault();
      triggerConsumable();
    } else if (dodgePhases.includes(battle.phase) && ['KeyQ', 'KeyE'].includes(event.code)) {
      event.preventDefault();
      strike(event.code === 'KeyQ' ? 'left' : 'right');
    }
  }
});

document.addEventListener('keyup', (event) => {
  const spell = unlockedSpells.find((element) => ['Digit', 'Numpad'].some((prefix) => event.code === prefix + spellGestures[element].key));
  if (spell) holdInput[spell] = false;
  else if (['KeyS', 'ShiftLeft', 'ShiftRight'].includes(event.code)) holdInput.guard = false;
  else if (['KeyW', 'ArrowUp', 'Space'].includes(event.code)) holdWalk = false;
  else return;
  syncCombatHud();
});

document.addEventListener('visibilitychange', () => {
  embraceStartedAt = undefined;
  returnPinch = undefined;
  lastFrame = null;
  lastAnimation = undefined;
  holdInput = {};
  holdWalk = false;
  pointerHold = null;
  scan.stableSince = 0;
  gestureReader.tracks.clear();
  pointLock.update(null, 0);
  queueStory();
});
window.addEventListener('pagehide', () => disableCamera());
loadChapter();
showPrologue(0);
requestAnimationFrame(frame);
async function checkConnection() {
  const badge = $('#connection');
  try {
    const response = await fetch('/api/status', { cache: 'no-store', signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const status = await response.json();
    vision = status.vision === true;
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
