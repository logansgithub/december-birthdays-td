import { BLOON_TYPES } from '../data/bloons.js';
import { getPointAtDistance, TRACK_GEOMETRY } from '../data/map.js';

let nextEntityId = 1;

export class Bloon {
  constructor(typeId, trackDistance = 0, mods = {}) {
    this.id = nextEntityId++;
    this.typeId = typeId;
    this.def = BLOON_TYPES[typeId];
    this.mods = mods;
    this.hp = this.def.hp > 1 ? Math.max(1, Math.round(this.def.hp * (mods.hpMult ?? 1))) : 1;
    this.maxHp = this.hp;
    this.speed = this.def.speed * (mods.speedMult ?? 1);
    this.radius = this.def.radius;
    this.trackDistance = trackDistance;
    this.alive = true;
    this.reachedExit = false;

    // Status effects (Skylar's glitter glue & Danny's gavel stun)
    this.slowTimer = 0;
    this.slowFactor = 1;
    this.glueMeltTimer = 0;
    this.glueSourceTower = null;
    this.stunTimer = 0;
    this.hitFlash = 0;
    this.wobblePhase = Math.random() * Math.PI * 2;

    const pt = getPointAtDistance(this.trackDistance);
    this.x = pt.x;
    this.y = pt.y;
    this.angle = pt.angle;
  }

  applyGlue(slowFactor, duration, meltInterval, sourceTower) {
    this.slowFactor = Math.min(this.slowFactor, slowFactor);
    this.slowTimer = Math.max(this.slowTimer, duration);
    if (this.glueMeltTimer <= 0) {
      this.glueMeltTimer = meltInterval;
    }
    this.glueSourceTower = sourceTower;
  }

  applyStun(duration) {
    // MOABs resist full stuns (brief stagger only)
    const effective = this.def.isMoab ? duration * 0.25 : duration;
    this.stunTimer = Math.max(this.stunTimer, effective);
  }

  update(dt, hazards, onDamageFromGlue) {
    if (!this.alive) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 5);

    // Glue melt tick
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      this.glueMeltTimer -= dt;
      if (this.glueMeltTimer <= 0) {
        this.glueMeltTimer = 1.6;
        onDamageFromGlue(this, 1, this.glueSourceTower);
        if (!this.alive) return;
      }
      if (this.slowTimer <= 0) {
        this.slowFactor = 1;
        this.glueSourceTower = null;
      }
    }

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      return;
    }

    let speedMult = this.slowFactor;

    // Check Noble's Roadblocks ahead on the track
    for (const h of hazards) {
      if (!h.alive || h.kind !== 'roadblock') continue;
      const ahead = h.trackDistance - this.trackDistance;
      if (ahead >= -10 && ahead <= 24) {
        // Roadblock physically stalls regular balloons and heavily slows MOABs!
        h.hitCooldown -= dt;
        if (h.hitCooldown <= 0) {
          h.hitCooldown = this.def.isMoab ? 0.14 : 0.22;
          h.hp -= this.def.isMoab ? 3 : 1;
          h.shake = 0.2;
          if (h.hp <= 0) h.alive = false;
        }
        if (this.def.isMoab) {
          speedMult *= 0.35;
        } else {
          speedMult = 0;
        }
        break;
      }
    }

    this.trackDistance += this.speed * speedMult * dt;
    this.wobblePhase += dt * 7;

    if (this.trackDistance >= TRACK_GEOMETRY.totalLength) {
      this.alive = false;
      this.reachedExit = true;
      return;
    }

    const pt = getPointAtDistance(this.trackDistance);
    this.x = pt.x;
    this.y = pt.y;
    this.angle = pt.angle;
  }
}

export class Tower {
  constructor(def, x, y, wasFree = false) {
    this.id = nextEntityId++;
    this.def = def;
    this.x = x;
    this.y = y;
    this.wasFree = wasFree;
    this.targetMode = 'first';
    this.cooldown = 0.15;
    this.pops = 0;
    this.cashGenerated = 0;
    this.facing = 1; // 1 = right, -1 = left
    this.recoil = 0;
    this.spinAngle = 0;
    this.idlePhase = Math.random() * Math.PI * 2;
    this.bloomsSpawnedThisWave = 0;
  }
}

