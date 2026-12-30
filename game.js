const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const GAME_VERSION = 'v1.5.1';
const versionBadgeEl = document.getElementById('version-badge');
const fullscreenToggleBtn = document.getElementById('fullscreen-toggle');
if (versionBadgeEl) versionBadgeEl.textContent = GAME_VERSION;

function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function updateFullscreenButtonLabel() {
    if (!fullscreenToggleBtn) return;
    const isFullscreen = !!getFullscreenElement();
    fullscreenToggleBtn.querySelector('use').setAttribute('href', isFullscreen ? '#shrink' : '#expand');
    fullscreenToggleBtn.title = isFullscreen ? '일반화면' : '전체화면';
    fullscreenToggleBtn.setAttribute('aria-label', isFullscreen ? '일반화면 전환' : '전체화면 전환');
}

async function toggleFullscreenMode() {
    const target = document.documentElement;
    const isFullscreen = !!getFullscreenElement();
    try {
        if (!isFullscreen) {
            if (target.requestFullscreen) await target.requestFullscreen();
            else if (target.webkitRequestFullscreen) target.webkitRequestFullscreen();
        } else {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
    } catch (_) {
        // Ignore user gesture/capability failures and keep current label.
    }
    updateFullscreenButtonLabel();
}

if (fullscreenToggleBtn) {
    fullscreenToggleBtn.addEventListener('click', toggleFullscreenMode);
    const supported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    fullscreenToggleBtn.hidden = !supported;
}
document.addEventListener('fullscreenchange', updateFullscreenButtonLabel);
document.addEventListener('webkitfullscreenchange', updateFullscreenButtonLabel);
updateFullscreenButtonLabel();

// Keep world dimensions independent of screen density and orientation.
let viewWidth, viewHeight;
function resizeCanvasForDevice() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, 1920 / Math.max(rect.width, rect.height));
    const worldScale = Math.min(1, rect.width / 620, rect.height / 580);
    viewWidth = rect.width / worldScale;
    viewHeight = rect.height / worldScale;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(canvas.width / viewWidth, 0, 0, canvas.height / viewHeight, 0, 0);
    ctx.imageSmoothingEnabled = false;
    camera.x = player.x - viewWidth / 2;
    camera.y = player.y - viewHeight / 2;
    clearInput();
    draw();
}

const gameContainer = document.getElementById('game-container');
const pauseModal = document.getElementById('pause-modal');
const goalEl = document.getElementById('goal');
window.addEventListener('resize', resizeCanvasForDevice);
const xpBar = document.getElementById('xp-bar');
const hpBar = document.getElementById('hp-bar');
const xpProgress = document.getElementById('xp-progress');
const hpProgress = document.getElementById('hp-progress');
const levelEl = document.getElementById('level');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const levelModal = document.getElementById('level-up-modal');
const skillsContainer = document.getElementById('skills-container');
const reelActions = document.getElementById('reel-actions');
const stopReelsBtn = document.getElementById('stop-reels');
const reelHint = document.getElementById('reel-hint');
const gameOverModal = document.getElementById('game-over-modal');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const backTitleBtn = document.getElementById('back-title-btn');
const endTitleEl = document.getElementById('end-title');
const endSubtitleEl = document.getElementById('end-subtitle');
const resultTimeEl = document.getElementById('result-time');
const resultKillsEl = document.getElementById('result-kills');
const resultLevelEl = document.getElementById('result-level');
const resultWeaponsEl = document.getElementById('result-weapons');
const modeSelectEl = document.getElementById('mode-select');
const characterSelectEl = document.getElementById('character-select');
const stageSelectEl = document.getElementById('stage-select');
const metaPanelEl = document.getElementById('meta-panel');
const secretInputEl = document.getElementById('secret-input');
const joystickBase = document.getElementById('joystick-base');
const joystickStick = document.getElementById('joystick-stick');

const GAME_MODES = {
    normal: {
        key: 'normal',
        label: 'Normal',
        enemyHpMul: 1,
        enemySpeedMul: 1,
        enemySpawnMul: 1,
        xpMul: 1
    },
    hyper: {
        key: 'hyper',
        label: 'Hyper',
        enemyHpMul: 1.3,
        enemySpeedMul: 1.2,
        enemySpawnMul: 1.25,
        xpMul: 1.3
    },
    endless: {
        key: 'endless',
        label: 'Endless',
        enemyHpMul: 1.15,
        enemySpeedMul: 1.1,
        enemySpawnMul: 1.18,
        xpMul: 1.1
    },
    adventure: {
        key: 'adventure',
        label: 'Adventure',
        enemyHpMul: 1.05,
        enemySpeedMul: 1.08,
        enemySpawnMul: 1.12,
        xpMul: 1.05
    }
};

const SAVE_KEY = 'vamser_meta_v1';

const CHARACTER_DB = [
    { id: 'hunter', name: '헌터 루카', desc: '기본형. 안정적인 시작.', baseHp: 100, speed: 5, startWeapon: 'wand', unlock: null },
    { id: 'knight', name: '나이트 이리스', desc: '체력이 높고 채찍 시작.', baseHp: 125, speed: 4.7, startWeapon: 'whip', unlock: { type: 'kills', value: 120 } },
    { id: 'rogue', name: '로그 베인', desc: '이속이 빠르고 단검 시작.', baseHp: 90, speed: 5.8, startWeapon: 'dagger', unlock: { type: 'kills', value: 300 } },
    { id: 'cleric', name: '클레릭 세라', desc: '마늘 시작, 생존 특화.', baseHp: 110, speed: 4.9, startWeapon: 'garlic', unlock: { type: 'time', value: 120 } },
    { id: 'storm', name: '스톰 볼트', desc: '번개 시작, 공격적 성장.', baseHp: 95, speed: 5.2, startWeapon: 'lightning', unlock: { type: 'kills', value: 650 } },
    { id: 'frost', name: '프로스트 유나', desc: '서리 시작, 제어 특화.', baseHp: 105, speed: 5.1, startWeapon: 'frost', unlock: { type: 'time', value: 240 } }
];

const STAGE_DB = [
    { id: 'courtyard', name: '성 안뜰', desc: '기본 스테이지', danger: 1 },
    { id: 'library', name: '저주 도서관', desc: '직선 웨이브 강화', danger: 1.1 },
    { id: 'catacomb', name: '지하 묘지', desc: '엘리트 출현 빈도 증가', danger: 1.2 }
];

const ARCANA_DB = [
    { id: 'iron_will', name: 'I. 강철 의지', desc: '최대 체력 +25, 피해 8% 경감' },
    { id: 'swift_blade', name: 'II. 질풍의 칼날', desc: '지팡이 투사체 1개 추가, 속도 20% 증가' },
    { id: 'blood_harvest', name: 'III. 피의 수확', desc: '처치 시 추가 회복' },
    { id: 'storm_oath', name: 'IV. 폭풍 서약', desc: '번개 계열 피해 증가' },
    { id: 'frozen_crown', name: 'V. 한기의 왕관', desc: '감속 효과 강화' },
    { id: 'greed_sigil', name: 'VI. 탐욕의 인장', desc: '골드 및 드롭률 증가' },
    { id: 'echo_time', name: 'VII. 시간의 메아리', desc: '쿨다운 추가 감소' },
    { id: 'magnet_star', name: 'VIII. 자성 항성', desc: '자석 범위/보석 흡인 강화' }
];

const EVOLUTION_DB = [
    { id: 'holywand', base: 'wand', needPassive: 'cdr', name: '성역 지팡이', desc: '지팡이가 관통 성능과 피해를 얻음' },
    { id: 'soulgarlic', base: 'garlic', needPassive: 'lifesteal', name: '혼령 마늘', desc: '아우라 범위와 흡혈량 강화' },
    { id: 'deathspiral', base: 'axe', needPassive: 'speed', name: '죽음의 나선', desc: '도끼 다발이 크게 강화됨' },
    { id: 'thunderloop', base: 'lightning', needPassive: 'luck', name: '천둥 고리', desc: '번개가 연쇄 낙뢰를 생성' },
    { id: 'absolutezero', base: 'frost', needPassive: 'magnetplus', name: '절대영도', desc: '서리탄으로 주변 적까지 감속' }
];

const SECRET_CODES = {
    NIGHTFALL: { type: 'unlock_character', id: 'storm', message: '스톰 볼트가 해금되었습니다.' },
    RELICROOM: { type: 'unlock_arcana_all', message: '모든 아르카나가 해금되었습니다.' },
    GOLDRUSH: { type: 'gold', amount: 500, message: '500 골드를 획득했습니다.' },
    BONECAT: { type: 'unlock_stage', id: 'catacomb', message: '지하 묘지가 해금되었습니다.' }
};

let player = { x: 0, y: 0, size: 25, hp: 100, maxHp: 100, speed: 5, level: 1, xp: 0, nextXp: 5 };
let camera = { x: 0, y: 0 };
let inputTarget = { screenX: 0, screenY: 0, active: false, touchActive: false, pointerId: null };
let keys = { up: false, down: false, left: false, right: false };
let joystick = { active: false, pointerId: null, dx: 0, dy: 0, maxRadius: 52 };
let nextSpawnAt = 0.5;
let frameId = null;
let invulnerableUntil = 0;
let enemies = [], bullets = [], gems = [], items = [];
let axes = [], holyPools = [], lightningEffects = [], whipEffects = [];
let hitEffects = [], damageTexts = [];
let pools = { enemies: [], bullets: [] };
let score = 0, isPaused = false, gameOver = false;
let gameTime = 0, lastFrameTime = performance.now();
let playerFacingAngle = 0;
let gameStarted = false;
let gameMode = GAME_MODES.normal;
let selectedCharacterId = 'hunter';
let selectedStageId = 'courtyard';
let nextRandomEventAt = 30;
let selectedArcanas = [];
const adventureClearTime = 180;
let playerDamageAccumulator = 0;
let playerLastDamageTextAt = 0;
let playerLastHitFxAt = 0;

