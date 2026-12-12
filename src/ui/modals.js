import { spriteRegistry } from '../render/spriteRenderer.js';
import { STARTING_FRIENDS } from '../data/levels.js';
import { FRIENDS_BY_ID } from '../data/friends.js';
import { DIFFICULTIES } from '../data/difficulties.js';

export class ModalsUI {
  constructor(els, engine, callbacks) {
    this.els = els;
    this.engine = engine;
    this.callbacks = callbacks;
    this._bindEvents();
  }

  renderTitleHeroes() {
    const wrap = this.els.titleModal.querySelector('#titleHeroes');
    if (!wrap) return;
    wrap.innerHTML = STARTING_FRIENDS.map((id) => {
      const f = FRIENDS_BY_ID[id];
      const url = spriteRegistry.getDataUrl(id);
      return `
        <div class="hero-card" style="--accent:${f.accent}">
          <img src="${url}" alt="${f.name}" />
          <div class="hero-name">${f.name}</div>
          <div class="hero-role">${f.title.replace('Birthday Star • ', '')}</div>
        </div>
      `;
    }).join('');
  }

  renderDifficultyPicker() {
    const grid = this.els.titleModal.querySelector('#difficultyButtons');
    const descEl = this.els.titleModal.querySelector('#difficultyDesc');
    if (!grid) return;

    const current = this.engine.difficulty;
    grid.innerHTML = DIFFICULTIES.map(
      (d) => `
        <button type="button" class="diff-btn ${d.id === current.id ? 'active' : ''}" data-diff="${d.id}" style="--diff-color:${d.color}">
          <span class="diff-icon">${d.icon}</span>
          <strong class="diff-name">${d.name}</strong>
          <small class="diff-tag">${d.tag}</small>
        </button>
      `
    ).join('');

    if (descEl) {
      descEl.textContent = `${current.icon} ${current.name}: ${current.desc}`;
    }

    grid.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setDifficulty(btn.dataset.diff);
        this.renderDifficultyPicker();
      });
    });
  }

  showTitle() {
    this.renderTitleHeroes();
    this.renderDifficultyPicker();
    this.els.titleModal.classList.remove('hidden');
    this.els.unlockModal.classList.add('hidden');
    this.els.victoryModal.classList.add('hidden');
    this.els.gameoverModal.classList.add('hidden');
  }

  hideTitle() {
    this.els.titleModal.classList.add('hidden');
  }

  showUnlock(friendsList, heading) {
    this.els.unlockModal.querySelector('#unlockHeading').textContent = heading || 'New Friend Joined the Party!';
    const grid = this.els.unlockModal.querySelector('#unlockCards');
    grid.innerHTML = friendsList
      .map((f) => {
        const url = spriteRegistry.getDataUrl(f.id);
        return `
          <div class="unlock-card" style="--accent:${f.accent}">
            <span class="unlock-free-tag">+1 FREE PLACEMENT!</span>
            <img src="${url}" alt="${f.name}" />
            <div class="unlock-name">${f.name}</div>
            <div class="unlock-role">${f.title}</div>
            <p class="unlock-bio">${f.bio}</p>
          </div>
        `;
      })
      .join('');
    this.els.unlockModal.classList.remove('hidden');
  }

  showVictory() {
    const statsEl = this.els.victoryModal.querySelector('#victoryStats');
    // Aggregate pops by friend type
    const popsByFriend = {};
    for (const t of this.engine.towers) {
      popsByFriend[t.def.id] = (popsByFriend[t.def.id] || 0) + t.pops;
    }
    const topFriends = Object.entries(popsByFriend)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const mvpHtml = topFriends.length
      ? topFriends
          .map(([id, pops], i) => {
            const f = FRIENDS_BY_ID[id];
            return `<div class="mvp-row"><span>${['🥇', '🥈', '🥉'][i]} ${f.name}</span><strong>${pops.toLocaleString()} pops</strong></div>`;
          })
          .join('')
      : '<div class="mvp-row"><span>🎉 Party Crew</span><strong>Victory!</strong></div>';

    const diff = this.engine.difficulty;
    statsEl.innerHTML = `
      <div class="victory-diff-pill" style="--diff-color:${diff.color}">
        Conquered on ${diff.icon} ${diff.name} (${diff.tag})!
      </div>
      <div class="stat-grid">
        <div class="stat-box"><span>Total Balloons Popped</span><strong>${this.engine.totalPops.toLocaleString()}</strong></div>
        <div class="stat-box"><span>Friends Placed</span><strong>${this.engine.totalTowersPlaced}</strong></div>
        <div class="stat-box"><span>Lives Remaining</span><strong>❤️ ${this.engine.lives}</strong></div>
      </div>
      <div class="mvp-list">
        <div class="mvp-title">🏆 Party MVPs</div>
        ${mvpHtml}
      </div>
    `;
    this.els.victoryModal.classList.remove('hidden');
  }

  showGameOver() {
    const msg = this.els.gameoverModal.querySelector('#gameoverMsg');
    if (msg) {
      msg.textContent = `The balloons reached the birthday cake on ${this.engine.currentLevel.name}!`;
    }
    this.els.gameoverModal.classList.remove('hidden');
  }

  _bindEvents() {
    this.els.titleModal.querySelector('#btnStartGame')?.addEventListener('click', () => {
      this.hideTitle();
      this.callbacks.onStartGame();
    });

    this.els.titleModal.querySelector('#btnTitleSettings')?.addEventListener('click', () => {
      this.callbacks.onOpenSettings();
    });

    this.els.unlockModal.querySelector('#btnUnlockOk')?.addEventListener('click', () => {
      this.els.unlockModal.classList.add('hidden');
    });

    this.els.victoryModal.querySelector('#btnPlayAgain')?.addEventListener('click', () => {
      this.els.victoryModal.classList.add('hidden');
      this.callbacks.onRestartGame();
    });

    this.els.victoryModal.querySelector('#btnChangeDiffVictory')?.addEventListener('click', () => {
      this.els.victoryModal.classList.add('hidden');
      this.callbacks.onChangeDifficulty();
    });

    this.els.gameoverModal.querySelector('#btnRetryLevel')?.addEventListener('click', () => {
      this.els.gameoverModal.classList.add('hidden');
      this.callbacks.onRetryLevel();
    });

    this.els.gameoverModal.querySelector('#btnRestartFromOver')?.addEventListener('click', () => {
      this.els.gameoverModal.classList.add('hidden');
      this.callbacks.onRestartGame();
    });

    this.els.gameoverModal.querySelector('#btnChangeDiffOver')?.addEventListener('click', () => {
      this.els.gameoverModal.classList.add('hidden');
      this.callbacks.onChangeDifficulty();
    });
  }
}
