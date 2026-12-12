import { FRIENDS, FRIENDS_BY_ID } from '../data/friends.js';
import { BLOON_TYPES } from '../data/bloons.js';
import { LEVELS, STARTING_FRIENDS } from '../data/levels.js';
import { DIFFICULTIES_BY_ID, DEFAULT_DIFFICULTY } from '../data/difficulties.js';
import {
  MAP_WIDTH,
  MAP_HEIGHT,
  canPlaceTowerAt,
  getNearestTrackPoint,
  getPointAtDistance,
  TRACK_GEOMETRY
} from '../data/map.js';
import { Bloon, Tower, Projectile, TrackHazard, GardenBloom, Particle } from './entities.js';
import { pickTarget } from './targeting.js';
import { soundEngine } from './audio.js';

export class GameEngine {
  constructor(callbacks = {}) {
    this.callbacks = callbacks; // onStateChange, onUnlockFriends, onVictory, onGameOver
    this.settings = {
      autoStart: false,
      alwaysShowRanges: false
    };
    this.godMode = {
      enabled: false,
      infiniteCash: true,
      invincible: true,
      showDebugOverlay: false
    };
    this.difficultyId = DEFAULT_DIFFICULTY;
    this.resetGame('title');
  }

  get difficulty() {
    return DIFFICULTIES_BY_ID[this.difficultyId] || DIFFICULTIES_BY_ID[DEFAULT_DIFFICULTY];
  }

  setDifficulty(diffId) {
    if (!DIFFICULTIES_BY_ID[diffId]) return;
    this.difficultyId = diffId;
    if (this.phase === 'title') {
      this.lives = this.difficulty.lives;
      this.maxLives = this.difficulty.lives;
      this.cash = this.difficulty.startingCash;
    }
    this._notifyState();
  }

  getTowerCost(friendId) {
    const def = FRIENDS_BY_ID[friendId];
    if (!def) return 0;
    return Math.round((def.cost * this.difficulty.costMult) / 5) * 5;
  }

  getTowerSellRefund(tower) {
    const baseCost = this.getTowerCost(tower.def.id);
    const rate = tower.wasFree ? this.difficulty.freeSellRate : this.difficulty.sellRate;
    return Math.round(baseCost * rate);
  }

  getBloonMods() {
    return {
      hpMult: this.difficulty.hpMult,
      speedMult: this.difficulty.speedMult
    };
  }

  resetGame(initialPhase = 'prep', diffId = null) {
    if (diffId && DIFFICULTIES_BY_ID[diffId]) {
      this.difficultyId = diffId;
    }
    const diff = this.difficulty;
    this.phase = initialPhase; // 'title' | 'prep' | 'playing' | 'victory' | 'gameover'
    this.levelIndex = 0;
    this.waveIndex = 0;
    this.lives = diff.lives;
    this.maxLives = diff.lives;
    this.cash = diff.startingCash;
    this.cashFraction = 0;
    this.totalPops = 0;
    this.totalTowersPlaced = 0;
    this.speedMultiplier = 1;
    this.paused = false;

    this.unlockedFriends = new Set(STARTING_FRIENDS);
    // Birthday protagonists each start with 1 FREE placement token!
    this.freeTokens = {};
    for (const id of STARTING_FRIENDS) {
      this.freeTokens[id] = 1;
    }

    this.towers = [];
    this.bloons = [];
    this.projectiles = [];
    this.hazards = [];
    this.blooms = [];
    this.particles = [];

    this.spawnQueue = [];
    this.waveTime = 0;
    this.selectedShopId = null;
    this.selectedTowerId = null;

    this.fps = 60;
    this._notifyState();
  }

  get currentLevel() {
    return LEVELS[this.levelIndex];
  }

  get currentWave() {
    return this.currentLevel.waves[this.waveIndex];
  }

  get isWaveActive() {
    return this.phase === 'playing';
  }

  getEffectiveCash() {
    return this.godMode.enabled && this.godMode.infiniteCash ? 99999 : this.cash;
  }