let bossSpawned = { mid: false, final: false };
let swarmsTriggered = [];
const levelUpQueue = [];
let runGold = 0;
let metaState = null;

let weapons = {};

const skillDB = [
    { id: 'wand', name: '마법 지팡이', desc: '자동 공격 투사체 추가 및 강화', maxLevel: 5 },
    { id: 'garlic', name: '마늘', desc: '주변 적에게 지속 피해 아우라 생성', maxLevel: 5 },
    { id: 'orbit', name: '마법서', desc: '캐릭터 주변을 도는 보호막 생성', maxLevel: 5 },
    { id: 'whip', name: '채찍', desc: '전방 부채꼴 근접 일격', maxLevel: 5 },
    { id: 'dagger', name: '단검', desc: '이동 방향으로 빠른 연사 투척', maxLevel: 5 },
    { id: 'axe', name: '도끼', desc: '포물선으로 떨어지는 광역 타격', maxLevel: 5 },
    { id: 'lightning', name: '번개 고리', desc: '주기적으로 적에게 낙뢰', maxLevel: 5 },
    { id: 'holywater', name: '성수', desc: '바닥 장판 생성 지속 피해', maxLevel: 5 },
    { id: 'frost', name: '서리탄', desc: '피격 적 감속 및 피해', maxLevel: 5 },
    { id: 'speed', name: '신발', desc: '이동 속도 증가', maxLevel: 5, level: 0 },
    { id: 'lifesteal', name: '흡혈', desc: '처치 시 체력 회복', maxLevel: 5, level: 0 },
    { id: 'luck', name: '행운', desc: '아이템 드롭 확률 증가', maxLevel: 5, level: 0 },
    { id: 'cdr', name: '쿨다운 룬', desc: '모든 무기 재사용시간 감소', maxLevel: 5, level: 0 },
    { id: 'magnetplus', name: '자석 오라', desc: '보석 흡수 반경 증가', maxLevel: 5, level: 0 },
    { id: 'heal', name: '고기 (소모품)', desc: '즉시 체력을 50% 회복합니다', maxLevel: 99 }
];

function getDefaultMetaState() {
    return {
        soundEnabled: true,
        gold: 0,
        totalKills: 0,
        bestTime: 0,
        unlockedCharacters: ['hunter'],
        unlockedStages: ['courtyard', 'library'],
        unlockedArcanas: ['iron_will', 'swift_blade', 'blood_harvest'],
        collection: { weapons: {}, passives: {}, evolutions: {}, enemies: {} },
        bestiary: {},
        secretsUsed: []
    };
}

function loadMetaState() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        const base = getDefaultMetaState();
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        return {
            ...base,
            ...parsed,
            collection: { ...base.collection, ...(parsed.collection || {}) },
            bestiary: { ...(parsed.bestiary || {}) }
        };
    } catch (_) {
        return getDefaultMetaState();
    }
}

function saveMetaState() {
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(metaState));
    } catch (_) {
        document.getElementById('storage-warning').hidden = false;
    }
}

function isCharacterUnlocked(id) {
    return metaState.unlockedCharacters.includes(id);
}

function isStageUnlocked(id) {
    return metaState.unlockedStages.includes(id);
}

function unlockCharacter(id) {
    if (!metaState.unlockedCharacters.includes(id)) metaState.unlockedCharacters.push(id);
}

function unlockStage(id) {
    if (!metaState.unlockedStages.includes(id)) metaState.unlockedStages.push(id);
}

function unlockArcana(id) {
    if (!metaState.unlockedArcanas.includes(id)) metaState.unlockedArcanas.push(id);
}

function markCollection(type, id) {
    if (!metaState.collection[type]) metaState.collection[type] = {};
    metaState.collection[type][id] = true;
}

function tryUnlockProgression() {
    CHARACTER_DB.forEach(ch => {
        if (!ch.unlock || isCharacterUnlocked(ch.id)) return;
        if (ch.unlock.type === 'kills' && metaState.totalKills >= ch.unlock.value) unlockCharacter(ch.id);
        if (ch.unlock.type === 'time' && metaState.bestTime >= ch.unlock.value) unlockCharacter(ch.id);
    });
    if (metaState.totalKills >= 450) unlockStage('catacomb');
    if (metaState.totalKills >= 80) unlockArcana('storm_oath');
    if (metaState.totalKills >= 150) unlockArcana('frozen_crown');
    if (metaState.totalKills >= 260) unlockArcana('greed_sigil');
    if (metaState.totalKills >= 380) unlockArcana('echo_time');
    if (metaState.bestTime >= 180) unlockArcana('magnet_star');
}

function applySecretCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return '비밀 코드를 입력하세요.';
    const rule = SECRET_CODES[code];
    if (!rule) {
        return '알 수 없는 비밀 코드입니다.';
    }
    if (metaState.secretsUsed.includes(code)) {
        return '이미 사용한 비밀 코드입니다.';
    }
    metaState.secretsUsed.push(code);
    if (rule.type === 'unlock_character') unlockCharacter(rule.id);
    if (rule.type === 'unlock_stage') unlockStage(rule.id);
    if (rule.type === 'unlock_arcana_all') ARCANA_DB.forEach(a => unlockArcana(a.id));
    if (rule.type === 'gold') metaState.gold += rule.amount || 0;
    tryUnlockProgression();
    saveMetaState();
    refreshTitleSelectors();
    return rule.message;
}

function getCharacterById(id) {
    return CHARACTER_DB.find(ch => ch.id === id) || CHARACTER_DB[0];
}

function getStageById(id) {
    return STAGE_DB.find(st => st.id === id) || STAGE_DB[0];
}

metaState = loadMetaState();
tryUnlockProgression();
saveMetaState();

const soundButtons = document.querySelectorAll('.sound-toggle');
function refreshSoundButtons() {
    const enabled = metaState.soundEnabled;
    for (const button of soundButtons) {
        button.setAttribute('aria-pressed', String(enabled));
        button.title = enabled ? '효과음 끄기' : '효과음 켜기';
        button.querySelector('use').setAttribute('href', enabled ? '#volume-on' : '#volume-off');
    }
}
for (const button of soundButtons) {
    button.onclick = () => {
        metaState.soundEnabled = !metaState.soundEnabled;
        if (metaState.soundEnabled) reelAudio.prepare();
        else reelAudio.silence();
        refreshSoundButtons();
        saveMetaState();
    };
}
refreshSoundButtons();

function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const secs = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
}

function countUnlockedWeapons() {
    return ['wand', 'garlic', 'orbit', 'whip', 'dagger', 'axe', 'lightning', 'holywater', 'frost']
        .reduce((acc, id) => acc + (weapons[id].level > 0 ? 1 : 0), 0);
}

function resetSkillLevels() {
    ['speed', 'lifesteal', 'luck', 'cdr', 'magnetplus'].forEach(id => {
        const skill = skillDB.find(x => x.id === id);
        if (skill) skill.level = 0;
    });
}

function resetGameState() {
    const character = getCharacterById(selectedCharacterId);
    const stage = getStageById(selectedStageId);
    const stageDanger = stage.danger || 1;
    player = { x: 0, y: 0, size: 25, hp: character.baseHp, maxHp: character.baseHp, speed: character.speed, level: 1, xp: 0, nextXp: 5 };
    camera = { x: 0, y: 0 };
    inputTarget = { screenX: 0, screenY: 0, active: false, touchActive: false, pointerId: null };
    keys = { up: false, down: false, left: false, right: false };
    joystick = { active: false, pointerId: null, dx: 0, dy: 0, maxRadius: 52 };
    nextSpawnAt = 0.5;
    invulnerableUntil = 0;
    enemies = [];
    bullets = [];
    gems = [];
    items = [];
    axes = [];
    holyPools = [];
    lightningEffects = [];
    whipEffects = [];
    hitEffects = [];
    damageTexts = [];
    pools = { enemies: [], bullets: [] };
    score = 0;
    runGold = 0;
    isPaused = false;
    gameOver = false;
    gameTime = 0;
    playerFacingAngle = 0;
    selectedArcanas = [];
    nextRandomEventAt = 28;
    playerDamageAccumulator = 0;
    playerLastDamageTextAt = 0;
    playerLastHitFxAt = 0;
    bossSpawned = { mid: false, final: false };
    swarmsTriggered = [];
    levelUpQueue.length = 0;
    weapons = {
        wand: { level: 0, damage: 15, cooldown: 600, count: 1, lastFire: 0, evolved: false },
        garlic: { level: 0, damage: 5, radius: 120, cooldown: 500, lastFire: 0 },
        orbit: { level: 0, damage: 10, count: 0, speed: 0.05, radius: 150, angle: 0 },
        whip: { level: 0, damage: 28, cooldown: 900, range: 220, arc: 1.35, lastFire: 0, evolved: false },
        dagger: { level: 0, damage: 10, cooldown: 180, speed: 21, count: 1, lastFire: 0 },
        axe: { level: 0, damage: 22, cooldown: 1100, count: 1, lastFire: 0, evolved: false },
        lightning: { level: 0, damage: 34, cooldown: 1800, count: 1, lastFire: 0, evolved: false },
        holywater: { level: 0, damage: 8, cooldown: 1500, count: 1, radius: 95, duration: 2.4, lastFire: 0 },
        frost: { level: 0, damage: 12, cooldown: 720, count: 1, slow: 0.26, slowDuration: 1.3, lastFire: 0, evolved: false }
    };
    if (weapons[character.startWeapon]) {
        weapons[character.startWeapon].level = 1;
        markCollection('weapons', character.startWeapon);
    } else {
        weapons.wand.level = 1;
        markCollection('weapons', 'wand');
    }
    Object.values(weapons).forEach(w => {
        if (w.damage) w.damage *= stageDanger;
    });
    resetSkillLevels();
    scoreEl.innerText = '0';
    levelEl.innerText = '1';
    timerEl.innerText = '00:00';
    updateHpBar();
    gainXp(0);
    updateObjective();
}

function spawnHitEffect(x, y, color = '#ffe39a', size = 18) {
    hitEffects.push({ x, y, color, size, life: 0.22, maxLife: 0.22 });
}

