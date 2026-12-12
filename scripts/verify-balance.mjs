import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRIENDS, FRIENDS_BY_ID } from '../src/data/friends.js';
import { BLOON_TYPES } from '../src/data/bloons.js';
import { LEVELS, STARTING_CASH, STARTING_FRIENDS } from '../src/data/levels.js';
import { TRACK_GEOMETRY, canPlaceTowerAt, CAKE_POSITION } from '../src/data/map.js';
import { DIFFICULTIES } from '../src/data/difficulties.js';
import { GameEngine } from '../src/engine/gameLoop.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let errors = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    errors++;
  }
}

// 1. Validate all 13 friends & sprite files on disk
assert(FRIENDS.length === 13, `Expected 13 friends, found ${FRIENDS.length}`);
for (const f of FRIENDS) {
  const fullPath = path.join(rootDir, f.spritePath);
  assert(fs.existsSync(fullPath), `Missing sprite file: ${f.spritePath}`);
  assert(f.cost >= 150 && f.cost <= 270, `Cost out of similar pricier target ($150-$270) for ${f.id}: ${f.cost}`);
}

// 2. Validate unlock schedule matches user spec (3 starters + 2 per level for Levels 2-6)
assert(LEVELS.length === 7, `Expected 7 levels, found ${LEVELS.length}`);
const unlockMap = {
  0: ['mary', 'joey', 'tim'],
  1: [],
  2: ['danny', 'josh'],
  3: ['logan', 'jake'],
  4: ['chloe', 'jana'],
  5: ['noble', 'skylar'],
  6: ['kiana', 'drew'],
  7: []
};
assert(JSON.stringify(STARTING_FRIENDS) === JSON.stringify(unlockMap[0]), 'Starting friends mismatch');

const actualUnlocks = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
for (const lvl of LEVELS) {
  if (lvl.unlocksAtStart?.length) actualUnlocks[lvl.level].push(...lvl.unlocksAtStart);
  for (const w of lvl.waves) {
    if (w.unlocks?.length) actualUnlocks[lvl.level].push(...w.unlocks);
  }
}
for (const k of [1, 2, 3, 4, 5, 6, 7]) {
  assert(
    JSON.stringify(actualUnlocks[k]) === JSON.stringify(unlockMap[k]),
    `Level ${k} unlocks mismatch: expected ${unlockMap[k]}, got ${actualUnlocks[k]}`
  );
}

// 3. Validate bloon child graph & compute total pop cash recursively
function calcBloonCash(typeId, depth = 0) {
  assert(depth < 14, `Cycle detected in bloon children at ${typeId}`);
  const b = BLOON_TYPES[typeId];
  assert(Boolean(b), `Unknown bloon type: ${typeId}`);
  if (!b) return 0;
  let sum = b.reward;
  for (const c of b.children) {
    sum += calcBloonCash(c, depth + 1);
  }
  return sum;
}

// 4. Validate map placement rules
assert(!canPlaceTowerAt(205, 250, []), 'Track point (205,250) should reject tower placement');
assert(!canPlaceTowerAt(CAKE_POSITION.x, CAKE_POSITION.y, []), 'Birthday cake should reject tower placement');
assert(canPlaceTowerAt(315, 300, []), 'Open grass point (315,300) should allow tower placement');

// 5. Economy & RBE summary across Levels 1-7 (applying each level's cashScale)
console.log(`Track total length: ${Math.round(TRACK_GEOMETRY.totalLength)}px`);
let cumulativeCash = STARTING_CASH;
for (const lvl of LEVELS) {
  let lvlRbe = 0;
  let rawPopCash = 0;
  let bonusCash = lvl.clearBonus || 0;
  for (const w of lvl.waves) {
    bonusCash += w.bonus || 0;
    for (const g of w.groups) {
      assert(Boolean(BLOON_TYPES[g.type]), `Invalid bloon type in wave: ${g.type}`);
      lvlRbe += BLOON_TYPES[g.type].rbe * g.count;
      rawPopCash += calcBloonCash(g.type) * g.count;
    }
  }
  const scaledPopCash = Math.floor(rawPopCash * (lvl.cashScale ?? 1));
  const lvlCash = scaledPopCash + bonusCash;
  cumulativeCash += lvlCash;
  console.log(
    `${lvl.name}: RBE=${lvlRbe}, CashScale=${lvl.cashScale}, LevelCash=+$${lvlCash} ($${scaledPopCash} pops + $${bonusCash} bonus), CumulativeCash=$${cumulativeCash}`
  );
}

