import { FRIENDS } from '../data/friends.js';

// Loads all 12 illustrated friend sprites and runs a fast corner flood-fill
// white-background remover + tight crop so characters stand cleanly on the park grass!

class SpriteRegistry {
  constructor() {
    this.sprites = new Map(); // id -> { canvas, dataUrl, width, height }
    this.ready = false;
  }

  async loadAll(onProgress) {
    const tasks = FRIENDS.map(async (friend) => {
      try {
        const img = await this._loadImage(friend.spritePath);
        const processed = this._removeWhiteBackgroundAndCrop(img);
        this.sprites.set(friend.id, processed);
      } catch (err) {
        console.warn(`Sprite load fallback for ${friend.id}:`, err);
        const fallback = this._buildFallbackAvatar(friend);
        this.sprites.set(friend.id, fallback);
      }
      if (onProgress) onProgress(this.sprites.size, FRIENDS.length);
    });

    await Promise.all(tasks);
    this.ready = true;
  }

  get(friendId) {
    return this.sprites.get(friendId) || null;
  }

  getDataUrl(friendId) {
    const entry = this.sprites.get(friendId);
    return entry ? entry.dataUrl : '';
  }

  _loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = src;
    });
  }

  // Flood-fill from image border removing near-white background pixels while keeping interior whites (eyes/gi/shirts) intact!
  _removeWhiteBackgroundAndCrop(img) {
    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isNearWhite = (idx) => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const a = data[p + 3];
      if (a < 15) return true;
      // High brightness & low saturation = white background
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      return minC > 224 && maxC - minC < 26;
    };

    const enqueue = (x, y) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      if (isNearWhite(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      enqueue(x, 0);
      enqueue(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      enqueue(0, y);
      enqueue(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      data[idx * 4 + 3] = 0;

      if (x > 0) enqueue(x - 1, y);
      if (x < w - 1) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y < h - 1) enqueue(x, y + 1);
    }

    // Soft anti-aliased fringe cleanup on immediate neighbors of transparent background
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (data[p + 3] === 0) continue;
        const touchesBg =
          visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
        if (touchesBg) {
          const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
          if (lum > 205) {
            data[p + 3] = Math.round(data[p + 3] * Math.max(0, (242 - lum) / 42));
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Tight bounding-box crop with 4px breathing padding
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) {
      return { canvas, dataUrl: canvas.toDataURL('image/png'), width: w, height: h };
    }

    const pad = 4;
    const cw = Math.min(w, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h, maxY - minY + 1 + pad * 2);
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);

    const cropped = document.createElement('canvas');
    cropped.width = cw;
    cropped.height = ch;
    const cctx = cropped.getContext('2d');
    cctx.drawImage(canvas, sx, sy, cw, ch, 0, 0, cw, ch);

    return {
      canvas: cropped,
      dataUrl: cropped.toDataURL('image/png'),
      width: cw,
      height: ch
    };
  }

  _buildFallbackAvatar(friend) {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = friend.accent;
    ctx.beginPath();
    ctx.arc(48, 48, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(friend.name[0], 48, 50);
    return { canvas: c, dataUrl: c.toDataURL('image/png'), width: 96, height: 96 };
  }
}

export const spriteRegistry = new SpriteRegistry();