function spawnDamageText(x, y, amount, color = '#ffe39a') {
    damageTexts.push({
        x,
        y,
        value: String(amount),
        color,
        life: 0.75,
        maxLife: 0.75,
        vx: (Math.random() - 0.5) * 32,
        vy: -88
    });
}

function applyDamageToEnemy(en, amount, color, timestamp) {
    if (amount <= 0 || en.hp <= 0) return;
    en.hp -= amount;
    const now = timestamp;
    if (!en.lastHitFxAt || now - en.lastHitFxAt > 45) {
        spawnHitEffect(en.x, en.y, color || '#ffe39a', Math.min(42, en.size * 0.9));
        en.lastHitFxAt = now;
    }
    en.pendingDamage = (en.pendingDamage || 0) + amount;
    if (!en.lastDamageTextAt || now - en.lastDamageTextAt > 120) {
        spawnDamageText(en.x + (Math.random() * 10 - 5), en.y - en.size - 8, Math.max(1, Math.round(en.pendingDamage)), '#ffe39a');
        en.pendingDamage = 0;
        en.lastDamageTextAt = now;
    }
}

function updateVisualEffects(dt) {
    for (let i = hitEffects.length - 1; i >= 0; i--) {
        const fx = hitEffects[i];
        fx.life -= dt;
        fx.size += 110 * dt;
        if (fx.life <= 0) hitEffects.splice(i, 1);
    }
    for (let i = damageTexts.length - 1; i >= 0; i--) {
        const txt = damageTexts[i];
        txt.life -= dt;
        txt.x += txt.vx * dt;
        txt.y += txt.vy * dt;
        txt.vy += 120 * dt;
        if (txt.life <= 0) damageTexts.splice(i, 1);
    }
    for (let i = lightningEffects.length - 1; i >= 0; i--) {
        lightningEffects[i].life -= dt;
        if (lightningEffects[i].life <= 0) lightningEffects.splice(i, 1);
    }
    for (let i = whipEffects.length - 1; i >= 0; i--) {
        whipEffects[i].life -= dt;
        if (whipEffects[i].life <= 0) whipEffects.splice(i, 1);
    }
}

function getSkillLevel(id) {
    const skill = skillDB.find(s => s.id === id);
    return skill && skill.level !== undefined ? skill.level : 0;
}

function getCooldownScale() {
    return Math.max(0.35, 1 - getSkillLevel('cdr') * 0.08 - getArcanaCooldownBonus());
}

function getLuckFactor() {
    return 1 + getSkillLevel('luck') * 0.25;
}

function getMagnetRadiusBonus() {
    return getSkillLevel('magnetplus') * 40 + getMagnetArcanaBonus();
}

function hasArcana(id) {
    return selectedArcanas.includes(id);
}

function getDamageReduction() {
    return hasArcana('iron_will') ? 0.08 : 0;
}

function getGoldFactor() {
    return hasArcana('greed_sigil') ? 1.35 : 1;
}

function getProjectileBonus() {
    return hasArcana('swift_blade') ? 1 : 0;
}

function getArcanaCooldownBonus() {
    return hasArcana('echo_time') ? 0.08 : 0;
}

function getFrostBonus() {
    return hasArcana('frozen_crown') ? 0.15 : 0;
}

function getLifestealBonus() {
    return hasArcana('blood_harvest') ? 1.3 : 1;
}

function getMagnetArcanaBonus() {
    return hasArcana('magnet_star') ? 90 : 0;
}

function getEligibleEvolutionChoices() {
    return EVOLUTION_DB.filter(evo => {
        const baseWeapon = weapons[evo.base];
        if (!baseWeapon || baseWeapon.level < 5 || baseWeapon.evolved) return false;
        const passiveLv = getSkillLevel(evo.needPassive);
        return passiveLv >= 3;
    });
}

function applyEvolution(evoId) {
    const evo = EVOLUTION_DB.find(x => x.id === evoId);
    if (!evo) return;
    const w = weapons[evo.base];
    if (!w || w.evolved) return;
    w.evolved = true;
    if (evo.id === 'holywand') {
        w.damage += 16;
        w.count += 2;
        w.cooldown = Math.max(220, w.cooldown - 150);
    } else if (evo.id === 'soulgarlic') {
        weapons.garlic.damage += 8;
        weapons.garlic.radius += 55;
    } else if (evo.id === 'deathspiral') {
        weapons.axe.damage += 14;
        weapons.axe.count += 2;
    } else if (evo.id === 'thunderloop') {
        weapons.lightning.damage += 20;
        weapons.lightning.count += 1;
        weapons.lightning.cooldown = Math.max(1100, weapons.lightning.cooldown - 250);
    } else if (evo.id === 'absolutezero') {
        weapons.frost.damage += 12;
        weapons.frost.slow = Math.min(0.8, weapons.frost.slow + 0.2);
        weapons.frost.count += 1;
    }
    markCollection('evolutions', evo.id);
    spawnDamageText(player.x, player.y - 40, evo.name, '#9fffd0');
}

function buildReel(button, choice, index) {
    button.className = 'reel';
    const windowEl = label('span', '');
    windowEl.className = 'reel-window';
    windowEl.setAttribute('aria-hidden', 'true');
    const strip = label('span', '');
    strip.className = 'reel-strip';
    strip.append(pixelIcon('skill-' + choice.id));
    windowEl.append(strip);
    const caption = label('span', '');
    caption.className = 'reel-caption';
    const name = choice.id === 'heal' ? '고기' : choice.name;
    caption.append(label('strong', name));
    if (choice.rank || choice.id === 'heal') {
        caption.append(label('b', choice.rank ? 'Lv.' + choice.rank : '소모품'));
    }
    caption.append(label('small', choice.desc));
    button.append(windowEl, caption, label('kbd', String(index + 1)));
}

function spinReels(pool) {
    const strips = skillsContainer.querySelectorAll('.reel-strip');
    const buttons = [...skillsContainer.children];
    const spins = [];
    const finish = () => {
        reelAudio.land(true);
        for (const spin of spins) spin.cancel();
        for (const strip of strips) strip.replaceChildren(strip.firstElementChild);
        levelModal.classList.remove('spinning');
        stopReelsBtn.hidden = true;
        stopReelsBtn.onclick = null;
        for (const button of buttons) button.disabled = false;
        reelHint.textContent = '하나를 선택하세요';
        buttons[0].focus({ preventScroll: true });
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
        finish();
        return;
    }
    reelAudio.spin();
    levelModal.classList.add('spinning');
    reelHint.textContent = '';
    stopReelsBtn.hidden = false;
    stopReelsBtn.onclick = finish;
    stopReelsBtn.focus({ preventScroll: true });
    // The first symbol is the actual pick. The remaining strip is purely visual.
    strips.forEach((strip, index) => {
        const steps = 8 + index * 2;
        for (let i = 0; i < steps; i++) {
            strip.append(pixelIcon('skill-' + pool[(i + index * 3) % pool.length].id));
        }
        const spin = strip.animate([
            { transform: 'translateY(-' + steps * 100 + '%)' },
            { transform: 'translateY(6%)', offset: 0.9, easing: 'ease-out' },
            { transform: 'translateY(0)' }
        ], { duration: 660 + index * 230, easing: 'cubic-bezier(.24,.4,.46,1)' });
        spin.onfinish = () => {
            if (!levelModal.classList.contains('spinning') || !strip.isConnected) return;
            buttons[index].classList.add('landed');
            if (index === strips.length - 1) finish();
            else reelAudio.land(false);
        };
        spins.push(spin);
    });
}

function showChoices(title, choices, onChoose, reelPool = null) {
    suspend('choice');
    document.getElementById('level-up-title').textContent = title;
    levelModal.classList.toggle('slot-machine', !!reelPool);
    reelActions.hidden = !reelPool;
    skillsContainer.replaceChildren();
    choices.forEach((choice, i) => {
        const button = document.createElement('button');
        if (reelPool) {
            buildReel(button, choice, i);
        } else {
            button.className = 'skill-btn';
            const name = label('span', choice.name + (choice.rank ? ' · Lv.' + choice.rank : ''));
            name.append(label('small', choice.desc));
            button.append(name, label('kbd', String(i + 1)));
        }
        button.onclick = () => {
            if (!levelModal.open || !button.isConnected) return;
            levelModal.close();
            onChoose(choice.id);
            if (levelUpQueue.length) triggerLevelUpUI();
            else resumeGame();
        };
        skillsContainer.append(button);
    });
    if (reelPool) {
        stopReelsBtn.hidden = false;
        for (const button of skillsContainer.children) button.disabled = true;
    }
    levelModal.showModal();
    if (reelPool) spinReels(reelPool);
    else skillsContainer.firstElementChild.focus();
}

function takeThree(pool) {
    const picks = [];
    while (pool.length && picks.length < 3) {
        picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    return picks;
}

function applyArcana(id) {
    selectedArcanas.push(id);
    if (id === 'iron_will') {
        player.maxHp += 25;
        player.hp += 25;
        updateHpBar();
    }
}

function triggerEvolutionUI() {
    const choices = getEligibleEvolutionChoices().slice(0, 3);
    if (!choices.length) return false;
    showChoices('무기 진화', choices, applyEvolution);
    return true;
}

function applyRandomEvent() {
    const roll = Math.random();
    if (roll < 0.25) {
        spawnSwarm();
        spawnDamageText(player.x, player.y - 50, '웨이브!', '#ffcf77');
    } else if (roll < 0.5) {
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.25);
        updateHpBar();
        spawnDamageText(player.x, player.y - 50, '+치유', '#9effa8');
    } else if (roll < 0.75) {
        for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 / 12) * i;
            gems.push({ x: player.x + Math.cos(a) * 120, y: player.y + Math.sin(a) * 120, color: '#e4d36f', value: 3, size: 7, isMagnetic: true });
        }
        spawnDamageText(player.x, player.y - 50, '보물비', '#ffe9a6');
    } else {
        enemies.forEach(en => {
            if (!en.isBoss) applyDamageToEnemy(en, 18, '#ffd4d4', gameTime * 1000);
        });
        spawnDamageText(player.x, player.y - 50, '심판', '#ffaaaa');
    }
}