  canAffordFriend(friendId) {
    if (!this.unlockedFriends.has(friendId)) return false;
    if ((this.freeTokens[friendId] || 0) > 0) return true;
    if (this.godMode.enabled && this.godMode.infiniteCash) return true;
    return this.cash >= this.getTowerCost(friendId);
  }

  placeFriend(friendId, x, y) {
    if (!this.unlockedFriends.has(friendId)) return null;
    if (!canPlaceTowerAt(x, y, this.towers)) return null;
    const def = FRIENDS_BY_ID[friendId];
    if (!def) return null;

    const towerCost = this.getTowerCost(friendId);
    let wasFree = false;
    if ((this.freeTokens[friendId] || 0) > 0) {
      this.freeTokens[friendId] -= 1;
      wasFree = true;
    } else if (this.godMode.enabled && this.godMode.infiniteCash) {
      wasFree = false;
    } else {
      if (this.cash < towerCost) return null;
      this.cash -= towerCost;
    }

    const tower = new Tower(def, x, y, wasFree);
    this.towers.push(tower);
    this.totalTowersPlaced += 1;
    this.selectedTowerId = tower.id;
    this.selectedShopId = null;

    soundEngine.playPlace();
    this._spawnConfetti(x, y, def.accent, 14);
    this._spawnFloatingText(x, y - 24, wasFree ? 'FREE!' : `-$${towerCost}`, wasFree ? '#fde047' : '#ffffff');
    this._notifyState();
    return tower;
  }

  sellTower(towerId) {
    const idx = this.towers.findIndex((t) => t.id === towerId);
    if (idx === -1) return;
    const tower = this.towers[idx];
    const refund = this.getTowerSellRefund(tower);
    this.cash += refund;
    // Remove hazards owned by sold tower
    this.hazards = this.hazards.filter((h) => h.owner !== tower);
    this.towers.splice(idx, 1);
    if (this.selectedTowerId === towerId) this.selectedTowerId = null;
    soundEngine.playCash();
    this._spawnFloatingText(tower.x, tower.y - 16, `+$${refund}`, '#4ade80');
    this._notifyState();
  }

  startNextWave() {
    if (this.phase !== 'prep') return;
    soundEngine.ensureContext();
    soundEngine.startMusic();

    const wave = this.currentWave;
    const lvlNum = this.currentLevel.level;
    const diff = this.difficulty;
    this.spawnQueue = [];
    for (const group of wave.groups) {
      const isBoss = Boolean(BLOON_TYPES[group.type]?.isMoab);
      const count = isBoss ? group.count : Math.max(1, Math.round(group.count * diff.countMult));
      const interval = Math.max(0.055, group.interval * diff.intervalMult);
      for (let i = 0; i < count; i++) {
        this.spawnQueue.push({
          time: group.delay + i * interval,
          type: group.type
        });
      }
    }

    // Extra boss waves on Hard (extraBossTier >= 1) and Impoppable (extraBossTier >= 2)
    if (diff.extraBossTier >= 1) {
      if (lvlNum === 5 && wave.waveNumber === 2) {
        this.spawnQueue.push({ time: 11.0, type: 'moab' });
      } else if (lvlNum === 6 && wave.waveNumber === 2) {
        this.spawnQueue.push({ time: 12.5, type: 'moab' });
      } else if (lvlNum === 7 && wave.waveNumber === 2) {
        this.spawnQueue.push({ time: 14.5, type: 'bfb' });
      }
    }
    if (diff.extraBossTier >= 2) {
      if (lvlNum === 4 && wave.waveNumber === 2) {
        this.spawnQueue.push({ time: 13.5, type: 'moab' });
      } else if (lvlNum === 6 && wave.waveNumber === 1) {
        this.spawnQueue.push({ time: 11.5, type: 'bfb' });
      } else if (lvlNum === 7 && wave.waveNumber === 1) {
        this.spawnQueue.push({ time: 16.5, type: 'bfb' });
      }
    }

    this.spawnQueue.sort((a, b) => a.time - b.time);
    this.waveTime = 0;
    this.phase = 'playing';

    for (const t of this.towers) {
      t.bloomsSpawnedThisWave = 0;
    }

    this._notifyState();
  }

