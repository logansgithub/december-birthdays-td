import { MAP_WIDTH, MAP_HEIGHT } from './data/map.js';
import { FRIENDS } from './data/friends.js';
import { LEVELS } from './data/levels.js';
import { GameEngine } from './engine/gameLoop.js';
import { soundEngine } from './engine/audio.js';
import { spriteRegistry } from './render/spriteRenderer.js';
import { CanvasRenderer } from './render/canvasRenderer.js';
import { SidebarUI } from './ui/sidebar.js';
import { InspectorUI } from './ui/inspector.js';
import { SettingsUI } from './ui/settings.js';
import { ModalsUI } from './ui/modals.js';

const canvas = document.getElementById('gameCanvas');
const hudLives = document.getElementById('hudLives');
const hudCash = document.getElementById('hudCash');
const hudLevel = document.getElementById('hudLevel');
const hudWave = document.getElementById('hudWave');
const hudDifficulty = document.getElementById('hudDifficulty');
const hudGodBadge = document.getElementById('hudGodBadge');
const btnStartWave = document.getElementById('btnStartWave');
const btnSpeed = document.getElementById('btnSpeed');
const btnMute = document.getElementById('btnMute');
const btnSettings = document.getElementById('btnSettings');
const stageHint = document.getElementById('stageHint');
const sidebarUnlockedCount = document.getElementById('sidebarUnlockedCount');

const pointer = { x: 0, y: 0, inside: false };

let uiReady = false;
let sidebarUI;
let inspectorUI;
let settingsUI;
let modalsUI;

const engine = new GameEngine({
  onStateChange: () => {
    if (uiReady) syncUI();
  },
  onUnlockFriends: (friendsList, title) => {
    modalsUI.showUnlock(friendsList, title);
    syncUI();
  },
  onVictory: () => {
    modalsUI.showVictory();
    syncUI();
  },
  onGameOver: () => {
    modalsUI.showGameOver();
    syncUI();
  }
});

const renderer = new CanvasRenderer(canvas);

sidebarUI = new SidebarUI(document.getElementById('shopGrid'), engine, (friendId) => {
  if (!engine.canAffordFriend(friendId)) return;
  engine.selectedShopId = engine.selectedShopId === friendId ? null : friendId;
  engine.selectedTowerId = null;
  syncUI();
});

inspectorUI = new InspectorUI(document.getElementById('inspectorPanel'), engine, () => syncUI());

settingsUI = new SettingsUI(
  document.getElementById('settingsModal'),
  document.getElementById('godDrawer'),
  engine,
  () => syncUI(),
  () => {
    engine.resetGame('title');
    modalsUI.showTitle();
    syncUI();
  }
);

modalsUI = new ModalsUI(
  {
    titleModal: document.getElementById('titleModal'),
    unlockModal: document.getElementById('unlockModal'),
    victoryModal: document.getElementById('victoryModal'),
    gameoverModal: document.getElementById('gameoverModal')
  },
  engine,
  {
    onStartGame: () => {
      soundEngine.ensureContext();
      soundEngine.startMusic();
      engine.resetGame('prep');
      syncUI();
    },
    onOpenSettings: () => settingsUI.openSettings(),
    onRestartGame: () => {
      engine.resetGame('prep');
      syncUI();
    },
    onChangeDifficulty: () => {
      engine.resetGame('title');
      modalsUI.showTitle();
      syncUI();
    },
    onRetryLevel: () => {
      // Retry current level cleanly with restored difficulty lives & cushion cash
      engine.lives = engine.maxLives;
      engine.bloons = [];
      engine.projectiles = [];
      engine.spawnQueue = [];
      engine.waveIndex = 0;
      engine.cash = Math.max(engine.cash, engine.difficulty.startingCash);
      engine.phase = 'prep';
      syncUI();
    }
  }
);