// 6. Headless Combat Simulations
// Strong, realistic spots along bends & straightaways verified with canPlaceTowerAt
const GOOD_SPOTS = [
  { x: 265, y: 390 },
  { x: 265, y: 205 },
  { x: 365, y: 390 },
  { x: 365, y: 205 },
  { x: 140, y: 185 },
  { x: 495, y: 225 },
  { x: 605, y: 225 },
  { x: 495, y: 310 },
  { x: 610, y: 435 },
  { x: 745, y: 450 },
  { x: 745, y: 310 },
  { x: 140, y: 300 },
  { x: 140, y: 410 },
  { x: 265, y: 300 },
  { x: 365, y: 300 },
  { x: 495, y: 435 },
  { x: 745, y: 215 },
  { x: 560, y: 92 },
  { x: 670, y: 92 },
  { x: 265, y: 520 },
  { x: 455, y: 520 },
  { x: 85, y: 245 },
  { x: 85, y: 360 },
  { x: 615, y: 305 },
  { x: 785, y: 380 },
  { x: 785, y: 140 },
  { x: 315, y: 120 },
  { x: 520, y: 100 },
  { x: 100, y: 470 },
  { x: 400, y: 530 },
  { x: 675, y: 445 },
  { x: 780, y: 260 }
];

function placeAtFirstValidSpot(engine, friendId, spots = GOOD_SPOTS) {
  for (const spot of spots) {
    if (canPlaceTowerAt(spot.x, spot.y, engine.towers)) {
      return engine.placeFriend(friendId, spot.x, spot.y);
    }
  }
  // Fallback grid scan if all preferred bend spots are taken
  for (let y = 80; y <= 540; y += 38) {
    for (let x = 80; x <= 880; x += 38) {
      if (canPlaceTowerAt(x, y, engine.towers)) {
        return engine.placeFriend(friendId, x, y);
      }
    }
  }
  return null;
}

const OPTIMAL_SPOTS = [
  { x: 265, y: 390 },
  { x: 265, y: 205 },
  { x: 365, y: 390 },
  { x: 495, y: 310 },
  { x: 610, y: 440 },
  { x: 610, y: 260 },
  { x: 495, y: 225 },
  { x: 365, y: 205 },
  { x: 140, y: 185 },
  { x: 605, y: 215 },
  { x: 745, y: 450 },
  { x: 745, y: 310 },
  { x: 265, y: 300 },
  { x: 365, y: 300 },
  { x: 495, y: 435 },
  { x: 140, y: 300 },
  { x: 140, y: 410 },
  { x: 745, y: 215 },
  { x: 560, y: 92 },
  { x: 670, y: 92 },
  { x: 265, y: 520 },
  { x: 455, y: 520 },
  { x: 85, y: 245 },
  { x: 85, y: 360 },
  { x: 785, y: 380 },
  { x: 785, y: 140 }
];

// Casual queue: generic spread, no Jana early-farming discipline, no Strong targeting
const CASUAL_QUEUE = [
  'mary',
  'joey',
  'tim',
  'danny',
  'logan',
  'jake',
  'josh',
  'chloe',
  'noble',
  'skylar',
  'kiana',
  'drew',
  'mary',
  'logan',
  'josh',
  'kiana',
  'drew'
];

// Optimal near-perfect queue: strong early Foil & cluster defense, early Jana farms, Noble+Skylar stall, Kiana/Josh/Drew boss shred
const OPTIMAL_QUEUE = [
  'mary',
  'mary',
  'tim',
  'danny',
  'josh',
  'jana',
  'chloe',
  'josh',
  'noble',
  'skylar',
  'josh',
  'chloe',
  'kiana',
  'drew',
  'kiana',
  'josh',
  'kiana',
  'drew',
  'kiana',
  'noble',
  'skylar',
  'kiana',
  'drew',
  'josh',
  'kiana'
];