function applyLimitBreakBonus() {
    const keys = Object.keys(weapons).filter(k => weapons[k].level > 0);
    if (keys.length === 0) return;
    const key = keys[Math.floor(Math.random() * keys.length)];
    const w = weapons[key];
    if (w.damage) w.damage += 2;
    if (w.count !== undefined && Math.random() < 0.22) w.count += 1;
    if (w.cooldown) w.cooldown = Math.max(120, w.cooldown - 8);
}

function applyLifestealOnKill() {
    const lv = getSkillLevel('lifesteal');
    const health = lv > 0 ? (2 + lv * 0.6) * getLifestealBonus() : hasArcana('blood_harvest') ? 1 : 0;
    const heal = Math.min(health + (weapons.garlic.evolved ? 1 : 0), player.maxHp - player.hp);
    if (heal <= 0) return;
    player.hp += heal;
    updateHpBar();
}

function clearInput() {
    keys = { up: false, down: false, left: false, right: false };
    inputTarget.active = false;
    inputTarget.touchActive = false;
    inputTarget.pointerId = null;
    joystick.active = false;
    joystick.pointerId = null;
    joystick.dx = joystick.dy = 0;
    resetJoystickStick();
}

function suspend(screen) {
    isPaused = true;
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    clearInput();
    gameContainer.dataset.screen = screen;
}

function resumeGame() {
    if (gameOver || !gameStarted || frameId !== null) return;
    reelAudio.prepare();
    if (gameContainer.dataset.screen === 'choice') invulnerableUntil = gameTime + 0.65;
    gameContainer.dataset.screen = 'playing';
    clearInput();
    isPaused = false;
    gameContainer.focus({preventScroll: true});
    lastFrameTime = performance.now();
    frameId = requestAnimationFrame(updateGame);
}

function pauseGame() {
    if (!gameStarted || isPaused || gameOver) return;
    suspend('paused');
    showEquipment();
    pauseModal.showModal();
}

function openTitle() {
    gameOverModal.close();
    gameStarted = false;
    gameOver = false;
    suspend('title');
    refreshTitleSelectors();
}

function showResult(win, retired = false) {
    if (gameOver) return;
    gameOver = true;
    suspend('result');
    endTitleEl.textContent = win ? 'STAGE CLEAR!' : retired ? '원정 종료' : 'GAME OVER';
    endTitleEl.style.color = win || retired ? 'var(--gold)' : '#ff8e79';
    const reason = gameMode.key === 'adventure' ? '3분 생존 성공' : '최종 보스 처치';
    endSubtitleEl.textContent = [gameMode.label, getStageById(selectedStageId).name,
        win ? reason : getCharacterById(selectedCharacterId).name].join(' · ');
    resultTimeEl.textContent = formatTime(gameTime);
    resultKillsEl.textContent = score;
    resultLevelEl.textContent = player.level;
    resultWeaponsEl.textContent = countUnlockedWeapons();
    runGold = Math.floor((score * 1.8 + gameTime * 0.4 + (win ? 120 : 0)) * getGoldFactor());
    metaState.gold += runGold;
    metaState.totalKills += score;
    metaState.bestTime = Math.max(metaState.bestTime, gameTime);
    const before = new Set([...metaState.unlockedCharacters, ...metaState.unlockedStages, ...metaState.unlockedArcanas]);
    tryUnlockProgression();
    saveMetaState();
    const unlocked = [...metaState.unlockedCharacters, ...metaState.unlockedStages, ...metaState.unlockedArcanas]
        .filter(id => !before.has(id))
        .map(id => [...CHARACTER_DB, ...STAGE_DB, ...ARCANA_DB].find(entry => entry.id === id).name);
    document.getElementById('reward').textContent = '+' + runGold.toLocaleString() + ' 골드';
    document.getElementById('unlocks').textContent = unlocked.length ? '새로 해금 · ' + unlocked.join(', ') : '';
    gameOverModal.showModal();
    restartBtn.focus();
}

function startGameSession() {
    if (panel.open || (gameStarted && !gameOver)) return;
    gameOverModal.close();
    gameMode = GAME_MODES[modeSelectEl.value];
    resetGameState();
    gameStarted = true;
    gameContainer.dataset.screen = 'playing';
    resizeCanvasForDevice();
    resumeGame();
}

function updateObjective() {
    let goal;
    if (!bossSpawned.mid) goal = '00:30 중간 보스';
    else if (gameMode.key === 'adventure') goal = '03:00까지 생존';
    else if (!bossSpawned.final) goal = '01:00 최종 보스';
    else goal = gameMode.key === 'endless' ? '무한 생존' : '최종 보스 처치';
    if (goalEl.textContent !== goal) goalEl.textContent = goal;
}

function distSq(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
}

function isOnScreen(x, y, padding = 40) {
    return x > camera.x - padding && x < camera.x + viewWidth + padding && y > camera.y - padding && y < camera.y + viewHeight + padding;
}

function pullEnemy(props) {
    const en = pools.enemies.pop() || {};
    en.x = props.x;
    en.y = props.y;
    en.size = props.size;
    en.hp = props.hp;
    en.maxHp = props.maxHp;
    en.speed = props.speed;
    en.color = props.color;
    en.isBoss = props.isBoss;
    en.enemyType = props.enemyType || 'skull';
    en.lastHitByOrbit = 0;
    en.lastHitFxAt = 0;
    en.lastDamageTextAt = 0;
    en.pendingDamage = 0;
    en.slowUntil = 0;
    en.slowFactor = 0;
    return en;
}

function releaseEnemy(index) {
    const en = enemies[index];
    enemies.splice(index, 1);
    if (pools.enemies.length < 1200) pools.enemies.push(en);
}

function pullBullet(props) {
    const b = pools.bullets.pop() || {};
    b.x = props.x;
    b.y = props.y;
    b.vx = props.vx;
    b.vy = props.vy;
    b.damage = props.damage;
    b.pierce = props.pierce || 0;
    b.hits = b.pierce ? new Set() : null;
    return b;
}

function releaseBullet(index) {
    const b = bullets[index];
    bullets.splice(index, 1);
    if (pools.bullets.length < 1500) pools.bullets.push(b);
}

function resetJoystickStick() {
    joystick.maxRadius = Math.max(36, joystickBase.clientWidth * 0.29);
    joystickStick.style.transform = 'translate(-50%, -50%)';
}

function updateJoystickFromClient(clientX, clientY) {
    const rect = joystickBase.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const length = Math.hypot(dx, dy);
    if (length > joystick.maxRadius) {
        const scale = joystick.maxRadius / length;
        dx *= scale;
        dy *= scale;
    }

    joystick.dx = dx / joystick.maxRadius;
    joystick.dy = dy / joystick.maxRadius;
    joystickStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

function updateInputFromClient(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    inputTarget.screenX = (clientX - rect.left) * (viewWidth / rect.width);
    inputTarget.screenY = (clientY - rect.top) * (viewHeight / rect.height);
}

canvas.addEventListener('pointermove', e => {
    if (isPaused) return;
    if (e.pointerType === 'mouse') {
        updateInputFromClient(e.clientX, e.clientY);
        inputTarget.active = true;
    } else if (inputTarget.touchActive && e.pointerId === inputTarget.pointerId) {
        updateInputFromClient(e.clientX, e.clientY);
        inputTarget.active = true;
        e.preventDefault();
    }
});

canvas.addEventListener('pointerdown', e => {
    if (isPaused) return;
    canvas.setPointerCapture(e.pointerId);
    updateInputFromClient(e.clientX, e.clientY);
    inputTarget.active = true;
    if (e.pointerType !== 'mouse') {
        inputTarget.touchActive = true;
        inputTarget.pointerId = e.pointerId;
        e.preventDefault();
    }
});

function releaseTouchInput(e) {
    if (e.pointerType !== 'mouse' && e.pointerId === inputTarget.pointerId) {
        inputTarget.touchActive = false;
        inputTarget.pointerId = null;
        inputTarget.active = false;
    }
}

canvas.addEventListener('pointerup', releaseTouchInput);
canvas.addEventListener('pointercancel', releaseTouchInput);

joystickBase.addEventListener('pointerdown', e => {
    if (isPaused || joystick.active) return;
    joystickBase.setPointerCapture(e.pointerId);
    joystick.active = true;
    joystick.pointerId = e.pointerId;
    updateJoystickFromClient(e.clientX, e.clientY);
    e.preventDefault();
});

joystickBase.addEventListener('pointermove', e => {
    if (!joystick.active || e.pointerId !== joystick.pointerId) return;
    updateJoystickFromClient(e.clientX, e.clientY);
    e.preventDefault();
});

function releaseJoystick(e) {
    if (e.pointerId !== joystick.pointerId) return;
    joystick.active = false;
    joystick.pointerId = null;
    joystick.dx = 0;
    joystick.dy = 0;
    resetJoystickStick();
}

joystickBase.addEventListener('pointerup', releaseJoystick);
joystickBase.addEventListener('pointercancel', releaseJoystick);

startBtn.addEventListener('click', startGameSession);
restartBtn.addEventListener('click', startGameSession);
backTitleBtn.addEventListener('click', openTitle);
document.getElementById('pause-btn').onclick = pauseGame;
document.getElementById('resume-btn').onclick = () => {
    pauseModal.close();
    resumeGame();
};
document.getElementById('quit-btn').onclick = () => {
    pauseModal.close();
    showResult(false, true);
};
pauseModal.oncancel = event => {
    event.preventDefault();
    pauseModal.close();
    resumeGame();
};
levelModal.oncancel = event => event.preventDefault();
gameOverModal.oncancel = event => {
    event.preventDefault();
    openTitle();
};
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        reelAudio.silence();
        if (levelModal.classList.contains('spinning')) stopReelsBtn.click();
        pauseGame();
    }
});
window.addEventListener('blur', clearInput);