function syncUI() {
  hudLives.textContent = engine.godMode.enabled && engine.godMode.invincible ? '∞' : String(engine.lives);
  hudCash.textContent =
    engine.godMode.enabled && engine.godMode.infiniteCash ? '∞' : `$${engine.cash}`;

  const lvl = engine.currentLevel;
  const wav = engine.currentWave;
  const diff = engine.difficulty;
  hudLevel.textContent = lvl.isFinalLevel ? 'FINAL LEVEL' : `Level ${lvl.level} / ${LEVELS.length}`;
  hudWave.textContent = wav.label;

  if (hudDifficulty) {
    hudDifficulty.textContent = `${diff.icon} ${diff.name.toUpperCase()}`;
    hudDifficulty.style.setProperty('--diff-color', diff.color);
  }

  hudGodBadge.classList.toggle('hidden', !engine.godMode.enabled);
  sidebarUnlockedCount.textContent = `${engine.unlockedFriends.size} / ${FRIENDS.length}`;

  // Start Wave button state
  if (engine.phase === 'playing') {
    btnStartWave.disabled = true;
    btnStartWave.textContent = '🎈 Wave Active...';
    btnStartWave.classList.remove('pulse-ready');
  } else if (engine.phase === 'prep') {
    btnStartWave.disabled = false;
    btnStartWave.textContent = lvl.isFinalLevel && engine.waveIndex === 1 ? '🔥 START FINAL RUSH!' : '▶ Start Wave';
    btnStartWave.classList.add('pulse-ready');
  } else {
    btnStartWave.disabled = true;
    btnStartWave.classList.remove('pulse-ready');
  }

  // Speed button
  btnSpeed.textContent = `${engine.speedMultiplier}x`;
  btnSpeed.classList.toggle('active-speed', engine.speedMultiplier > 1);

  // Stage hint
  const freeTotal = Object.values(engine.freeTokens).reduce((a, b) => a + b, 0);
  if (freeTotal > 0) {
    stageHint.textContent = `✨ You have ${freeTotal} FREE friend placement${freeTotal > 1 ? 's' : ''} ready in the squad shop!`;
  } else if (engine.phase === 'prep') {
    stageHint.textContent = `${lvl.subtitle}`;
  } else {
    stageHint.textContent = 'Tip: Buy more friends mid-wave and hover pink flowers from Jana to collect cash!';
  }

  sidebarUI.render();
  inspectorUI.render();
  settingsUI.renderGodDrawer();
}

// Convert pointer client coords to logical 960x600 map coords
function getMapCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * MAP_WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * MAP_HEIGHT
  };
}

canvas.addEventListener('pointermove', (e) => {
  const pt = getMapCoords(e);
  pointer.x = pt.x;
  pointer.y = pt.y;
  pointer.inside = true;
  // Effortless BTD-style hover collection for Jana's pink garden blooms!
  engine.collectBloomAt(pt.x, pt.y, 32);
});

canvas.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    engine.selectedShopId = null;
    syncUI();
    return;
  }
  const pt = getMapCoords(e);
  pointer.x = pt.x;
  pointer.y = pt.y;

  // First check if clicking a garden bloom
  if (engine.collectBloomAt(pt.x, pt.y, 38)) {
    return;
  }

  // Placing a friend tower from the shop
  if (engine.selectedShopId) {
    const placed = engine.placeFriend(engine.selectedShopId, pt.x, pt.y);
    if (!placed) {
      soundEngine.playLeak();
    }
    return;
  }

  // Otherwise check if selecting an existing placed friend
  let clickedTower = null;
  for (const t of engine.towers) {
    if (Math.hypot(pt.x - t.x, pt.y - t.y) <= 28) {
      clickedTower = t;
      break;
    }
  }
  engine.selectedTowerId = clickedTower ? clickedTower.id : null;
  syncUI();
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  engine.selectedShopId = null;
  syncUI();
});

// Top HUD controls
btnStartWave.addEventListener('click', () => {
  engine.startNextWave();
});

btnSpeed.addEventListener('click', () => {
  const maxSpeed = engine.godMode.enabled ? 4 : 2;
  if (engine.speedMultiplier === 1) engine.speedMultiplier = 2;
  else if (engine.speedMultiplier === 2 && maxSpeed === 4) engine.speedMultiplier = 4;
  else engine.speedMultiplier = 1;
  syncUI();
});

btnMute.addEventListener('click', () => {
  soundEngine.setMuted(!soundEngine.muted);
  btnMute.textContent = soundEngine.muted ? '🔇' : '🔊';
});

btnSettings.addEventListener('click', () => {
  settingsUI.openSettings();
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    engine.selectedShopId = null;
    engine.selectedTowerId = null;
    settingsUI.closeSettings();
    syncUI();
  } else if (e.code === 'Space' && engine.phase === 'prep') {
    e.preventDefault();
    engine.startNextWave();
  } else if (e.key.toLowerCase() === 'f') {
    btnSpeed.click();
  }
});

// Main 60 FPS animation loop
let lastFrame = performance.now();
let inspectRefreshAcc = 0;

function tick(now) {
  const rawDt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (rawDt > 0) {
    engine.fps = engine.fps * 0.9 + (1 / rawDt) * 0.1;
  }

  engine.update(rawDt);
  renderer.render(engine, pointer, rawDt);

  // Periodically refresh live pop counter in inspector & cash HUD during active waves
  inspectRefreshAcc += rawDt;
  if (inspectRefreshAcc >= 0.25) {
    inspectRefreshAcc = 0;
    if (engine.phase === 'playing') {
      hudCash.textContent =
        engine.godMode.enabled && engine.godMode.infiniteCash ? '∞' : `$${engine.cash}`;
      if (engine.selectedTowerId) {
        inspectorUI.render();
      }
      // Keep sidebar affordability state fresh as cash rolls in mid-wave!
      sidebarUI.render();
    }
  }

  requestAnimationFrame(tick);
}

// Bootstrap: preload & transparent-process all 12 friend sprites, then launch Title Screen!
async function init() {
  uiReady = true;
  await spriteRegistry.loadAll();
  modalsUI.showTitle();
  syncUI();
  requestAnimationFrame(tick);
}

init();