function runCombatSim(mode, difficultyId = 'medium') {
  const engine = new GameEngine();
  engine.resetGame('prep', difficultyId);
  const dt = 1 / 30;
  let steps = 0;
  const maxSteps = 30 * 900; // 15 min cap

  const buyQueue = mode === 'optimal' ? OPTIMAL_QUEUE : CASUAL_QUEUE;
  const spots = mode === 'optimal' ? OPTIMAL_SPOTS : GOOD_SPOTS;
  let buyIdx = 0;
  let kianaCount = 0;

  while (engine.phase !== 'victory' && engine.phase !== 'gameover' && steps < maxSteps) {
    // Place any available FREE tokens immediately
    for (const f of FRIENDS) {
      while ((engine.freeTokens[f.id] || 0) > 0 && engine.unlockedFriends.has(f.id)) {
        const chosenFreeSpots =
          mode === 'optimal' && f.id === 'jana'
            ? [{ x: 100, y: 470 }, { x: 85, y: 245 }, ...spots]
            : mode === 'optimal' && (f.id === 'skylar' || f.id === 'noble')
              ? [{ x: 495, y: 310 }, { x: 610, y: 440 }, { x: 610, y: 260 }, ...spots]
              : spots;
        const placed = placeAtFirstValidSpot(engine, f.id, chosenFreeSpots);
        if (!placed) break;
        if (mode === 'optimal' && (placed.def.id === 'josh' || placed.def.id === 'drew')) {
          placed.targetMode = 'strong';
        }
      }
    }

    // Collect Jana's pink garden blooms promptly
    for (const bloom of [...engine.blooms]) {
      if (bloom.alive) engine.collectBloomAt(bloom.x, bloom.y, 40);
    }

    // Buy extra friends when affordable and unlocked
    if (mode === 'active' || mode === 'optimal') {
      let bought = true;
      while (bought) {
        bought = false;
        const targetId = buyQueue[buyIdx % buyQueue.length];
        if (engine.unlockedFriends.has(targetId) && engine.canAffordFriend(targetId)) {
          // Put Jana in off-bend spots during optimal play so prime bends stay open for combat towers
          const chosenSpots =
            targetId === 'jana' && mode === 'optimal'
              ? [
                  { x: 100, y: 470 },
                  { x: 85, y: 245 },
                  { x: 85, y: 360 },
                  ...spots
                ]
              : spots;
          const placed = placeAtFirstValidSpot(engine, targetId, chosenSpots);
          if (placed) {
            if (mode === 'optimal') {
              if (placed.def.id === 'josh' || placed.def.id === 'drew') {
                placed.targetMode = 'strong';
              } else if (placed.def.id === 'kiana') {
                kianaCount++;
                if (kianaCount % 2 === 1) placed.targetMode = 'strong';
              }
            }
            buyIdx++;
            bought = true;
          }
        } else if (!engine.unlockedFriends.has(targetId)) {
          const fallbackId = engine.unlockedFriends.has('josh')
            ? 'josh'
            : engine.unlockedFriends.has('danny')
              ? 'danny'
              : 'tim';
          if (engine.cash >= engine.getTowerCost(fallbackId) + 30 && engine.canAffordFriend(fallbackId)) {
            const placed = placeAtFirstValidSpot(engine, fallbackId, spots);
            if (placed) {
              if (mode === 'optimal' && placed.def.id === 'josh') placed.targetMode = 'strong';
              bought = true;
            }
          }
        }
      }
    }

    if (engine.phase === 'prep') {
      engine.startNextWave();
    }

    engine.update(dt);
    steps++;
  }

  return {
    difficulty: difficultyId,
    mode,
    outcome: engine.phase,
    level: engine.currentLevel.level,
    wave: engine.waveIndex + 1,
    lives: engine.lives,
    cash: engine.cash,
    towersPlaced: engine.totalTowersPlaced,
    purchasedTowers: engine.towers.filter((t) => !t.wasFree).length,
    totalPops: engine.totalPops
  };
}

assert(DIFFICULTIES.length === 4, `Expected 4 difficulties, found ${DIFFICULTIES.length}`);

const simMedFree = runCombatSim('free_only', 'medium');
console.log('\n1. Medium Free-Only:', simMedFree);
assert(simMedFree.outcome === 'gameover', `Expected Medium Free-Only to LOSE, got ${simMedFree.outcome}`);

const simEasy = runCombatSim('active', 'easy');
console.log('2. Easy Casual Active:', simEasy);
assert(simEasy.outcome === 'victory', `Expected Easy Active to WIN, got ${simEasy.outcome} on L${simEasy.level}W${simEasy.wave}`);

const simMedActive = runCombatSim('optimal', 'medium');
console.log('3. Medium Active:', simMedActive);
assert(simMedActive.outcome === 'victory', `Expected Medium Active to WIN, got ${simMedActive.outcome} on L${simMedActive.level}W${simMedActive.wave}`);

const simHard = runCombatSim('optimal', 'hard');
console.log('4. Hard Strong Strategy:', simHard);
assert(simHard.outcome === 'victory', `Expected Hard Strong Strategy to WIN, got ${simHard.outcome} on L${simHard.level}W${simHard.wave}`);

const simImpoppableCasual = runCombatSim('active', 'impoppable');
console.log('5. Impoppable Casual Active (must fail):', simImpoppableCasual);
assert(
  simImpoppableCasual.outcome === 'gameover',
  `Expected Impoppable Casual to LOSE, got ${simImpoppableCasual.outcome} on L${simImpoppableCasual.level}`
);

const simImpoppableOptimal = runCombatSim('optimal', 'impoppable');
console.log('6. Impoppable Optimal Strategy (must win with 1/1 life):', simImpoppableOptimal);
assert(
  simImpoppableOptimal.outcome === 'victory' && simImpoppableOptimal.lives === 1,
  `Expected Impoppable Optimal to WIN with 1 life, got ${simImpoppableOptimal.outcome} on L${simImpoppableOptimal.level}W${simImpoppableOptimal.wave} (lives=${simImpoppableOptimal.lives}, cash=${simImpoppableOptimal.cash}, purchased=${simImpoppableOptimal.purchasedTowers})`
);

if (errors > 0) {
  console.error(`\nVerification FAILED with ${errors} error(s).`);
  process.exit(1);
} else {
  console.log('\nAll balance, sprite, unlock, map, and headless combat checks PASSED!');
}