const directions = {arrowup:'up', w:'up', arrowdown:'down', s:'down', arrowleft:'left', a:'left', arrowright:'right', d:'right'};
window.addEventListener('keydown', e => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || panel.open) return;
    const key = e.key.toLowerCase();
    if (e.repeat && (key === ' ' || key === 'enter' || key === 'escape')) {
        e.preventDefault();
        return;
    }
    if (levelModal.open) {
        if (levelModal.classList.contains('spinning')) {
            if ([' ', 'enter', '1', '2', '3'].includes(key)) {
                e.preventDefault();
                if (!e.repeat) stopReelsBtn.click();
            }
            return;
        }
        if (!e.repeat && ['1','2','3'].includes(key)) skillsContainer.children[Number(key) - 1]?.click();
        return;
    }
    if (pauseModal.open) return;
    if (gameOver) {
        if (key === 'r' && !e.repeat) startGameSession();
        return;
    }
    if (!gameStarted) {
        if (!e.target.closest('button,input') && (key === 'enter' || key === ' ')) {
            e.preventDefault();
            startGameSession();
        }
        return;
    }
    if (key === 'escape' || (key === 'p' && !e.repeat)) {
        e.preventDefault();
        pauseGame();
    } else if (directions[key]) {
        e.preventDefault();
        inputTarget.active = false;
        keys[directions[key]] = true;
    }
});
window.addEventListener('keyup', e => {
    const direction = directions[e.key.toLowerCase()];
    if (direction) keys[direction] = false;
});

function spawnEnemy(bossDue) {
    if (bossDue || enemies.length < 350) {
        const margin = 100;
        const side = Math.floor(Math.random() * 4);
        let x, y;
        if (side === 0) { x = camera.x + Math.random() * viewWidth; y = camera.y - margin; }
        else if (side === 1) { x = camera.x + viewWidth + margin; y = camera.y + Math.random() * viewHeight; }
        else if (side === 2) { x = camera.x + Math.random() * viewWidth; y = camera.y + viewHeight + margin; }
        else { x = camera.x - margin; y = camera.y + Math.random() * viewHeight; }

        const stage = getStageById(selectedStageId);
        let hp = (10 + (gameTime * 0.5)) * gameMode.enemyHpMul * (stage.danger || 1);
        let speed = (2 + (gameTime * 0.02)) * gameMode.enemySpeedMul * (1 + ((stage.danger || 1) - 1) * 0.35);
        let enemyType = 'skull';
        let color = '#ff5252';
        const roll = Math.random();
        if ((gameTime > 45 && roll < 0.22) || (selectedStageId === 'catacomb' && roll < 0.33)) {
            enemyType = 'demon';
            hp *= 1.8;
            speed *= 0.9;
            color = '#d84b7a';
        } else if (roll < 0.45) {
            enemyType = 'bat';
            hp *= 0.75;
            speed *= 1.35;
            color = '#b989ff';
        }

        if (!bossSpawned.mid && bossDue) {
            const midHp = 1000 * gameMode.enemyHpMul;
            const midSpeed = 2.5 * gameMode.enemySpeedMul;
            enemies.push(pullEnemy({ x, y, size: 60, hp: midHp, maxHp: midHp, speed: midSpeed, color: '#ff00ff', isBoss: true, enemyType: 'boss_mid' }));
            bossSpawned.mid = true;
        } else if (bossDue && gameMode.key !== 'adventure') {
            const finalHp = 5000 * gameMode.enemyHpMul;
            const finalSpeed = 1.5 * gameMode.enemySpeedMul;
            enemies.push(pullEnemy({ x, y, size: 100, hp: finalHp, maxHp: finalHp, speed: finalSpeed, color: '#ff0000', isBoss: true, enemyType: 'boss_final' }));
            bossSpawned.final = true;
        } else if (bossDue) {
            const finalHp = 3800 * gameMode.enemyHpMul;
            const finalSpeed = 1.8 * gameMode.enemySpeedMul;
            enemies.push(pullEnemy({ x, y, size: 92, hp: finalHp, maxHp: finalHp, speed: finalSpeed, color: '#ff3b3b', isBoss: true, enemyType: 'boss_final' }));
            bossSpawned.final = true;
        } else {
            enemies.push(pullEnemy({ x, y, size: 20, hp, maxHp: hp, speed, color, isBoss: false, enemyType }));
        }
    }

    nextSpawnAt = gameTime + Math.max(0.13, (1 - gameTime * 0.015) / gameMode.enemySpawnMul);
    updateObjective();
}

function spawnSwarm() {
    if (selectedStageId === 'library') {
        for (let i = 0; i < 36; i++) {
            const x = player.x - 900 + i * 50;
            const y = player.y - 680;
            const hp = (6 + gameTime * 0.35) * gameMode.enemyHpMul;
            const speed = (2.7 + gameTime * 0.02) * gameMode.enemySpeedMul;
            enemies.push(pullEnemy({ x, y, size: 15, hp, maxHp: hp, speed, color: '#a98cff', isBoss: false, enemyType: 'bat' }));
        }
        return;
    }
    for (let i = 0; i < 30; i++) {
        let angle = (Math.PI * 2 / 30) * i;
        let r = 900;
        let x = player.x + Math.cos(angle) * r;
        let y = player.y + Math.sin(angle) * r;

        let hp = (5 + (gameTime * 0.3)) * gameMode.enemyHpMul;
        let speed = (2.5 + (gameTime * 0.02)) * gameMode.enemySpeedMul;
        enemies.push(pullEnemy({ x, y, size: 15, hp, maxHp: hp, speed, color: '#ffaa00', isBoss: false, enemyType: 'bat' }));
    }
}

// 아이템 스폰 로직 (레벨업 상자 추가)
function spawnItem(x, y, forcedType = null) {
    let type = forcedType;
    if (!type) {
        const luck = getLuckFactor() * (hasArcana('greed_sigil') ? 1.2 : 1);
        let rand = Math.random();
        if (rand < 0.02 * luck) type = 'potion';                // 체력 회복
        else if (rand < (0.02 + 0.01) * luck) type = 'magnet';  // 자석
        else if (rand < (0.02 + 0.01 + 0.005) * luck) type = 'levelup'; // 레벨업 상자
    }
    if (type) items.push({ x, y, type });
}

// 시간대별 경험치 보석 데이터 생성 함수
function getGemData() {
    if (gameMode.key === 'hyper' && gameTime > 20) return { color: '#ff8f52', value: 7, size: 8 };
    if (gameTime > 60) return { color: '#ff5252', value: 15, size: 8 }; // 60초 이후: 빨간색 (15 XP)
    if (gameTime > 30) return { color: '#4afa4a', value: 5, size: 7 };  // 30초 이후: 초록색 (5 XP)
    return { color: '#4af', value: 1, size: 6 };                        // 기본: 파란색 (1 XP)
}

// 경험치 획득 함수 (증가량 인자 추가)
function gainXp(amount) {
    player.xp += amount * gameMode.xpMul;
    while (player.xp >= player.nextXp) {
        player.xp -= player.nextXp;
        player.level++;
        player.nextXp = Math.floor(player.nextXp * 1.3) + 5;
        levelUpQueue.push(player.level);
    }
    const xpPercent = (player.xp / player.nextXp) * 100;
    xpBar.style.width = xpPercent + '%';
    xpProgress.setAttribute('aria-valuenow', String(Math.round(xpPercent)));
}

function triggerLevelUpUI() {
    const level = levelUpQueue.shift();
    levelEl.textContent = level ?? player.level;
    if (level && level % 5 === 0) {
        const cards = ARCANA_DB.filter(arc => metaState.unlockedArcanas.includes(arc.id) && !hasArcana(arc.id));
        if (cards.length) {
            showChoices('아르카나 선택 · Lv.' + level, takeThree([...cards]), applyArcana, cards);
            return;
        }
    }
    const available = [];
    for (const skill of skillDB) {
        if (skill.id === 'heal') continue;
        const rank = weapons[skill.id]?.level ?? skill.level;
        if (rank >= skill.maxLevel) continue;
        available.push({ ...skill, rank: rank + 1 });
    }
    if (!available.length) {
        applyLimitBreakBonus();
        if (levelUpQueue.length) triggerLevelUpUI();
        else if (isPaused) resumeGame();
        return;
    }
    if (player.hp < player.maxHp) available.push(skillDB.find(s => s.id === 'heal'));
    showChoices(level ? '레벨 업 · Lv.' + level : '보물 상자', takeThree([...available]), applySkill, level ? available : null);
}

function applySkill(id) {
    if (id === 'wand') { weapons.wand.level++; weapons.wand.count++; weapons.wand.damage += 5; }
    if (id === 'garlic') { weapons.garlic.level++; weapons.garlic.radius += 20; weapons.garlic.damage += 3; }
    if (id === 'orbit') { weapons.orbit.level++; weapons.orbit.count++; weapons.orbit.speed += 0.01; }
    if (id === 'whip') { weapons.whip.level++; weapons.whip.damage += 8; weapons.whip.range += 16; weapons.whip.arc += 0.05; }
    if (id === 'dagger') { weapons.dagger.level++; weapons.dagger.damage += 4; weapons.dagger.count++; weapons.dagger.speed += 1; }
    if (id === 'axe') { weapons.axe.level++; weapons.axe.damage += 6; weapons.axe.count++; }
    if (id === 'lightning') { weapons.lightning.level++; weapons.lightning.damage += 10; weapons.lightning.count++; }
    if (id === 'holywater') { weapons.holywater.level++; weapons.holywater.damage += 3; weapons.holywater.count++; weapons.holywater.radius += 10; weapons.holywater.duration += 0.25; }
    if (id === 'frost') { weapons.frost.level++; weapons.frost.damage += 4; weapons.frost.count++; weapons.frost.slow = Math.min(0.6, weapons.frost.slow + 0.06); weapons.frost.slowDuration += 0.12; }
    if (id === 'heal') {
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.5);
        updateHpBar();
    } else if (weapons[id]) {
        markCollection('weapons', id);
    } else {
        skillDB.find(skill => skill.id === id).level++;
        if (id === 'speed') player.speed += 0.5;
        markCollection('passives', id);
    }
}

