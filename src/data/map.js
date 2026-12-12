// Single static Classic Sunny Bloons Park map with streamers and a giant Birthday Cake at the exit.
// Logical canvas coordinate space: 960 x 600 (16:10 aspect ratio).

export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 600;
export const TRACK_WIDTH = 48;
export const TOWER_FOOTPRINT = 22;

// Winding BTD-style park path with generous bends for radial/splash towers and clean straightaways for Jake's volleyball!
export const TRACK_WAYPOINTS = [
  { x: -24, y: 120 },
  { x: 205, y: 120 },
  { x: 205, y: 455 },
  { x: 430, y: 455 },
  { x: 430, y: 155 },
  { x: 675, y: 155 },
  { x: 675, y: 365 },
  { x: 545, y: 365 },
  { x: 545, y: 515 },
  { x: 845, y: 515 },
  { x: 845, y: 270 } // Ends right at the giant Birthday Cake!
];

// Festive sunny park scenery (placed safely off the track and outside prime build spots)
export const PARK_TREES = [
  { x: 64, y: 52, r: 28, shade: '#388e3c' },
  { x: 112, y: 44, r: 22, shade: '#43a047' },
  { x: 315, y: 54, r: 26, shade: '#2e7d32' },
  { x: 785, y: 58, r: 30, shade: '#388e3c' },
  { x: 848, y: 66, r: 24, shade: '#43a047' },
  { x: 912, y: 112, r: 26, shade: '#2e7d32' },
  { x: 58, y: 538, r: 30, shade: '#2e7d32' },
  { x: 114, y: 560, r: 22, shade: '#43a047' },
  { x: 330, y: 558, r: 25, shade: '#388e3c' },
  { x: 924, y: 542, r: 26, shade: '#388e3c' }
];

// Decorative wildflowers & picnic blanket accents (walkable/buildable purely decorative)
export const PARK_FLOWERS = [
  { x: 120, y: 245, color: '#f472b6' },
  { x: 145, y: 268, color: '#facc15' },
  { x: 295, y: 225, color: '#38bdf8' },
  { x: 332, y: 342, color: '#f472b6' },
  { x: 520, y: 74, color: '#facc15' },
  { x: 582, y: 265, color: '#fb7185' },
  { x: 760, y: 428, color: '#facc15' },
  { x: 640, y: 460, color: '#c084fc' }
];

// Overhead birthday streamer bunting cables draped across top corners & cake area
export const STREAMERS = [
  { x1: 18, y1: 12, x2: 330, y2: 18, sag: 28 },
  { x1: 350, y1: 14, x2: 680, y2: 14, sag: 24 },
  { x1: 695, y1: 16, x2: 945, y2: 26, sag: 30 },
  { x1: 740, y1: 155, x2: 950, y2: 188, sag: 22 }
];

export const CAKE_POSITION = { x: 845, y: 240 };

// Precompute segment lengths & total track length for exact distance parameterization.
export function buildTrackGeometry(waypoints = TRACK_WAYPOINTS) {
  const segments = [];
  let totalLength = 0;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    segments.push({
      a,
      b,
      dx,
      dy,
      length,
      startDist: totalLength,
      endDist: totalLength + length
    });
    totalLength += length;
  }

  return { segments, totalLength, waypoints };
}

export const TRACK_GEOMETRY = buildTrackGeometry(TRACK_WAYPOINTS);

export function getPointAtDistance(dist, geometry = TRACK_GEOMETRY) {
  const clamped = Math.max(0, Math.min(dist, geometry.totalLength));
  for (const seg of geometry.segments) {
    if (clamped <= seg.endDist || seg === geometry.segments[geometry.segments.length - 1]) {
      const t = seg.length === 0 ? 0 : (clamped - seg.startDist) / seg.length;
      return {
        x: seg.a.x + seg.dx * t,
        y: seg.a.y + seg.dy * t,
        angle: Math.atan2(seg.dy, seg.dx)
      };
    }
  }
  const last = geometry.waypoints[geometry.waypoints.length - 1];
  return { x: last.x, y: last.y, angle: 0 };
}

// Shortest distance from point (px, py) to the polyline track + nearest track distance along the path.
export function getNearestTrackPoint(px, py, geometry = TRACK_GEOMETRY) {
  let bestDistSq = Infinity;
  let bestPoint = { x: 0, y: 0, trackDistance: 0, angle: 0 };

  for (const seg of geometry.segments) {
    const lenSq = seg.length * seg.length;
    let t = 0;
    if (lenSq > 0) {
      t = ((px - seg.a.x) * seg.dx + (py - seg.a.y) * seg.dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
    }
    const cx = seg.a.x + seg.dx * t;
    const cy = seg.a.y + seg.dy * t;
    const dSq = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestPoint = {
        x: cx,
        y: cy,
        trackDistance: seg.startDist + seg.length * t,
        angle: Math.atan2(seg.dy, seg.dx)
      };
    }
  }

  return { ...bestPoint, distance: Math.sqrt(bestDistSq) };
}

// Checks whether a tower can be placed at (x, y) without overlapping the path, trees, cake, or existing towers.
export function canPlaceTowerAt(x, y, existingTowers) {
  const margin = 24;
  if (x < margin || x > MAP_WIDTH - margin || y < margin || y > MAP_HEIGHT - margin) {
    return false;
  }

  // Must stay off the track
  const nearest = getNearestTrackPoint(x, y);
  if (nearest.distance < TRACK_WIDTH * 0.5 + TOWER_FOOTPRINT * 0.78) {
    return false;
  }

  // Must stay off the Birthday Cake
  const cakeDist = Math.hypot(x - CAKE_POSITION.x, y - CAKE_POSITION.y);
  if (cakeDist < 54) {
    return false;
  }

  // Must stay off park trees
  for (const tree of PARK_TREES) {
    if (Math.hypot(x - tree.x, y - tree.y) < tree.r + TOWER_FOOTPRINT * 0.6) {
      return false;
    }
  }

  // Must not overlap existing towers
  for (const t of existingTowers) {
    if (Math.hypot(x - t.x, y - t.y) < TOWER_FOOTPRINT * 1.85) {
      return false;
    }
  }

  return true;
}
