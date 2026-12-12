import { FRIENDS_BY_ID } from '../data/friends.js';
import { TARGET_MODES } from '../engine/targeting.js';
import { spriteRegistry } from '../render/spriteRenderer.js';

export class InspectorUI {
  constructor(containerEl, engine, onChanged) {
    this.container = containerEl;
    this.engine = engine;
    this.onChanged = onChanged;
  }

  render() {
    const tower = this.engine.towers.find((t) => t.id === this.engine.selectedTowerId);
    const shopDef = this.engine.selectedShopId ? FRIENDS_BY_ID[this.engine.selectedShopId] : null;

    if (shopDef) {
      const freeCount = this.engine.freeTokens[shopDef.id] || 0;
      const spriteUrl = spriteRegistry.getDataUrl(shopDef.id);
      this.container.innerHTML = `
        <div class="inspector-card placing-hint">
          <div class="inspector-head">
            <img class="inspector-avatar" src="${spriteUrl}" alt="${shopDef.name}" />
            <div>
              <div class="inspector-name">${shopDef.name}</div>
              <div class="inspector-role">${shopDef.title}</div>
            </div>
          </div>
          <p class="inspector-bio">${shopDef.bio}</p>
          <div class="inspector-footer">
            <span class="hint-chip">${freeCount > 0 ? '✨ Click grass to place FREE!' : `Click grass to place ($${shopDef.cost})`}</span>
            <button type="button" class="btn-small btn-cancel" id="btnCancelPlace">Cancel</button>
          </div>
        </div>
      `;
      const cancelBtn = this.container.querySelector('#btnCancelPlace');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          this.engine.selectedShopId = null;
          this.onChanged();
        });
      }
      return;
    }

    if (!tower) {
      this.container.innerHTML = `
        <div class="inspector-empty">
          <div class="inspector-empty-title">🎉 Party Tip</div>
          <p>Click any unlocked friend above to place them on the grass! Click a placed friend to change targeting or check pops.</p>
        </div>
      `;
      return;
    }

    const def = tower.def;
    const spriteUrl = spriteRegistry.getDataUrl(def.id);
    const refund = tower.wasFree ? Math.round(def.cost * 0.5) : Math.round(def.cost * 0.75);
    const isSupport = def.attackType === 'farm' || def.attackType === 'roadblock' || def.attackType === 'glue_trap';

    const targetBtns = isSupport
      ? ''
      : `
        <div class="target-row">
          <span class="target-label">Target:</span>
          <div class="target-pills">
            ${TARGET_MODES.map(
              (m) =>
                `<button type="button" class="target-btn ${tower.targetMode === m ? 'active' : ''}" data-mode="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`
            ).join('')}
          </div>
        </div>
      `;

    const statLabel =
      def.attackType === 'farm'
        ? `🌸 Cash Grown: <strong>$${tower.cashGenerated}</strong>`
        : `🎈 Pops: <strong>${tower.pops}</strong>`;

    this.container.innerHTML = `
      <div class="inspector-card">
        <div class="inspector-head">
          <img class="inspector-avatar" src="${spriteUrl}" alt="${def.name}" />
          <div class="inspector-meta">
            <div class="inspector-name">${def.name}</div>
            <div class="inspector-role">${def.title}</div>
            <div class="inspector-pops">${statLabel}</div>
          </div>
        </div>
        <p class="inspector-bio">${def.bio}</p>
        ${targetBtns}
        <div class="inspector-footer">
          <button type="button" class="btn-small btn-sell" id="btnSellTower">Sell (+$${refund})</button>
          <button type="button" class="btn-small btn-cancel" id="btnCloseInspect">Done</button>
        </div>
      </div>
    `;

    this.container.querySelectorAll('.target-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        tower.targetMode = btn.dataset.mode;
        this.onChanged();
      });
    });

    const sellBtn = this.container.querySelector('#btnSellTower');
    if (sellBtn) {
      sellBtn.addEventListener('click', () => {
        this.engine.sellTower(tower.id);
        this.onChanged();
      });
    }

    const closeBtn = this.container.querySelector('#btnCloseInspect');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.engine.selectedTowerId = null;
        this.onChanged();
      });
    }
  }
}