function updateHpBar() {
    hpProgress.setAttribute('aria-valuetext', Math.max(0, Math.ceil(player.hp)) + ' / ' + player.maxHp);
    const hpPercent = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    hpBar.style.width = hpPercent + '%';
    hpProgress.setAttribute('aria-valuenow', String(Math.max(0, Math.round(hpPercent))));
}

// Only the active run owns a frame. Pausing or finishing stops both spawning and combat.
function updateGame(now) {
    frameId = null;
    if (isPaused) return;
    const dt = Math.max(0, Math.min(0.05, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    stepGame(dt);
    if (!isPaused) {
        updateVisualEffects(dt);
        draw();
        frameId = requestAnimationFrame(updateGame);
    }
}

function stepGame(dt) {
    const dt60 = dt * 60;
    gameTime += dt;
    const timestamp = gameTime * 1000;
    const time = formatTime(gameTime);
    if (timerEl.textContent !== time) timerEl.textContent = time;
    const finalAt = gameMode.key === 'adventure' ? adventureClearTime - 20 : 60;
    const bossDue = (!bossSpawned.mid && gameTime >= 30) || (!bossSpawned.final && gameTime >= finalAt);
    if (gameTime >= nextSpawnAt || bossDue) spawnEnemy(bossDue);
    if (gameTime >= nextRandomEventAt) {
        applyRandomEvent();
        nextRandomEventAt += 30;
    }
    if (gameMode.key === 'adventure' && gameTime >= adventureClearTime) {
        showResult(true);
        return;
    }

    [20, 45, 75].forEach(t => {
        if (gameTime >= t && !swarmsTriggered.includes(t)) {
            swarmsTriggered.push(t);
            spawnSwarm();
        }
    });

    const moveX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const moveY = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (moveX !== 0 || moveY !== 0) {
        const norm = Math.hypot(moveX, moveY) || 1;
        const dirX = moveX / norm;
        const dirY = moveY / norm;
        player.x += dirX * player.speed * dt60;
        player.y += dirY * player.speed * dt60;
        playerFacingAngle = Math.atan2(dirY, dirX);
    } else if (joystick.active) {
        const joyLen = Math.hypot(joystick.dx, joystick.dy);
        if (joyLen > 0.08) {
            const clamped = Math.min(1, joyLen);
            const dirX = joystick.dx / joyLen;
            const dirY = joystick.dy / joyLen;
            player.x += dirX * player.speed * dt60 * clamped;
            player.y += dirY * player.speed * dt60 * clamped;
            playerFacingAngle = Math.atan2(dirY, dirX);
        }
    } else if (inputTarget.active) {
        const targetX = inputTarget.screenX + camera.x;
        const targetY = inputTarget.screenY + camera.y;
        const dSq = distSq(targetX, targetY, player.x, player.y);
        if (dSq > 100) {
            const angle = Math.atan2(targetY - player.y, targetX - player.x);
            player.x += Math.cos(angle) * player.speed * dt60;
            player.y += Math.sin(angle) * player.speed * dt60;
            playerFacingAngle = angle;
        }
    }

    camera.x = player.x - viewWidth / 2;
    camera.y = player.y - viewHeight / 2;
    const cooldownScale = getCooldownScale();

    if (weapons.wand.level > 0 && timestamp - weapons.wand.lastFire > weapons.wand.cooldown * cooldownScale) {
        if (enemies.length > 0) {
            let closest = null;
            let closestDistSq = Infinity;
            for (let i = 0; i < enemies.length; i++) {
                const candidate = enemies[i];
                if (gameTime < 10 && !isOnScreen(candidate.x, candidate.y, -80)) continue;
                const dSq = distSq(candidate.x, candidate.y, player.x, player.y);
                if (dSq < closestDistSq) {
                    closestDistSq = dSq;
                    closest = candidate;
                }
            }
            if (closest && closestDistSq < 1200 * 1200) {
                let baseAng = Math.atan2(closest.y - player.y, closest.x - player.x);
                const boltCount = weapons.wand.count + getProjectileBonus();
                const speed = 15 + getProjectileBonus() * 3;
                for(let i=0; i<boltCount; i++) {
                    let offset = (i - (boltCount - 1) / 2) * 0.2;
                    const bonusDamage = weapons.wand.evolved ? 1.25 : 1;
                    bullets.push(pullBullet({ x: player.x, y: player.y, vx: Math.cos(baseAng+offset)*speed, vy: Math.sin(baseAng+offset)*speed, damage: weapons.wand.damage * bonusDamage, pierce: weapons.wand.evolved ? 2 : 0 }));
                }
                weapons.wand.lastFire = timestamp;
            }
        }
    }

    if (weapons.garlic.level > 0 && timestamp - weapons.garlic.lastFire > weapons.garlic.cooldown * cooldownScale) {
        enemies.forEach(en => {
            const range = weapons.garlic.radius + en.size;
            if (distSq(en.x, en.y, player.x, player.y) < range * range) {
                applyDamageToEnemy(en, weapons.garlic.damage, '#fff3a3', timestamp);
            }
        });
        weapons.garlic.lastFire = timestamp;
    }

    if (weapons.orbit.level > 0) weapons.orbit.angle += weapons.orbit.speed * dt60;

    if (weapons.whip.level > 0 && timestamp - weapons.whip.lastFire > weapons.whip.cooldown * cooldownScale) {
        const front = playerFacingAngle || 0;
        const halfArc = weapons.whip.arc * 0.5;
        enemies.forEach(en => {
            const dx = en.x - player.x;
            const dy = en.y - player.y;
            const d = Math.hypot(dx, dy);
            if (d > weapons.whip.range + en.size) return;
            const ang = Math.atan2(dy, dx);
            let diff = Math.atan2(Math.sin(ang - front), Math.cos(ang - front));
            if (Math.abs(diff) <= halfArc) applyDamageToEnemy(en, weapons.whip.damage, '#ffd7a8', timestamp);
        });
        whipEffects.push({ x: player.x, y: player.y, angle: front, arc: weapons.whip.arc, range: weapons.whip.range, life: 0.18, maxLife: 0.18 });
        weapons.whip.lastFire = timestamp;
    }

    if (weapons.dagger.level > 0 && timestamp - weapons.dagger.lastFire > weapons.dagger.cooldown * cooldownScale) {
        const base = playerFacingAngle || 0;
        for (let i = 0; i < weapons.dagger.count; i++) {
            const spread = (i - (weapons.dagger.count - 1) / 2) * 0.08;
            const ang = base + spread;
            bullets.push(pullBullet({
                x: player.x + Math.cos(ang) * 16,
                y: player.y + Math.sin(ang) * 16,
                vx: Math.cos(ang) * weapons.dagger.speed,
                vy: Math.sin(ang) * weapons.dagger.speed,
                damage: weapons.dagger.damage
            }));
        }
        weapons.dagger.lastFire = timestamp;
    }

    if (weapons.axe.level > 0 && timestamp - weapons.axe.lastFire > weapons.axe.cooldown * cooldownScale) {
        const base = playerFacingAngle || 0;
        for (let i = 0; i < weapons.axe.count; i++) {
            const spread = (i - (weapons.axe.count - 1) / 2) * 0.22;
            const ang = base + spread;
            axes.push({
                x: player.x,
                y: player.y,
                vx: Math.cos(ang) * 7,
                vy: Math.sin(ang) * 7 - 10,
                damage: weapons.axe.damage,
                life: 1.5,
                rot: Math.random() * Math.PI * 2
            });
        }
        weapons.axe.lastFire = timestamp;
    }

    if (weapons.lightning.level > 0 && timestamp - weapons.lightning.lastFire > weapons.lightning.cooldown * cooldownScale) {
        const targets = enemies.slice().sort((a, b) => distSq(a.x, a.y, player.x, player.y) - distSq(b.x, b.y, player.x, player.y)).slice(0, weapons.lightning.count);
        targets.forEach(t => {
            const dmg = weapons.lightning.damage * (hasArcana('storm_oath') ? 1.3 : 1);
            applyDamageToEnemy(t, dmg, '#d6ebff', timestamp);
            if (weapons.lightning.evolved) {
                const nearest = enemies
                    .filter(x => x !== t)
                    .sort((a, b) => distSq(a.x, a.y, t.x, t.y) - distSq(b.x, b.y, t.x, t.y))[0];
                if (nearest) applyDamageToEnemy(nearest, dmg * 0.75, '#c8e8ff', timestamp);
            }
            lightningEffects.push({ x: t.x, y: t.y, life: 0.16, maxLife: 0.16 });
        });
        weapons.lightning.lastFire = timestamp;
    }

    if (weapons.holywater.level > 0 && timestamp - weapons.holywater.lastFire > weapons.holywater.cooldown * cooldownScale) {
        for (let i = 0; i < weapons.holywater.count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const r = 120 + Math.random() * 220;
            holyPools.push({
                x: player.x + Math.cos(ang) * r,
                y: player.y + Math.sin(ang) * r,
                radius: weapons.holywater.radius,
                damage: weapons.holywater.damage,
                life: weapons.holywater.duration,
                maxLife: weapons.holywater.duration,
                tick: 0
            });
        }
        weapons.holywater.lastFire = timestamp;
    }

    if (weapons.frost.level > 0 && timestamp - weapons.frost.lastFire > weapons.frost.cooldown * cooldownScale) {
        const targets = enemies.slice().sort((a, b) => distSq(a.x, a.y, player.x, player.y) - distSq(b.x, b.y, player.x, player.y)).slice(0, weapons.frost.count);
        targets.forEach(t => {
            const frostDmg = weapons.frost.damage * (1 + getFrostBonus());
            applyDamageToEnemy(t, frostDmg, '#bfe8ff', timestamp);
            t.slowUntil = Math.max(t.slowUntil || 0, gameTime + weapons.frost.slowDuration + getFrostBonus());
            t.slowFactor = Math.max(t.slowFactor || 0, weapons.frost.slow + getFrostBonus());
            if (weapons.frost.evolved) {
                enemies.forEach(e => {
                    if (distSq(e.x, e.y, t.x, t.y) < 120 * 120) {
                        e.slowUntil = Math.max(e.slowUntil || 0, gameTime + 1.5);
                        e.slowFactor = Math.max(e.slowFactor || 0, 0.35);
                    }
                });
            }
        });
        weapons.frost.lastFire = timestamp;
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
        let b = bullets[i];
        b.x += b.vx * dt60; b.y += b.vy * dt60;
        if (distSq(b.x, b.y, player.x, player.y) > 2000 * 2000) { releaseBullet(i); continue; }
        for (let j = enemies.length - 1; j >= 0; j--) {
            let en = enemies[j];
            if (en.hp <= 0 || b.hits?.has(en)) continue;
            const hitRange = en.size + 10;
            if (distSq(en.x, en.y, b.x, b.y) < hitRange * hitRange) {
                applyDamageToEnemy(en, b.damage, '#c9efff', timestamp);
                if (b.pierce > 0) {
                    b.pierce--;
                    b.hits.add(en);
                    continue;
                }
                releaseBullet(i);
                break;
            }
        }
    }

    for (let i = axes.length - 1; i >= 0; i--) {
        const ax = axes[i];
        ax.life -= dt;
        ax.vy += 28 * dt60 / 60;
        ax.x += ax.vx * dt60;
        ax.y += ax.vy * dt60;
        ax.rot += 0.18 * dt60;
        if (ax.life <= 0) { axes.splice(i, 1); continue; }
        for (let j = enemies.length - 1; j >= 0; j--) {
            const en = enemies[j];
            const r = en.size + 16;
            if (distSq(ax.x, ax.y, en.x, en.y) <= r * r) {
                applyDamageToEnemy(en, ax.damage, '#ffd8aa', timestamp);
            }
        }
    }

    for (let i = holyPools.length - 1; i >= 0; i--) {
        const p = holyPools[i];
        p.life -= dt;
        p.tick -= dt;
        if (p.life <= 0) { holyPools.splice(i, 1); continue; }
        if (p.tick <= 0) {
            p.tick = 0.22;
            enemies.forEach(en => {
                const r = p.radius + en.size;
                if (distSq(en.x, en.y, p.x, p.y) <= r * r) {
                    applyDamageToEnemy(en, p.damage, '#b8f3ff', timestamp);
                }
            });
        }
    }

    for (let i = items.length - 1; i >= 0; i--) {
        const collectRange = player.size + 20;
        if (distSq(items[i].x, items[i].y, player.x, player.y) < collectRange * collectRange) {
            if (items[i].type === 'potion') {
                player.hp = Math.min(player.maxHp, player.hp + 30); updateHpBar();
            } else if (items[i].type === 'magnet') {
                gems.forEach(g => g.isMagnetic = true);
            } else if (items[i].type === 'levelup') {
                items.splice(i, 1);
                if (!triggerEvolutionUI()) {
                    levelUpQueue.push(null);
                    triggerLevelUpUI();
                }
                return;
            }
            items.splice(i, 1);
        }
    }

    const magnetRange = 150 + getMagnetRadiusBonus();
    const collectBonus = getMagnetRadiusBonus() * 0.5;
    const pull = 1 - Math.pow(hasArcana('magnet_star') ? 0.8 : 0.85, dt60);
    for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];
        const dSq = distSq(g.x, g.y, player.x, player.y);
        if (dSq < magnetRange * magnetRange || g.isMagnetic) {
            g.x += (player.x - g.x) * pull; g.y += (player.y - g.y) * pull;
        }
        const gemCollectRange = player.size + 10 + collectBonus;
        if (dSq < gemCollectRange * gemCollectRange) {
            gems.splice(i, 1);
            gainXp(g.value);
        }
    }
    if (levelUpQueue.length) {
        triggerLevelUpUI();
        return;
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
        let en = enemies[i];

        if (weapons.orbit.level > 0 && (!en.lastHitByOrbit || timestamp - en.lastHitByOrbit > 500)) {
            for (let k = 0; k < weapons.orbit.count; k++) {
                let oAngle = weapons.orbit.angle + (Math.PI * 2 / weapons.orbit.count) * k;
                let oX = player.x + Math.cos(oAngle) * weapons.orbit.radius;
                let oY = player.y + Math.sin(oAngle) * weapons.orbit.radius;
                const orbitHitRange = en.size + 15;
                if (distSq(en.x, en.y, oX, oY) < orbitHitRange * orbitHitRange) {
                    applyDamageToEnemy(en, weapons.orbit.damage, '#c6b8ff', timestamp);
                    en.lastHitByOrbit = timestamp;
                    en.x += Math.cos(oAngle) * 20; en.y += Math.sin(oAngle) * 20;
                }
            }
        }

        if (en.hp <= 0) {
            const finalKill = en.enemyType === 'boss_final' && ['normal','hyper'].includes(gameMode.key);

            let gData = getGemData(); // 현재 시간대에 맞는 보석 등급 가져오기

            if (en.isBoss) {
                for(let k=0; k<15; k++) gems.push({ x: en.x + (Math.random()*60-30), y: en.y + (Math.random()*60-30), color: gData.color, value: gData.value, size: gData.size });
                spawnItem(en.x, en.y, 'magnet');  // 보스는 자석 드랍
                spawnItem(en.x + 20, en.y, 'levelup'); // 보스는 레벨업 상자 확정 드랍!
            } else {
                gems.push({ x: en.x, y: en.y, color: gData.color, value: gData.value, size: gData.size });
                spawnItem(en.x, en.y); // 확률적으로 아이템 드랍
            }

            applyLifestealOnKill();
            metaState.bestiary[en.enemyType] = (metaState.bestiary[en.enemyType] || 0) + 1;
            markCollection('enemies', en.enemyType);
            releaseEnemy(i);
            scoreEl.textContent = ++score;
            if (finalKill) {
                showResult(true);
                return;
            }
            continue;
        }

        let enAngle = Math.atan2(player.y - en.y, player.x - en.x);
        let slowMul = 1;
        if (en.slowUntil && gameTime < en.slowUntil) slowMul = Math.max(0.2, 1 - (en.slowFactor || 0));
        en.x += Math.cos(enAngle) * en.speed * dt60 * slowMul;
        en.y += Math.sin(enAngle) * en.speed * dt60 * slowMul;

        const enemyHitRange = player.size + en.size;
        if (gameTime >= invulnerableUntil && distSq(en.x, en.y, player.x, player.y) < enemyHitRange * enemyHitRange) {
            const incoming = dt60 * (1 - getDamageReduction());
            player.hp -= incoming;
            playerDamageAccumulator += incoming;
            if (timestamp - playerLastDamageTextAt > 180) {
                spawnDamageText(player.x + (Math.random() * 10 - 5), player.y - player.size - 10, Math.max(1, Math.round(playerDamageAccumulator)), '#ff9aa7');
                playerDamageAccumulator = 0;
                playerLastDamageTextAt = timestamp;
            }
            if (timestamp - playerLastHitFxAt > 45) {
                spawnHitEffect(player.x, player.y, '#ff8080', player.size * 0.85);
                playerLastHitFxAt = timestamp;
            }
            updateHpBar();
            if (player.hp <= 0) {
                showResult(false);
                return;
            }
        }
    }
}

