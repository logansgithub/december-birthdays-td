import { FRIENDS } from '../data/friends.js';
import { spriteRegistry } from '../render/spriteRenderer.js';

export class SidebarUI {
  constructor(containerEl, engine, onSelectFriend) {
    this.container = containerEl;
    this.engine = engine;
    this.onSelectFriend = onSelectFriend;
  }

  render() {
    const unlocked = this.engine.unlockedFriends;
    const freeTokens = this.engine.freeTokens;
    const selectedId = this.engine.selectedShopId;
    const infCash = this.engine.godMode.enabled && this.engine.godMode.infiniteCash;

    this.container.innerHTML = '';

    for (const f of FRIENDS) {
      const isUnlocked = unlocked.has(f.id);
      const freeCount = freeTokens[f.id] || 0;
      const canAfford = this.engine.canAffordFriend(f.id);
      const isSelected = selectedId === f.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = [
        'shop-card',
        isUnlocked ? 'unlocked' : 'locked',
        isSelected ? 'selected' : '',
        isUnlocked && !canAfford ? 'cant-afford' : '',
        freeCount > 0 ? 'has-free' : ''
      ]
        .filter(Boolean)
        .join(' ');
      btn.dataset.friendId = f.id;
      btn.title = isUnlocked
        ? `${f.name} — ${f.title}\n${f.bio}`
        : `Unlocks in Level ${f.unlockLevel}`;

      const spriteUrl = spriteRegistry.getDataUrl(f.id);

      let priceBadge = '';
      if (!isUnlocked) {
        priceBadge = `<span class="lock-pill">🔒 LVL ${f.unlockLevel}</span>`;
      } else if (freeCount > 0) {
        priceBadge = `<span class="free-pill">FREE (${freeCount})!</span>`;
      } else if (infCash) {
        priceBadge = `<span class="price-pill">$0 ∞</span>`;
      } else {
        priceBadge = `<span class="price-pill">$${this.engine.getTowerCost(f.id)}</span>`;
      }

      btn.innerHTML = `
        ${f.isBirthdayStar ? '<span class="star-badge" title="Birthday Star!">★</span>' : ''}
        <div class="shop-avatar-wrap" style="--accent:${f.accent}">
          <img class="shop-avatar" src="${spriteUrl}" alt="${f.name}" />
        </div>
        <div class="shop-name">${f.name}</div>
        ${priceBadge}
      `;

      if (isUnlocked) {
        btn.addEventListener('click', () => this.onSelectFriend(f.id));
      } else {
        btn.disabled = true;
      }

      this.container.appendChild(btn);
    }
  }
}