  _grantUnlocks(friendIds, bannerTitle) {
    const newlyUnlocked = [];
    for (const id of friendIds) {
      if (!this.unlockedFriends.has(id)) {
        this.unlockedFriends.add(id);
        this.freeTokens[id] = (this.freeTokens[id] || 0) + 1;
        newlyUnlocked.push(FRIENDS_BY_ID[id]);
      }
    }
    if (newlyUnlocked.length > 0) {
      soundEngine.playUnlock();
      if (this.callbacks.onUnlockFriends) {
        this.callbacks.onUnlockFriends(newlyUnlocked, bannerTitle);
      }
    }
  }

  // Developer God Mode helpers
  setGodModeEnabled(enabled) {
    this.godMode.enabled = enabled;
    if (!enabled && this.speedMultiplier > 2) {
      this.speedMultiplier = 2;
    }
    this._notifyState();
  }

  godUnlockAllFriends() {
    for (const f of FRIENDS) {
      if (!this.unlockedFriends.has(f.id)) {
        this.unlockedFriends.add(f.id);
        this.freeTokens[f.id] = Math.max(1, this.freeTokens[f.id] || 0);
      }
    }
    soundEngine.playUnlock();
    this._notifyState();
  }

  godGrantAllFreeTokens() {
    for (const f of FRIENDS) {
      if (this.unlockedFriends.has(f.id)) {
        this.freeTokens[f.id] = (this.freeTokens[f.id] || 0) + 1;
      }
    }
    soundEngine.playCash();
    this._notifyState();
  }

  godJumpToLevel(levelNumber) {
    const targetIdx = Math.max(0, Math.min(LEVELS.length - 1, levelNumber - 1));
    this.levelIndex = targetIdx;
    this.waveIndex = 0;
    this.bloons = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.phase = 'prep';

    // Unlock everyone up through that level
    for (const f of FRIENDS) {
      if (f.unlockLevel <= levelNumber) {
        if (!this.unlockedFriends.has(f.id)) {
          this.unlockedFriends.add(f.id);
          this.freeTokens[f.id] = Math.max(1, this.freeTokens[f.id] || 0);
        }
      }
    }
    this._notifyState();
  }

  godSpawnTestBloons(typeId, count = 1) {
    if (!BLOON_TYPES[typeId]) return;
    const mods = this.getBloonMods();
    for (let i = 0; i < count; i++) {
      this.bloons.push(new Bloon(typeId, -i * 18, mods));
    }
    if (this.phase === 'prep') {
      this.phase = 'playing';
    }
    this._notifyState();
  }

  godClearBloons() {
    for (const b of this.bloons) {
      this._spawnConfetti(b.x, b.y, b.def.color, 4);
    }
    this.bloons = [];
    this.spawnQueue = [];
    this._notifyState();
  }

  collectBloomAt(x, y, radius = 34) {
    let collected = false;
    for (const bloom of this.blooms) {
      if (!bloom.alive) continue;
      if (Math.hypot(x - bloom.x, y - bloom.y) <= radius) {
        this._collectBloom(bloom);
        collected = true;
      }
    }
    return collected;
  }

  _collectBloom(bloom) {
    if (!bloom.alive) return;
    bloom.alive = false;
    this.cash += bloom.value;
    bloom.owner.cashGenerated += bloom.value;
    soundEngine.playCash();
    this._spawnFloatingText(bloom.x, bloom.y - 10, `+$${bloom.value}`, '#f472b6');
    this._spawnConfetti(bloom.x, bloom.y, '#f472b6', 6);
    this._notifyState();
  }

  update(rawDt) {
    if (this.paused || this.phase === 'title' || this.phase === 'victory' || this.phase === 'gameover') {
      // Still animate celebratory particles softly
      for (const p of this.particles) p.update(rawDt);
      this.particles = this.particles.filter((p) => p.alive);
      return;
    }

    const dt = Math.min(rawDt, 0.05) * this.speedMultiplier;

    // 1. Spawn scheduled wave bloons
    if (this.phase === 'playing') {
      this.waveTime += dt;
      const mods = this.getBloonMods();
      while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveTime) {
        const next = this.spawnQueue.shift();
        this.bloons.push(new Bloon(next.type, 0, mods));
      }
    }