function tileNoise(ix, iy, salt = 0) {
    const n = Math.sin((ix + salt) * 127.1 + (iy - salt) * 311.7) * 43758.5453;
    return n - Math.floor(n);
}

function drawCastleFloor() {
    const tile = 96;
    const stageId = selectedStageId;
    const baseShift = stageId === 'library' ? 8 : stageId === 'catacomb' ? -10 : 0;
    const mossAlpha = stageId === 'catacomb' ? 0.28 : 0.15;
    const minX = Math.floor((camera.x - tile) / tile);
    const minY = Math.floor((camera.y - tile) / tile);
    const maxX = Math.ceil((camera.x + viewWidth + tile) / tile);
    const maxY = Math.ceil((camera.y + viewHeight + tile) / tile);

    for (let gy = minY; gy <= maxY; gy++) {
        for (let gx = minX; gx <= maxX; gx++) {
            const x = gx * tile;
            const y = gy * tile;
            const n = tileNoise(gx, gy);
            const even = (gx + gy) % 2 === 0;
            const shade = (even ? 26 : 30) + baseShift;
            const tint = Math.floor(n * 8);
            ctx.fillStyle = `rgb(${shade + tint}, ${shade + tint + 6}, ${shade + tint + 17})`;
            ctx.fillRect(x, y, tile, tile);

            ctx.fillStyle = 'rgba(154, 179, 217, 0.08)';
            ctx.fillRect(x + 2, y + 2, tile - 4, 2);
            ctx.fillRect(x + 2, y + 2, 2, tile - 4);
            ctx.strokeStyle = 'rgba(24, 24, 28, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 3, y + 3, tile - 6, tile - 6);

            if (n > 0.8) {
                ctx.strokeStyle = 'rgba(18, 18, 18, 0.55)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x + tile * 0.18, y + tile * (0.2 + tileNoise(gx, gy, 3) * 0.6));
                ctx.lineTo(x + tile * 0.46, y + tile * (0.35 + tileNoise(gx, gy, 6) * 0.5));
                ctx.lineTo(x + tile * 0.8, y + tile * (0.2 + tileNoise(gx, gy, 9) * 0.6));
                ctx.stroke();
            }

            if (n < 0.16) {
                const moss = Math.floor(70 + tileNoise(gx, gy, 12) * 45);
                ctx.fillStyle = `rgba(40, ${moss}, 50, ${mossAlpha})`;
                for (let i = 0; i < 12; i++) {
                    const offset = tileNoise(gx, gy, i + 40);
                    ctx.fillRect(x + offset * 40, y + tileNoise(gx, gy, i + 60) * 18, 7, 4);
                }
            }
        }
    }

    for (let gy = minY; gy <= maxY; gy++) {
        const y = gy * tile;
        ctx.strokeStyle = 'rgba(18, 18, 22, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(minX * tile, y);
        ctx.lineTo(maxX * tile, y);
        ctx.stroke();
    }
    for (let gx = minX; gx <= maxX; gx++) {
        const x = gx * tile;
        ctx.strokeStyle = 'rgba(18, 18, 22, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, minY * tile);
        ctx.lineTo(x, maxY * tile);
        ctx.stroke();
    }

    const spacing = tile * 8;
    const startX = Math.floor((camera.x - spacing / 2) / spacing) * spacing;
    const startY = Math.floor((camera.y - spacing / 2) / spacing) * spacing;
    for (let x = startX; x <= camera.x + viewWidth + spacing / 2; x += spacing) {
        for (let y = startY; y <= camera.y + viewHeight + spacing / 2; y += spacing) {
            ctx.drawImage(floorSeal, x - 160, y - 160);
            for (const dx of [-192, 192]) {
                for (const dy of [-192, 192]) {
                    if (isOnScreen(x + dx, y + dy, 136)) drawTorch(x + dx, y + dy);
                }
            }
        }
    }
}

