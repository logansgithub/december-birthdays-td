// Authentic Bloons Tower Defense targeting modes: First, Last, Close, Strong.

export const TARGET_MODES = ['first', 'strong', 'close', 'last'];

export function pickTarget(tower, bloons) {
  const rangeSq = tower.def.range * tower.def.range;
  let best = null;
  let bestScore = -Infinity;

  for (const b of bloons) {
    if (!b.alive) continue;
    const dx = b.x - tower.x;
    const dy = b.y - tower.y;
    const distSq = dx * dx + dy * dy;
    if (distSq > rangeSq + b.radius * b.radius) continue;

    let score = 0;
    if (tower.targetMode === 'first') {
      score = b.trackDistance;
    } else if (tower.targetMode === 'last') {
      score = -b.trackDistance;
    } else if (tower.targetMode === 'close') {
      score = -distSq;
    } else if (tower.targetMode === 'strong') {
      score = b.def.rbe * 10000 + b.trackDistance;
    }

    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }

  return best;
}