    // 2. Update bloons
    for (const bloon of this.bloons) {
      bloon.update(dt, this.hazards, (b, dmg, srcTower) => {
        this._damageBloon(b, dmg, srcTower, true);
      });
      if (bloon.reachedExit) {
        if (!(this.godMode.enabled && this.godMode.invincible)) {
          this.lives = Math.max(0, this.lives - bloon.def.livesCost);
        }
        soundEngine.playLeak();
        this._spawnFloatingText(845, 220, `-${bloon.def.livesCost} ♥`, '#ef4444');
        this._notifyState();
        if (this.lives <= 0) {
          this.phase = 'gameover';
          if (this.callbacks.onGameOver) this.callbacks.onGameOver();
          return;
        }
      }
    }
    this.bloons = this.bloons.filter((b) => b.alive);

    // 3. Update track hazards (Skylar's Glue Traps + Noble's Roadblocks)
    for (const h of this.hazards) {
      if (h.shake > 0) h.shake = Math.max(0, h.shake - dt);
      if (!h.alive || h.kind !== 'glue') continue;
      for (const b of this.bloons) {
        if (!b.alive || h.coatedIds.has(b.id)) continue;
        if (Math.hypot(b.x - h.x, b.y - h.y) <= b.radius + 20) {
          b.applyGlue(h.slowFactor, h.slowDuration, h.meltInterval, h.owner);
          h.coatedIds.add(b.id);
          h.hp -= 1;
          this._spawnConfetti(b.x, b.y, '#c084fc', 3);
          if (h.hp <= 0) {
            h.alive = false;
            break;
          }
        }
      }
    }
    this.hazards = this.hazards.filter((h) => h.alive);

    // 4. Update towers
    for (const tower of this.towers) {
      tower.idlePhase += dt * 3.5;
      if (tower.recoil > 0) tower.recoil = Math.max(0, tower.recoil - dt * 5);
      if (tower.spinAngle > 0) tower.spinAngle = Math.max(0, tower.spinAngle - dt * 10);
      tower.cooldown -= dt;

      if (tower.cooldown > 0) continue;

      const type = tower.def.attackType;

      // Jana: Pink Garden Farm (only grows blooms during active waves)
      if (type === 'farm') {
        if (this.phase === 'playing' && tower.bloomsSpawnedThisWave < tower.def.maxBloomsPerWave) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 26 + Math.random() * 26;
          const bx = Math.max(36, Math.min(MAP_WIDTH - 36, tower.x + Math.cos(angle) * dist));
          const by = Math.max(36, Math.min(MAP_HEIGHT - 36, tower.y + Math.sin(angle) * dist));
          const bloomVal = Math.round(tower.def.bloomValue * this.difficulty.bloomMult);
          this.blooms.push(new GardenBloom(tower, bx, by, bloomVal));
          tower.bloomsSpawnedThisWave += 1;
          tower.recoil = 0.8;
          tower.cooldown = 1 / tower.def.fireRate;
        }
        continue;
      }

      // Noble: Civil Engineer Roadblocks & Skylar: Glitter Glue Traps
      if (type === 'roadblock' || type === 'glue_trap') {
        const activeOwned = this.hazards.filter((h) => h.owner === tower && h.alive).length;
        if (activeOwned < tower.def.maxHazards) {
          const nearest = getNearestTrackPoint(tower.x, tower.y);
          if (nearest.distance <= tower.def.range) {
            // Slight random offset along track within range so traps spread nicely
            const jitter = (Math.random() - 0.5) * 44;
            const td = Math.max(30, Math.min(TRACK_GEOMETRY.totalLength - 40, nearest.trackDistance + jitter));
            const pt = getPointAtDistance(td);
            this.hazards.push(
              new TrackHazard({
                owner: tower,
                kind: type === 'roadblock' ? 'roadblock' : 'glue',
                x: pt.x,
                y: pt.y,
                trackDistance: td,
                angle: pt.angle,
                hp: type === 'roadblock' ? tower.def.roadblockHp : tower.def.glueCharges,
                slowFactor: tower.def.slowFactor,
                slowDuration: tower.def.slowDuration,
                meltInterval: tower.def.meltInterval
              })
            );
            tower.facing = pt.x >= tower.x ? 1 : -1;
            tower.recoil = 0.85;
            tower.cooldown = 1 / tower.def.fireRate;
          }
        }
        continue;
      }