function drawTorch(x, y) {
    const pulse = Math.sin(gameTime * 9 + x + y);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.85 + pulse * 0.12;
    ctx.drawImage(torchGlow, -128, -128);
    ctx.drawImage(sprites.get('brazier'), -24, -32 - pulse * 2, 48, 48 + pulse * 2);
    ctx.restore();
}

function drawGarlicAura() {
    const grad = ctx.createRadialGradient(player.x, player.y, 20, player.x, player.y, weapons.garlic.radius);
    grad.addColorStop(0, 'rgba(255, 250, 180, 0.08)');
    grad.addColorStop(1, 'rgba(255, 240, 120, 0.22)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(player.x, player.y, weapons.garlic.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 240, 140, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, weapons.garlic.radius - 4, gameTime, gameTime + Math.PI * 1.5);
    ctx.stroke();
}

function drawItemSprite(it) {
    if (it.type === 'levelup') {
        ctx.fillStyle = '#b37a2f';
        ctx.fillRect(it.x - 10, it.y - 8, 20, 16);
        ctx.fillStyle = '#f2cf6a';
        ctx.fillRect(it.x - 10, it.y - 10, 20, 6);
        ctx.strokeStyle = '#fff3c3';
        ctx.lineWidth = 2;
        ctx.strokeRect(it.x - 10, it.y - 8, 20, 16);
        ctx.fillStyle = '#fff3c3';
        ctx.fillRect(it.x - 2, it.y - 6, 4, 12);
        return;
    }

    if (it.type === 'potion') {
        ctx.fillStyle = '#5a2e2e';
        ctx.fillRect(it.x - 3, it.y - 10, 6, 4);
        ctx.fillStyle = '#aee8ff';
        ctx.fillRect(it.x - 5, it.y - 8, 10, 14);
        ctx.fillStyle = '#ff5e6b';
        ctx.fillRect(it.x - 4, it.y - 2, 8, 7);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(it.x - 5, it.y - 8, 10, 14);
        return;
    }

    ctx.strokeStyle = '#9ee7ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(it.x - 4, it.y, 6, Math.PI * 0.4, Math.PI * 1.6);
    ctx.arc(it.x + 4, it.y, 6, Math.PI * 1.4, Math.PI * 0.6, true);
    ctx.stroke();
}

function drawGemSprite(g) {
    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y - g.size);
    ctx.lineTo(g.x + g.size * 0.7, g.y);
    ctx.lineTo(g.x, g.y + g.size);
    ctx.lineTo(g.x - g.size * 0.7, g.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
}

function drawPlayerSprite() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.fillStyle = '#0008';
    ctx.beginPath();
    ctx.ellipse(0, 25, 25, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (gameTime < invulnerableUntil) {
        ctx.strokeStyle = '#ffe6a899';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 37, 0, Math.PI * 2);
        ctx.stroke();
    }
    const moving = joystick.active || inputTarget.active || keys.up || keys.down || keys.left || keys.right;
    const lift = moving ? Math.round(Math.abs(Math.sin(gameTime * 12)) * 4) : 0;
    if (Math.cos(playerFacingAngle) < 0) ctx.scale(-1, 1);
    ctx.drawImage(sprites.get(selectedCharacterId), -32, -36 - lift, 64, 64);
    ctx.restore();
}

function drawEnemySprite(en) {
    const r = en.size;
    const drift = en.enemyType === 'bat' ? Math.sin(gameTime * 14 + en.x / 20) * 3 : 0;
    ctx.drawImage(sprites.get(en.enemyType), en.x - r, en.y - r + drift, r * 2, r * 2);
}

function drawBulletSprite(b) {
    const a = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(a);
    ctx.fillStyle = '#eaf9ff';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -4);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(170, 240, 255, 0.45)';
    ctx.fillRect(-12, -2, 8, 4);
    ctx.restore();
}

function drawAxeSprite(a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-2, -12, 4, 24);
    ctx.fillStyle = '#d7e0e8';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(12, -8);
    ctx.lineTo(12, 2);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawAreaSkillEffects() {
    holyPools.forEach(p => {
        const a = Math.max(0.12, p.life / Math.max(0.01, p.maxLife || 1));
        const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius);
        g.addColorStop(0, `rgba(120, 235, 255, ${0.16 * a})`);
        g.addColorStop(1, `rgba(120, 235, 255, ${0.02 * a})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(180, 246, 255, ${0.45 * a})`;
        ctx.lineWidth = 2;
        ctx.stroke();
    });

    lightningEffects.forEach(l => {
        const a = Math.max(0, l.life / l.maxLife);
        ctx.strokeStyle = `rgba(218, 241, 255, ${a})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(l.x + (Math.random() * 12 - 6), l.y - 220);
        ctx.lineTo(l.x + (Math.random() * 12 - 6), l.y - 120);
        ctx.lineTo(l.x + (Math.random() * 12 - 6), l.y - 40);
        ctx.lineTo(l.x, l.y + 12);
        ctx.stroke();
    });

    whipEffects.forEach(w => {
        const a = Math.max(0, w.life / w.maxLife);
        ctx.strokeStyle = `rgba(255, 214, 165, ${a})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.range * 0.72, w.angle - w.arc * 0.5, w.angle + w.arc * 0.5);
        ctx.stroke();
    });
}

function drawCombatFeedback() {
    hitEffects.forEach(fx => {
        const a = Math.max(0, fx.life / fx.maxLife);
        ctx.strokeStyle = `rgba(255, 235, 170, ${a})`;
        if (fx.color && fx.color.startsWith('#')) {
            const r = parseInt(fx.color.slice(1, 3), 16);
            const g = parseInt(fx.color.slice(3, 5), 16);
            const b = parseInt(fx.color.slice(5, 7), 16);
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
        }
        ctx.lineWidth = 2 + (1 - a) * 3;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size, 0, Math.PI * 2);
        ctx.stroke();
    });

    damageTexts.forEach(txt => {
        const a = Math.max(0, txt.life / txt.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = txt.color;
        ctx.strokeStyle = 'rgba(20,20,20,0.7)';
        ctx.lineWidth = 3;
        ctx.font = 'bold 26px "Apple SD Gothic Neo", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(txt.value, txt.x, txt.y);
        ctx.fillText(txt.value, txt.x, txt.y);
        ctx.globalAlpha = 1;
    });
}

function draw() {
    const bg = ctx.createLinearGradient(0, 0, 0, viewHeight);
    bg.addColorStop(0, '#18161b');
    bg.addColorStop(1, '#0d0c10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    drawCastleFloor();
    drawAreaSkillEffects();

    if (weapons.garlic.level > 0) drawGarlicAura();

    items.forEach(it => {
        if (!isOnScreen(it.x, it.y, 20)) return;
        drawItemSprite(it);
    });

    gems.forEach(g => {
        if (!isOnScreen(g.x, g.y, g.size + 6)) return;
        drawGemSprite(g);
    });

    enemies.forEach(en => {
        if (!isOnScreen(en.x, en.y, en.size + 20)) return;
        drawEnemySprite(en);
        if (en.slowUntil && gameTime < en.slowUntil) {
            ctx.strokeStyle = 'rgba(176, 226, 255, 0.75)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(en.x, en.y, en.size + 6, 0, Math.PI * 2);
            ctx.stroke();
        }
        if (en.hp < en.maxHp) {
            ctx.fillStyle = '#271d24';
            ctx.fillRect(en.x - en.size, en.y - en.size - 12, en.size * 2, 6);
            ctx.fillStyle = '#7dff8d';
            ctx.fillRect(en.x - en.size, en.y - en.size - 12, (en.hp / en.maxHp) * (en.size * 2), 6);
        }
    });

    axes.forEach(a => {
        if (!isOnScreen(a.x, a.y, 20)) return;
        drawAxeSprite(a);
    });

    bullets.forEach(b => {
        if (!isOnScreen(b.x, b.y, 12)) return;
        drawBulletSprite(b);
    });

    drawPlayerSprite();

    if (weapons.orbit.level > 0) {
        for (let i = 0; i < weapons.orbit.count; i++) {
            let oAngle = weapons.orbit.angle + (Math.PI * 2 / weapons.orbit.count) * i;
            let oX = player.x + Math.cos(oAngle) * weapons.orbit.radius;
            let oY = player.y + Math.sin(oAngle) * weapons.orbit.radius;
            ctx.fillStyle = '#7f4cff';
            ctx.beginPath();
            ctx.arc(oX, oY, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#efe4ff';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#efe4ff';
            ctx.fillRect(oX - 1, oY - 6, 2, 12);
            ctx.fillRect(oX - 6, oY - 1, 12, 2);
        }
    }

    drawCombatFeedback();

    ctx.restore();

    const vignette = ctx.createRadialGradient(
        viewWidth * 0.5,
        viewHeight * 0.45,
        viewHeight * 0.1,
        viewWidth * 0.5,
        viewHeight * 0.5,
        viewWidth * 0.7
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
}

initMenu();
openTitle();
