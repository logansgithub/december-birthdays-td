import {
  MAP_WIDTH,
  MAP_HEIGHT,
  TRACK_WIDTH,
  TOWER_FOOTPRINT,
  TRACK_WAYPOINTS,
  PARK_TREES,
  PARK_FLOWERS,
  STREAMERS,
  CAKE_POSITION,
  canPlaceTowerAt
} from '../data/map.js';
import { FRIENDS_BY_ID } from '../data/friends.js';
import { spriteRegistry } from './spriteRenderer.js';

export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.staticBg = this._bakeStaticMap();
  }

  // Pre-bake lush sunny park grass, winding path, trees, flowers so 60 FPS stays effortless even in Final Rush!
  _bakeStaticMap() {
    const off = document.createElement('canvas');
    off.width = MAP_WIDTH;
    off.height = MAP_HEIGHT;
    const ctx = off.getContext('2d');

    // 1. Vibrant sunny park grass base
    const grad = ctx.createLinearGradient(0, 0, MAP_WIDTH, MAP_HEIGHT);
    grad.addColorStop(0, '#78c850');
    grad.addColorStop(0.5, '#64b843');
    grad.addColorStop(1, '#52a336');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // Subtle sunny mowed park stripes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    for (let x = 0; x < MAP_WIDTH; x += 64) {
      ctx.fillRect(x, 0, 32, MAP_HEIGHT);
    }

    // Soft dappled meadow patches
    ctx.fillStyle = 'rgba(254, 240, 138, 0.08)';
    const patches = [
      [140, 290, 95],
      [340, 270, 88],
      [560, 250, 90],
      [760, 360, 110]
    ];
    for (const [px, py, pr] of patches) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Winding classic BTD dirt/sandstone park track
    const strokeTrack = (width, color) => {
      ctx.beginPath();
      ctx.moveTo(TRACK_WAYPOINTS[0].x, TRACK_WAYPOINTS[0].y);
      for (let i = 1; i < TRACK_WAYPOINTS.length; i++) {
        ctx.lineTo(TRACK_WAYPOINTS[i].x, TRACK_WAYPOINTS[i].y);
      }
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.stroke();
    };

    // Dark cartoon edge outline -> warm tan edge -> sunny sandy center
    strokeTrack(TRACK_WIDTH + 10, '#4d7c2b');
    strokeTrack(TRACK_WIDTH + 5, '#b68952');
    strokeTrack(TRACK_WIDTH - 2, '#e2be8a');
    strokeTrack(TRACK_WIDTH - 14, '#ecd0a3');

    // Subtle stepping pebbles along the track
    ctx.fillStyle = 'rgba(154, 110, 62, 0.28)';
    for (let i = 0; i < TRACK_WAYPOINTS.length - 1; i++) {
      const a = TRACK_WAYPOINTS[i];
      const b = TRACK_WAYPOINTS[i + 1];
      const steps = Math.max(3, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 38));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const px = a.x + (b.x - a.x) * t + ((s * 17) % 14) - 7;
        const py = a.y + (b.y - a.y) * t + ((s * 23) % 14) - 7;
        ctx.beginPath();
        ctx.ellipse(px, py, 5, 3, s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Cheerful park wildflowers
    for (const f of PARK_FLOWERS) {
      ctx.fillStyle = f.color;
      for (let p = 0; p < 5; p++) {
        const a = (Math.PI * 2 * p) / 5;
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * 5, f.y + Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Fluffy BTD cartoon park trees around the edges
    for (const tree of PARK_TREES) {
      // Tree shadow
      ctx.fillStyle = 'rgba(20, 50, 20, 0.25)';
      ctx.beginPath();
      ctx.ellipse(tree.x + 5, tree.y + 8, tree.r * 0.95, tree.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main leafy canopy puffs
      ctx.fillStyle = tree.shade;
      ctx.strokeStyle = '#1b4332';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sunlit canopy highlight
      ctx.fillStyle = '#66bb6a';
      ctx.beginPath();
      ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }

    return off;
  }

  render(engine, pointer, dt) {
    this.time += dt;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // 1. Baked sunny park map
    ctx.drawImage(this.staticBg, 0, 0);

    // 2. Animated entrance arrow on left side of path
    this._drawEntranceArrow(ctx);

    // 3. Track Hazards (Skylar's Glitter Glue Traps & Noble's Roadblocks)
    for (const h of engine.hazards) {
      if (h.kind === 'glue') this._drawGlueTrap(ctx, h);
    }
    for (const h of engine.hazards) {
      if (h.kind === 'roadblock') this._drawRoadblock(ctx, h);
    }

    // 4. Giant Birthday Cake at the track exit!
    this._drawBirthdayCake(ctx);

    // 5. Tower ranges (always-show setting or selected tower)
    for (const t of engine.towers) {
      const isSelected = t.id === engine.selectedTowerId;
      if (isSelected || engine.settings.alwaysShowRanges) {
        if (t.def.globalRange) {
          this._drawRangeCircle(ctx, t.x, t.y, 58, isSelected ? '#bef264' : 'rgba(190,242,100,0.45)', isSelected);
          if (isSelected) {
            this._drawGlobalPill(ctx, t.x, t.y + 34, 'GLOBAL MORTAR');
          }
        } else {
          this._drawRangeCircle(ctx, t.x, t.y, t.def.range, isSelected ? '#ffffff' : 'rgba(255,255,255,0.45)', isSelected);
        }
      }
    }

    // 6. Placed Friend Towers (depth-sorted by Y for clean overlap)
    const sortedTowers = [...engine.towers].sort((a, b) => a.y - b.y);
    for (const tower of sortedTowers) {
      this._drawTower(ctx, tower, tower.id === engine.selectedTowerId);
    }

    // 7. Bloons (normal bloons first, then towering Birthday Blimps on top)
    for (const b of engine.bloons) {
      if (!b.def.isMoab) this._drawBloon(ctx, b);
    }
    for (const b of engine.bloons) {
      if (b.def.isMoab) this._drawMoab(ctx, b);
    }

    // 8. Projectiles
    for (const p of engine.projectiles) {
      this._drawProjectile(ctx, p);
    }

    // 9. Jana's collectible pink garden blooms
    for (const bloom of engine.blooms) {
      this._drawGardenBloom(ctx, bloom);
    }

    // 10. Festive overhead birthday streamers
    this._drawStreamers(ctx);

    // 11. Particles (confetti, explosion rings, smoke, floating text)
    for (const p of engine.particles) {
      this._drawParticle(ctx, p);
    }

    // 12. Tower placement ghost preview
    if (engine.selectedShopId && pointer.inside) {
      this._drawPlacementPreview(ctx, engine, pointer);
    }

    // 13. Optional Developer God Mode Debug Overlay
    if (engine.godMode.enabled && engine.godMode.showDebugOverlay) {
      this._drawDebugOverlay(ctx, engine);
    }
  }

  _drawEntranceArrow(ctx) {
    const pulse = Math.sin(this.time * 4.5) * 6;
    ctx.save();
    ctx.translate(22 + pulse, 120);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.lineTo(6, -10);
    ctx.lineTo(6, -17);
    ctx.lineTo(22, 0);
    ctx.lineTo(6, 17);
    ctx.lineTo(6, 10);
    ctx.lineTo(-14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawBirthdayCake(ctx) {
    const { x, y } = CAKE_POSITION;
    ctx.save();
    ctx.translate(x, y);

    // Cake stand shadow
    ctx.fillStyle = 'rgba(20, 40, 20, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 32, 46, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gold cake platter
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 26, 42, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bottom tier (strawberry pink frosting)
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-34, 0, 68, 26, 8);
    ctx.fill();
    ctx.stroke();

    // Cream icing wave bottom tier
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.roundRect(-34, -2, 68, 10, 6);
    ctx.fill();

    // Top tier (sky blue birthday frosting)
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0c4a6e';
    ctx.beginPath();
    ctx.roundRect(-24, -22, 48, 22, 7);
    ctx.fill();
    ctx.stroke();

    // White frosting top
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-24, -24, 48, 8, 5);
    ctx.fill();

    // 3 Birthday Candles (one each for Mary, Joey, Tim!)
    const candleXs = [-13, 0, 13];
    const candleColors = ['#ec4899', '#22d3ee', '#f97316'];
    candleXs.forEach((cx, i) => {
      ctx.fillStyle = candleColors[i];
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.fillRect(cx - 3, -38, 6, 15);
      ctx.strokeRect(cx - 3, -38, 6, 15);

      // Flickering golden flame
      const flicker = Math.sin(this.time * 14 + i * 2.1) * 1.4;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(cx + flicker * 0.4, -44, 4, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(cx + flicker * 0.3, -43, 2.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cute banner label underneath
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-52, 36, 104, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9a3412';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MARY • JOEY • TIM', 0, 45.5);

    ctx.restore();
  }

  _drawStreamers(ctx) {
    const flagColors = ['#ef4444', '#facc15', '#38bdf8', '#ec4899', '#a855f7', '#4ade80'];
    for (let sIdx = 0; sIdx < STREAMERS.length; sIdx++) {
      const s = STREAMERS[sIdx];
      const sway = Math.sin(this.time * 2.2 + sIdx) * 3;
      const mx = (s.x1 + s.x2) * 0.5;
      const my = (s.y1 + s.y2) * 0.5 + s.sag + sway;

      // Rope curve
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.quadraticCurveTo(mx, my, s.x2, s.y2);
      ctx.stroke();

      // Pennant triangles along quadratic curve
      const count = 9;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const inv = 1 - t;
        const px = inv * inv * s.x1 + 2 * inv * t * mx + t * t * s.x2;
        const py = inv * inv * s.y1 + 2 * inv * t * my + t * t * s.y2;
        ctx.fillStyle = flagColors[(i + sIdx * 2) % flagColors.length];
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px - 7, py);
        ctx.lineTo(px + 7, py);
        ctx.lineTo(px + sway * 0.4, py + 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  _drawRangeCircle(ctx, x, y, radius, color, strong = false) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = strong ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = strong ? 2.2 : 1.3;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.restore();
  }

  _drawTower(ctx, tower, isSelected) {
    const sprite = spriteRegistry.get(tower.def.id);
    const bob = Math.sin(tower.idlePhase) * 2;
    const recoilScale = 1 + tower.recoil * 0.12;

    ctx.save();
    ctx.translate(tower.x, tower.y);

    // Selection glow ring on grass
    if (isSelected) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 14, 24, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 35, 15, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle colored pedestal tint ring
    ctx.strokeStyle = tower.def.accent;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 15, 19, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Sprite transform (facing flip, lively bob, Joey spin, attack recoil)
    ctx.save();
    ctx.translate(0, -10 + bob);
    if (tower.spinAngle > 0) {
      ctx.rotate(tower.spinAngle);
    }
    ctx.scale(tower.facing * recoilScale, recoilScale);

    if (sprite) {
      const targetH = 62;
      const ratio = sprite.width / sprite.height;
      const drawW = targetH * ratio;
      ctx.drawImage(sprite.canvas, -drawW / 2, -targetH / 2, drawW, targetH);
    } else {
      ctx.fillStyle = tower.def.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Small crisp name pill below tower when selected or birthday star crown indicator
    if (tower.def.isBirthdayStar) {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(16, -34 + bob, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#713f12';
      ctx.font = 'bold 8.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 16, -33.5 + bob);
    }

    ctx.restore();
  }

  _drawBloon(ctx, b) {
    const wobble = Math.sin(b.wobblePhase) * 1.4;
    ctx.save();
    ctx.translate(b.x, b.y + wobble);

    // Shadow on path
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, b.radius + 3, b.radius * 0.72, b.radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Balloon knot at bottom
    ctx.fillStyle = b.def.color;
    ctx.beginPath();
    ctx.moveTo(0, b.radius - 1);
    ctx.lineTo(-4, b.radius + 4.5);
    ctx.lineTo(4, b.radius + 4.5);
    ctx.closePath();
    ctx.fill();

    // Balloon body
    ctx.beginPath();
    ctx.ellipse(0, 0, b.radius * 0.88, b.radius * 1.04, 0, 0, Math.PI * 2);

    if (b.def.isRainbow) {
      const rg = ctx.createLinearGradient(0, -b.radius, 0, b.radius);
      rg.addColorStop(0, '#ef4444');
      rg.addColorStop(0.22, '#f97316');
      rg.addColorStop(0.45, '#facc15');
      rg.addColorStop(0.68, '#22c55e');
      rg.addColorStop(0.86, '#3b82f6');
      rg.addColorStop(1, '#a855f7');
      ctx.fillStyle = rg;
    } else if (b.def.isSuperPinata) {
      const spg = ctx.createLinearGradient(0, -b.radius, 0, b.radius);
      spg.addColorStop(0, '#fef08a');
      spg.addColorStop(0.35, '#f59e0b');
      spg.addColorStop(0.7, '#a855f7');
      spg.addColorStop(1, '#78350f');
      ctx.fillStyle = spg;
    } else if (b.def.isFoil) {
      const fg = ctx.createLinearGradient(-b.radius, -b.radius, b.radius, b.radius);
      fg.addColorStop(0, '#f8fafc');
      fg.addColorStop(0.45, '#94a3b8');
      fg.addColorStop(0.75, '#e2e8f0');
      fg.addColorStop(1, '#475569');
      ctx.fillStyle = fg;
    } else if (b.def.isPinata) {
      const pg = ctx.createLinearGradient(0, -b.radius, 0, b.radius);
      pg.addColorStop(0, '#ec4899');
      pg.addColorStop(0.35, '#facc15');
      pg.addColorStop(0.7, '#38bdf8');
      pg.addColorStop(1, '#a855f7');
      ctx.fillStyle = pg;
    } else {
      ctx.fillStyle = b.def.color;
    }

    ctx.fill();
    ctx.lineWidth = b.def.isSuperPinata ? 3 : b.def.isFoil || b.def.isPinata ? 2.4 : 1.8;
    ctx.strokeStyle = b.hitFlash > 0.2 ? '#ffffff' : b.def.isSuperPinata ? '#fde047' : b.def.stroke;
    ctx.stroke();

    // Foil / Super Piñata metallic star emblem
    if (b.def.isSuperPinata) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('★', 0, 1);
      ctx.fillText('★', 0, 1);
    } else if (b.def.isFoil) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦', 0, 1);
    }

    // Piñata crack lines & mini HP bar
    if (b.def.isPinata && b.hp < b.maxHp) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(0, 1);
      ctx.lineTo(6, -3);
      ctx.stroke();
      this._drawHealthBar(ctx, 0, -b.radius - 8, 26, 4.5, b.hp / b.maxHp, '#facc15');
    }

    // Classic glossy BTD specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.ellipse(-b.radius * 0.3, -b.radius * 0.34, b.radius * 0.22, b.radius * 0.36, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Skylar's sparkly purple glue coat indicator
    if (b.slowTimer > 0) {
      ctx.fillStyle = 'rgba(192, 132, 252, 0.78)';
      ctx.beginPath();
      ctx.ellipse(0, b.radius * 0.2, b.radius * 0.72, b.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-4, 2, 2.5, 2.5);
      ctx.fillRect(3, 5, 2.5, 2.5);
    }

    // Danny's gavel stun indicator
    if (b.stunTimer > 0) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', Math.cos(this.time * 14) * 8, -b.radius - 4);
    }

    ctx.restore();
  }

  _drawMoab(ctx, b) {
    const isBfb = Boolean(b.def.isBfb);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (isBfb) ctx.scale(1.28, 1.28);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(4, 14, 42, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tail fins
    ctx.fillStyle = isBfb ? '#facc15' : '#f43f5e';
    ctx.strokeStyle = isBfb ? '#450a0a' : '#1e1b4b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, -12);
    ctx.lineTo(-42, -24);
    ctx.lineTo(-34, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.lineTo(-42, 24);
    ctx.lineTo(-34, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Blimp hull
    const grad = ctx.createLinearGradient(0, -24, 0, 24);
    if (isBfb) {
      grad.addColorStop(0, '#f87171');
      grad.addColorStop(0.5, '#dc2626');
      grad.addColorStop(1, '#991b1b');
    } else {
      grad.addColorStop(0, '#60a5fa');
      grad.addColorStop(0.5, '#2563eb');
      grad.addColorStop(1, '#1d4ed8');
    }
    ctx.fillStyle = b.hitFlash > 0.2 ? (isBfb ? '#fca5a5' : '#93c5fd') : grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 40, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Festive golden birthday stripe
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-14, -21, 28, 42);
    ctx.strokeStyle = isBfb ? '#78350f' : '#854d0e';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-14, -21, 28, 42);

    // Hull label ("MEGA!" on Red Zeppelin, "B-DAY!" on MOAB)
    ctx.fillStyle = isBfb ? '#7f1d1d' : '#1e1b4b';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isBfb ? 'MEGA!' : 'B-DAY!', 0, 0);

    // Skylar glue coat on blimp
    if (b.slowTimer > 0) {
      ctx.fillStyle = 'rgba(192, 132, 252, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 38, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Non-rotated boss HP bar above the blimp
    this._drawHealthBar(
      ctx,
      b.x,
      b.y - (isBfb ? 44 : 34),
      isBfb ? 84 : 64,
      isBfb ? 8 : 7,
      b.hp / b.maxHp,
      isBfb ? '#facc15' : '#f43f5e'
    );
  }

  _drawHealthBar(ctx, x, y, w, h, ratio, color) {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y, w * clamped, h);
  }

  _drawRoadblock(ctx, h) {
    const jitter = h.shake > 0 ? Math.sin(this.time * 60) * 2.5 : 0;
    ctx.save();
    ctx.translate(h.x + jitter, h.y);
    ctx.rotate(h.angle + Math.PI / 2);

    // Orange & white civil-engineering barricade beam
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-22, -7, 44, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Diagonal white reflective stripes
    ctx.fillStyle = '#ffffff';
    for (let sx = -15; sx <= 12; sx += 11) {
      ctx.beginPath();
      ctx.moveTo(sx, -6);
      ctx.lineTo(sx + 5, -6);
      ctx.lineTo(sx + 2, 6);
      ctx.lineTo(sx - 3, 6);
      ctx.closePath();
      ctx.fill();
    }

    // Mini cones on ends
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(-20, 0, 4.5, 0, Math.PI * 2);
    ctx.arc(20, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Barricade durability bar
    this._drawHealthBar(ctx, h.x, h.y - 18, 30, 4, h.hp / h.maxHp, '#fb923c');
  }

  _drawGlueTrap(ctx, h) {
    ctx.save();
    ctx.translate(h.x, h.y);

    // Sparkly purple/pink arts-and-crafts glue puddle
    ctx.fillStyle = 'rgba(168, 85, 247, 0.62)';
    ctx.strokeStyle = 'rgba(240, 171, 252, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 16, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(232, 121, 249, 0.65)';
    ctx.beginPath();
    ctx.ellipse(9, 5, 9, 6, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling glitter specs
    const twinkle = 0.6 + Math.sin(this.time * 8 + h.id) * 0.4;
    ctx.fillStyle = `rgba(254, 240, 138, ${twinkle})`;
    ctx.fillRect(-8, -4, 3.5, 3.5);
    ctx.fillRect(5, -6, 3, 3);
    ctx.fillRect(0, 4, 3.5, 3.5);
    ctx.restore();
  }

  _drawGardenBloom(ctx, bloom) {
    const pulse = 1 + Math.sin(this.time * 7 + bloom.id) * 0.08;
    ctx.save();
    ctx.translate(bloom.x, bloom.y);
    ctx.scale(pulse, pulse);

    // Golden aura
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();

    // Pink garden flower petals
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Golden coin center
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#713f12';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 0.5);
    ctx.restore();
  }

  _drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.kind === 'note') {
      // Mary's glowing musical notes!
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.font = 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const glyph = p.id % 2 === 0 ? '♪' : '♫';
      ctx.strokeText(glyph, 0, 0);
      ctx.fillText(glyph, 0, 0);
    } else if (p.kind === 'dance_star') {
      // Joey's neon dance-floor groove stars!
      ctx.rotate(p.spin);
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#0e7490';
      ctx.lineWidth = 1.8;
      this._drawStar(ctx, 0, 0, 5, 9, 4.2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'fist') {
      // Tim's flying martial arts fist shockwave!
      ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-8, -8, 16, 16, 5);
      ctx.fill();
      ctx.stroke();
      // Knuckle lines
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(4, 5);
      ctx.stroke();
    } else if (p.kind === 'gavel') {
      // Danny's spinning judge's gavel!
      ctx.rotate(p.spin);
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.8;
      // Handle
      ctx.fillRect(-3, -2, 6, 15);
      ctx.strokeRect(-3, -2, 6, 15);
      // Gavel head
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(-11, -10, 22, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-9, -9, 3, 8);
      ctx.fillRect(6, -9, 3, 8);
    } else if (p.kind === 'soundwave') {
      // Logan's wide golden baritone brass soundwave arcs!
      ctx.rotate(p.angle);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 0, 18, -0.95, 0.95);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-13, 0, 14, -0.85, 0.85);
      ctx.stroke();
    } else if (p.kind === 'volleyball') {
      // Jake's high-momentum volleyball!
      ctx.rotate(p.spin);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Blue & yellow volleyball panel stripes
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, -0.6, 1.3);
      ctx.stroke();
      ctx.strokeStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 2.0, 3.9);
      ctx.stroke();
    } else if (p.kind === 'rocket') {
      // Josh's SpaceX mini rocket!
      ctx.rotate(p.angle);
      // Exhaust flame
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(-20 - Math.random() * 5, 0);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      // White fuselage
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(4, -5.5);
      ctx.lineTo(-11, -5.5);
      ctx.lineTo(-11, 5.5);
      ctx.lineTo(4, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dark nose band
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-1, -4.5, 4, 9);
    } else if (p.kind === 'pineapple') {
      // Chloe's classic BTD Exploding Pineapple!
      ctx.rotate(p.spin * 0.65);
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 2, 9, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Green crown leaves
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(0, -16);
      ctx.lineTo(6, -8);
      ctx.closePath();
      ctx.fill();
      // Sparkling fuse tip!
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -16, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'boba') {
      // Kiana's glossy tapioca boba pearls!
      ctx.fillStyle = '#29170b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-2, -2, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'atom_bomb') {
      // Undo default p.x/p.y translate so we can draw ground reticle + high-arc shell cleanly
      ctx.restore();
      const t = Math.min(1, p.elapsed / p.flightTime);

      // 1. Pulsing warning target reticle & shrinking impact ring on the ground
      ctx.save();
      ctx.translate(p.targetX, p.targetY);
      ctx.strokeStyle = 'rgba(132, 204, 22, 0.48)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, p.splashRadius * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const shrinkR = 6 + (1 - t) * 26;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, shrinkR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Arcing yellow-and-black cartoon atom bomb shell
      const bombY = p.y - p.arcHeight;
      const arcScale = 1 + Math.sin(t * Math.PI) * 0.45;
      const tilt = p.angle + (0.5 - t) * 0.85;
      ctx.save();
      ctx.translate(p.x, bombY);
      ctx.rotate(tilt);
      ctx.scale(arcScale, arcScale);

      // Tail fins
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-9, -4);
      ctx.lineTo(-16, -9);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-16, 9);
      ctx.lineTo(-9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Yellow bomb casing
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(1, 0, 12, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Black stripe + lime radioactive dot
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5, -7.5, 4.5, 15);
      ctx.beginPath();
      ctx.arc(4, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(4, 0, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  _drawParticle(ctx, p) {
    const t = p.age / p.life;
    const alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.globalAlpha = alpha;

    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10 + (p.maxRadius - 10) * t, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + t), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'text') {
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    } else {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
    }

    ctx.restore();
  }

  _drawGlobalPill(ctx, x, y, label) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - 52, y - 9, 104, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bef264';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }

  _drawPlacementPreview(ctx, engine, pointer) {
    const def = FRIENDS_BY_ID[engine.selectedShopId];
    if (!def) return;
    const valid = canPlaceTowerAt(pointer.x, pointer.y, engine.towers);
    const sprite = spriteRegistry.get(def.id);
    const previewRadius = def.globalRange ? 58 : def.range;

    ctx.save();
    // Range ring
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, previewRadius, 0, Math.PI * 2);
    ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.22)' : 'rgba(239, 68, 68, 0.28)';
    ctx.fill();
    ctx.strokeStyle = valid ? '#4ade80' : '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (def.globalRange) {
      this._drawGlobalPill(ctx, pointer.x, pointer.y + 34, 'GLOBAL MORTAR');
    }

    // Footprint indicator
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, TOWER_FOOTPRINT, 0, Math.PI * 2);
    ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.35)' : 'rgba(239, 68, 68, 0.45)';
    ctx.fill();

    // Translucent sprite preview
    if (sprite) {
      ctx.globalAlpha = valid ? 0.9 : 0.55;
      const targetH = 62;
      const drawW = targetH * (sprite.width / sprite.height);
      ctx.drawImage(sprite.canvas, pointer.x - drawW / 2, pointer.y - 10 - targetH / 2, drawW, targetH);
    }
    ctx.restore();
  }

  _drawDebugOverlay(ctx, engine) {
    ctx.save();
    // Track waypoints
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(TRACK_WAYPOINTS[0].x, TRACK_WAYPOINTS[0].y);
    for (let i = 1; i < TRACK_WAYPOINTS.length; i++) {
      ctx.lineTo(TRACK_WAYPOINTS[i].x, TRACK_WAYPOINTS[i].y);
    }
    ctx.stroke();

    for (let i = 0; i < TRACK_WAYPOINTS.length; i++) {
      const wp = TRACK_WAYPOINTS[i];
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`W${i}`, wp.x + 6, wp.y - 6);
    }

    // Tower collision footprints
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.5;
    for (const t of engine.towers) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, TOWER_FOOTPRINT, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Live FPS / entity readout badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(10, MAP_HEIGHT - 36, 360, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `FPS:${Math.round(engine.fps)} | Bloons:${engine.bloons.length} | Proj:${engine.projectiles.length} | Hazards:${engine.hazards.length}`,
      18,
      MAP_HEIGHT - 23
    );
    ctx.restore();
  }
}