export class Projectile {
  constructor(opts) {
    this.id = nextEntityId++;
    this.owner = opts.owner;
    this.kind = opts.kind;
    this.x = opts.x;
    this.y = opts.y;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.angle = Math.atan2(this.vy, this.vx);
    this.speed = Math.hypot(this.vx, this.vy);
    this.damage = opts.damage || 1;
    this.moabBonusDamage = opts.moabBonusDamage || 0;
    this.pierce = opts.pierce || 1;
    this.radius = opts.radius || 10;
    this.splashRadius = opts.splashRadius || 0;
    this.splashPierce = opts.splashPierce || 0;
    this.stunDuration = opts.stunDuration || 0;
    this.knockback = opts.knockback || 0;
    this.canPopFoil = Boolean(opts.canPopFoil);
    this.homing = Boolean(opts.homing);
    this.infiniteFlight = Boolean(opts.infiniteFlight);
    this.isMortar = Boolean(opts.isMortar);
    this.startX = opts.startX ?? opts.x;
    this.startY = opts.startY ?? opts.y;
    this.targetX = opts.targetX ?? opts.x;
    this.targetY = opts.targetY ?? opts.y;
    this.flightTime = opts.flightTime || 0.75;
    this.elapsed = 0;
    this.arcHeight = 0;
    this.maxDist = opts.maxDist || 280;
    this.traveled = 0;
    this.spin = 0;
    this.hitIds = new Set();
    this.alive = true;
    this.accent = opts.accent || '#facc15';
  }
}

export class TrackHazard {
  constructor(opts) {
    this.id = nextEntityId++;
    this.owner = opts.owner;
    this.kind = opts.kind; // 'roadblock' | 'glue'
    this.x = opts.x;
    this.y = opts.y;
    this.trackDistance = opts.trackDistance;
    this.angle = opts.angle || 0;
    this.hp = opts.hp || 14;
    this.maxHp = this.hp;
    this.slowFactor = opts.slowFactor || 0.45;
    this.slowDuration = opts.slowDuration || 4.5;
    this.meltInterval = opts.meltInterval || 1.6;
    this.hitCooldown = 0;
    this.shake = 0;
    this.coatedIds = new Set();
    this.alive = true;
  }
}

export class GardenBloom {
  constructor(owner, x, y, value) {
    this.id = nextEntityId++;
    this.owner = owner;
    this.startX = owner.x;
    this.startY = owner.y;
    this.targetX = x;
    this.targetY = y;
    this.x = owner.x;
    this.y = owner.y;
    this.value = value;
    this.age = 0;
    this.maxAge = 7.5; // Auto-collects gracefully after 7.5s so players never lose cash
    this.alive = true;
  }

  update(dt) {
    this.age += dt;
    const t = Math.min(1, this.age / 0.35);
    const ease = 1 - (1 - t) * (1 - t);
    this.x = this.startX + (this.targetX - this.startX) * ease;
    this.y = this.startY + (this.targetY - this.startY) * ease - Math.sin(t * Math.PI) * 26;
  }
}

export class Particle {
  constructor(opts) {
    this.kind = opts.kind || 'confetti'; // 'confetti' | 'ring' | 'text' | 'smoke'
    this.x = opts.x;
    this.y = opts.y;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.size = opts.size || 5;
    this.color = opts.color || '#facc15';
    this.text = opts.text || '';
    this.age = 0;
    this.life = opts.life || 0.45;
    this.maxRadius = opts.maxRadius || 48;
    this.rotation = Math.random() * Math.PI * 2;
    this.vRot = (Math.random() - 0.5) * 10;
  }

  get alive() {
    return this.age < this.life;
  }

  update(dt) {
    this.age += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.kind === 'confetti') {
      this.vy += 120 * dt;
      this.rotation += this.vRot * dt;
    }
  }
}