      // Offensive friend towers
      const target = pickTarget(tower, this.bloons);
      if (!target) continue;

      tower.facing = target.x >= tower.x ? 1 : -1;
      tower.recoil = 1;
      tower.cooldown = 1 / tower.def.fireRate;

      this._fireTowerAttack(tower, target);
    }

    // 5. Update projectiles
    this._updateProjectiles(dt);

    // 6. Update Jana's collectible pink garden blooms
    for (const bloom of this.blooms) {
      bloom.update(dt);
      if (bloom.age >= bloom.maxAge) {
        this._collectBloom(bloom);
      }
    }
    this.blooms = this.blooms.filter((b) => b.alive);

    // 7. Update particles
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter((p) => p.alive);

    // 8. Check wave completion
    if (this.phase === 'playing' && this.spawnQueue.length === 0 && this.bloons.length === 0) {
      this._onWaveCleared();
    }
  }

  _fireTowerAttack(tower, target) {
    const def = tower.def;
    const dx = target.x - tower.x;
    const dy = target.y - tower.y;
    const angle = Math.atan2(dy, dx);

    if (def.attackType === 'dance_ring') {
      // Joey: 360° Dance Floor Spin radial burst!
      tower.spinAngle = Math.PI * 2;
      const count = def.burstCount || 8;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count;
        this.projectiles.push(
          new Projectile({
            owner: tower,
            kind: 'dance_star',
            x: tower.x,
            y: tower.y,
            vx: Math.cos(a) * def.projectileSpeed,
            vy: Math.sin(a) * def.projectileSpeed,
            damage: def.damage,
            pierce: def.pierce,
            radius: 10,
            maxDist: def.range + 14,
            canPopFoil: def.canPopFoil,
            accent: def.accent
          })
        );
      }
      this.particles.push(
        new Particle({
          kind: 'ring',
          x: tower.x,
          y: tower.y,
          color: '#22d3ee',
          maxRadius: def.range * 0.72,
          life: 0.28
        })
      );
      return;
    }

    if (def.attackType === 'atom_bomb') {
      // Drew: Slow high-arc mortar atom bomb targeting anywhere on the map!
      this.projectiles.push(
        new Projectile({
          owner: tower,
          kind: 'atom_bomb',
          isMortar: true,
          x: tower.x,
          y: tower.y - 16,
          startX: tower.x,
          startY: tower.y - 16,
          targetX: target.x,
          targetY: target.y,
          flightTime: def.mortarFlightTime || 0.75,
          damage: def.damage,
          moabBonusDamage: def.moabBonusDamage || 0,
          pierce: 1,
          splashRadius: def.splashRadius || 104,
          splashPierce: def.splashPierce || 0,
          stunDuration: def.stunDuration || 0.45,
          canPopFoil: true,
          accent: def.accent
        })
      );
      return;
    }

    if (def.attackType === 'soundwave') {
      soundEngine.playBrass();
    }

    this.projectiles.push(
      new Projectile({
        owner: tower,
        kind: def.attackType,
        x: tower.x + Math.cos(angle) * 14,
        y: tower.y + Math.sin(angle) * 14,
        vx: Math.cos(angle) * def.projectileSpeed,
        vy: Math.sin(angle) * def.projectileSpeed,
        damage: def.damage,
        moabBonusDamage: def.moabBonusDamage || 0,
        pierce: def.pierce,
        radius: def.attackType === 'soundwave' ? 24 : def.attackType === 'volleyball' ? 14 : 11,
        splashRadius: def.splashRadius || 0,
        splashPierce: def.splashPierce || 0,
        stunDuration: def.stunDuration || 0,
        knockback: def.knockback || 0,
        canPopFoil: def.canPopFoil,
        homing: def.homing,
        infiniteFlight: def.infiniteFlight,
        maxDist: def.infiniteFlight ? 1400 : def.range + 75,
        accent: def.accent
      })
    );
  }

  _updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (!p.alive) continue;

      // High-arc mortar flight for Drew's atom bombs (never collides mid-air)
      if (p.isMortar) {
        p.elapsed += dt;
        const t = Math.min(1, p.elapsed / p.flightTime);
        p.x = p.startX + (p.targetX - p.startX) * t;
        p.y = p.startY + (p.targetY - p.startY) * t;
        p.arcHeight = Math.sin(t * Math.PI) * 155;
        p.angle = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);

        if (Math.random() < 0.45) {
          this.particles.push(
            new Particle({
              kind: 'smoke',
              x: p.x,
              y: p.y - p.arcHeight,
              vx: (Math.random() - 0.5) * 14,
              vy: -12 - Math.random() * 14,
              size: 5,
              color: '#475569',
              life: 0.28
            })
          );
        }

        if (t >= 1) {
          this._triggerSplash(p, { x: p.targetX, y: p.targetY });
          p.alive = false;
        }
        continue;
      }

      // Homing guidance for Josh's SpaceX rockets
      if (p.homing) {
        let nearest = null;
        let bestDistSq = 260 * 260;
        for (const b of this.bloons) {
          if (!b.alive || p.hitIds.has(b.id)) continue;
          const dSq = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            nearest = b;
          }
        }
        if (nearest) {
          const desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const turn = 7.5 * dt;
          let diff = desired - p.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.angle += Math.max(-turn, Math.min(turn, diff));
          p.vx = Math.cos(p.angle) * p.speed;
          p.vy = Math.sin(p.angle) * p.speed;
        }
        // Rocket smoke trail
        if (Math.random() < 0.55) {
          this.particles.push(
            new Particle({
              kind: 'smoke',
              x: p.x - Math.cos(p.angle) * 8,
              y: p.y - Math.sin(p.angle) * 8,
              vx: (Math.random() - 0.5) * 20,
              vy: (Math.random() - 0.5) * 20,
              size: 5,
              color: '#e2e8f0',
              life: 0.25
            })
          );
        }
      }

      const stepX = p.vx * dt;
      const stepY = p.vy * dt;
      p.x += stepX;
      p.y += stepY;
      p.traveled += Math.hypot(stepX, stepY);
      p.spin += dt * 12;

      // Out of bounds / max distance check
      if (
        p.traveled > p.maxDist ||
        p.x < -60 ||
        p.x > MAP_WIDTH + 60 ||
        p.y < -60 ||
        p.y > MAP_HEIGHT + 60
      ) {
        p.alive = false;
        continue;
      }

      // Collision detection against bloons
      for (const b of this.bloons) {
        if (!b.alive || p.hitIds.has(b.id)) continue;
        const hitDist = p.radius + b.radius;
        if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 <= hitDist * hitDist) {
          p.hitIds.add(b.id);

          if (p.splashRadius > 0) {
            this._triggerSplash(p, b);
            p.alive = false;
            break;
          } else {
            const dmg = p.damage + (b.def.isMoab ? p.moabBonusDamage : 0);
            const hit = this._damageBloon(b, dmg, p.owner, p.canPopFoil);
            if (hit && p.knockback > 0 && !b.def.isMoab && b.alive) {
              b.trackDistance = Math.max(0, b.trackDistance - p.knockback);
            }
            if (!hit && b.def.isFoil) {
              // Foil deflected sharp projectile!
              p.alive = false;
              break;
            }
            p.pierce -= 1;
            if (p.pierce <= 0) {
              p.alive = false;
              break;
            }
          }
        }
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  _triggerSplash(p, primaryTarget) {
    if (p.kind === 'atom_bomb') {
      soundEngine.playNuke();
      this.particles.push(
        new Particle({
          kind: 'ring',
          x: primaryTarget.x,
          y: primaryTarget.y,
          color: '#84cc16',
          maxRadius: p.splashRadius,
          life: 0.42
        }),
        new Particle({
          kind: 'ring',
          x: primaryTarget.x,
          y: primaryTarget.y,
          color: '#f97316',
          maxRadius: p.splashRadius * 0.65,
          life: 0.34
        })
      );
      this._spawnConfetti(primaryTarget.x, primaryTarget.y, '#84cc16', 14);
      this._spawnConfetti(primaryTarget.x, primaryTarget.y, '#f97316', 12);
    } else {
      if (p.kind === 'gavel') {
        soundEngine.playGavel();
      } else {
        soundEngine.playExplosion();
      }

      const ringColor =
        p.kind === 'pineapple' ? '#facc15' : p.kind === 'rocket' ? '#fb923c' : '#818cf8';

      this.particles.push(
        new Particle({
          kind: 'ring',
          x: primaryTarget.x,
          y: primaryTarget.y,
          color: ringColor,
          maxRadius: p.splashRadius,
          life: 0.28
        })
      );
      this._spawnConfetti(primaryTarget.x, primaryTarget.y, ringColor, 10);
    }

    // Snapshot bloons inside blast radius, sorted front-most first, and enforce splashPierce cap
    const candidates = this.bloons
      .filter(
        (b) =>
          b.alive &&
          (b.x - primaryTarget.x) ** 2 + (b.y - primaryTarget.y) ** 2 <=
            (p.splashRadius + b.radius) ** 2
      )
      .sort((a, b) => b.trackDistance - a.trackDistance);

    const limit = p.splashPierce > 0 ? p.splashPierce : candidates.length;
    const hitCount = Math.min(limit, candidates.length);
    for (let i = 0; i < hitCount; i++) {
      const b = candidates[i];
      const dmg = p.damage + (b.def.isMoab ? p.moabBonusDamage : 0);
      this._damageBloon(b, dmg, p.owner, p.canPopFoil);
      if (p.stunDuration > 0 && b.alive) {
        b.applyStun(p.stunDuration);
      }
    }
  }

  _damageBloon(bloon, damage, sourceTower, canPopFoil) {
    if (!bloon.alive) return false;

    if (bloon.def.isFoil && !canPopFoil) {
      soundEngine.playFoilClink();
      this._spawnConfetti(bloon.x, bloon.y, '#e2e8f0', 3);
      return false;
    }

    let remaining = damage;
    bloon.hitFlash = 1;

    // Multi-HP bloons (Piñata & Birthday Blimp MOAB)
    if (bloon.hp > remaining) {
      bloon.hp -= remaining;
      if (sourceTower) sourceTower.pops += remaining;
      this.totalPops += remaining;
      soundEngine.playPop(bloon.def.isMoab ? -3 : -1);
      return true;
    }

    // Pop this layer and carry excess damage down into children (authentic BTD!)
    const used = bloon.hp;
    remaining -= used;
    bloon.alive = false;

    const scale = (this.currentLevel.cashScale ?? 1) * this.difficulty.cashMult;
    this.cashFraction += bloon.def.reward * scale;
    const gained = Math.floor(this.cashFraction);
    if (gained > 0) {
      this.cash += gained;
      this.cashFraction -= gained;
    }

    if (sourceTower) sourceTower.pops += used;
    this.totalPops += used;

    soundEngine.playPop(bloon.def.isMoab ? -4 : 1);
    this._spawnConfetti(bloon.x, bloon.y, bloon.def.color, bloon.def.isMoab ? 26 : 6);

    if (bloon.def.children.length > 0) {
      const mods = this.getBloonMods();
      bloon.def.children.forEach((childType, idx) => {
        const offset = (idx - (bloon.def.children.length - 1) * 0.5) * 14;
        const child = new Bloon(childType, Math.max(0, bloon.trackDistance + offset), mods);
        // Inherit Skylar's sticky glue!
        if (bloon.slowTimer > 0) {
          child.applyGlue(bloon.slowFactor, bloon.slowTimer, 1.6, bloon.glueSourceTower);
        }
        this.bloons.push(child);
        if (remaining > 0) {
          this._damageBloon(child, remaining, sourceTower, canPopFoil);
        }
      });
    }

    return true;
  }

  _onWaveCleared() {
    const wave = this.currentWave;
    const level = this.currentLevel;

    // Auto-collect any leftover blooms on wave clear
    for (const bloom of this.blooms) {
      if (bloom.alive) this._collectBloom(bloom);
    }
    this.blooms = [];

    const waveBonus = wave.bonus > 0 ? Math.round(wave.bonus * this.difficulty.cashMult) : 0;
    if (waveBonus > 0) {
      this.cash += waveBonus;
      this._spawnFloatingText(MAP_WIDTH * 0.5, 92, `Wave Clear +$${waveBonus}!`, '#fde047');
    }

    // Advance wave or level
    if (this.waveIndex + 1 < level.waves.length) {
      this.waveIndex += 1;
      this.phase = 'prep';
      const nextWave = this.currentWave;
      if (nextWave.unlocks && nextWave.unlocks.length > 0) {
        this._grantUnlocks(nextWave.unlocks, `${level.name} — New Friend Joined!`);
      }
    } else if (this.levelIndex + 1 < LEVELS.length) {
      // Cleared entire level!
      const clearBonus = level.clearBonus > 0 ? Math.round(level.clearBonus * this.difficulty.cashMult) : 0;
      if (clearBonus > 0) {
        this.cash += clearBonus;
        this._spawnFloatingText(MAP_WIDTH * 0.5, 126, `Level Clear Bonus +$${clearBonus}!`, '#4ade80');
      }
      this.levelIndex += 1;
      this.waveIndex = 0;
      this.phase = 'prep';
      const nextLevel = this.currentLevel;
      if (nextLevel.unlocksAtStart && nextLevel.unlocksAtStart.length > 0) {
        this._grantUnlocks(nextLevel.unlocksAtStart, `${nextLevel.name} Unlocked!`);
      }
    } else {
      // Beat the Final Level Rush!
      this.phase = 'victory';
      soundEngine.playVictory();
      for (let i = 0; i < 6; i++) {
        this._spawnConfetti(
          150 + Math.random() * 660,
          100 + Math.random() * 340,
          ['#f43f5e', '#facc15', '#38bdf8', '#4ade80', '#c084fc'][i % 5],
          24
        );
      }
      if (this.callbacks.onVictory) this.callbacks.onVictory();
      this._notifyState();
      return;
    }

    this._notifyState();

    // Auto-start if enabled and no unlock modal interrupted
    if (this.settings.autoStart && this.phase === 'prep') {
      const hasNewUnlock =
        (this.waveIndex === 0 && this.currentLevel.unlocksAtStart.length > 0) ||
        (this.currentWave.unlocks && this.currentWave.unlocks.length > 0);
      if (!hasNewUnlock) {
        setTimeout(() => {
          if (this.phase === 'prep' && this.settings.autoStart) {
            this.startNextWave();
          }
        }, 900);
      }
    }
  }

  _spawnConfetti(x, y, primaryColor, count = 8) {
    const palette = [primaryColor, '#fde047', '#ffffff', '#38bdf8', '#f472b6'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 120;
      this.particles.push(
        new Particle({
          kind: 'confetti',
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 30,
          size: 4 + Math.random() * 4,
          color: i % 2 === 0 ? primaryColor : palette[i % palette.length],
          life: 0.35 + Math.random() * 0.25
        })
      );
    }
  }

  _spawnFloatingText(x, y, text, color = '#ffffff') {
    this.particles.push(
      new Particle({
        kind: 'text',
        x,
        y,
        vy: -36,
        text,
        color,
        life: 0.95
      })
    );
  }

  _notifyState() {
    if (this.callbacks.onStateChange) this.callbacks.onStateChange();
  }
}
