import { soundEngine } from '../engine/audio.js';

// Settings Modal + Collapsible Developer God Mode Debug Drawer.

export class SettingsUI {
  constructor(modalEl, drawerEl, engine, onStateUpdated, onChangeDifficulty) {
    this.modalEl = modalEl;
    this.drawerEl = drawerEl;
    this.engine = engine;
    this.onStateUpdated = onStateUpdated;
    this.onChangeDifficulty = onChangeDifficulty;
    this.drawerCollapsed = false;
    this._bindEvents();
  }

  openSettings() {
    this.syncControls();
    this.modalEl.classList.remove('hidden');
  }

  closeSettings() {
    this.modalEl.classList.add('hidden');
  }

  syncControls() {
    const sfxSlider = this.modalEl.querySelector('#optSfxVolume');
    const musicChk = this.modalEl.querySelector('#optMusic');
    const autoChk = this.modalEl.querySelector('#optAutoStart');
    const rangeChk = this.modalEl.querySelector('#optShowRanges');
    const godChk = this.modalEl.querySelector('#optGodMode');

    if (sfxSlider) sfxSlider.value = String(Math.round(soundEngine.sfxVolume * 100));
    if (musicChk) musicChk.checked = soundEngine.musicEnabled;
    if (autoChk) autoChk.checked = this.engine.settings.autoStart;
    if (rangeChk) rangeChk.checked = this.engine.settings.alwaysShowRanges;
    if (godChk) godChk.checked = this.engine.godMode.enabled;

    this.renderGodDrawer();
  }

  renderGodDrawer() {
    const gm = this.engine.godMode;
    if (!gm.enabled) {
      this.drawerEl.classList.add('hidden');
      return;
    }
    this.drawerEl.classList.remove('hidden');
    this.drawerEl.classList.toggle('collapsed', this.drawerCollapsed);

    const chkInf = this.drawerEl.querySelector('#godInfCash');
    const chkInv = this.drawerEl.querySelector('#godInvincible');
    const chkDbg = this.drawerEl.querySelector('#godDebugOverlay');
    const btnCollapse = this.drawerEl.querySelector('#godCollapseBtn');

    if (chkInf) chkInf.checked = gm.infiniteCash;
    if (chkInv) chkInv.checked = gm.invincible;
    if (chkDbg) chkDbg.checked = gm.showDebugOverlay;
    if (btnCollapse) btnCollapse.textContent = this.drawerCollapsed ? '▲ Expand' : '▼ Minimize';
  }

  _bindEvents() {
    const closeBtn = this.modalEl.querySelector('#closeSettingsBtn');
    if (closeBtn) closeBtn.addEventListener('click', () => this.closeSettings());
    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.closeSettings();
    });

    this.modalEl.querySelector('#optSfxVolume')?.addEventListener('input', (e) => {
      soundEngine.setVolume(Number(e.target.value) / 100);
    });

    this.modalEl.querySelector('#optMusic')?.addEventListener('change', (e) => {
      soundEngine.setMusicEnabled(e.target.checked);
    });

    this.modalEl.querySelector('#optAutoStart')?.addEventListener('change', (e) => {
      this.engine.settings.autoStart = e.target.checked;
    });

    this.modalEl.querySelector('#optShowRanges')?.addEventListener('change', (e) => {
      this.engine.settings.alwaysShowRanges = e.target.checked;
    });

    this.modalEl.querySelector('#optGodMode')?.addEventListener('change', (e) => {
      this.engine.setGodModeEnabled(e.target.checked);
      this.renderGodDrawer();
      this.onStateUpdated();
    });

    this.modalEl.querySelector('#btnChangeDiffFromSettings')?.addEventListener('click', () => {
      this.closeSettings();
      if (this.onChangeDifficulty) this.onChangeDifficulty();
    });

    this.modalEl.querySelector('#btnRestartClean')?.addEventListener('click', () => {
      this.engine.setGodModeEnabled(false);
      this.engine.resetGame('prep');
      this.closeSettings();
      this.onStateUpdated();
    });

    // God Mode Drawer controls
    this.drawerEl.querySelector('#godCollapseBtn')?.addEventListener('click', () => {
      this.drawerCollapsed = !this.drawerCollapsed;
      this.renderGodDrawer();
    });

    this.drawerEl.querySelector('#godInfCash')?.addEventListener('change', (e) => {
      this.engine.godMode.infiniteCash = e.target.checked;
      this.onStateUpdated();
    });

    this.drawerEl.querySelector('#godInvincible')?.addEventListener('change', (e) => {
      this.engine.godMode.invincible = e.target.checked;
      this.onStateUpdated();
    });

    this.drawerEl.querySelector('#godDebugOverlay')?.addEventListener('change', (e) => {
      this.engine.godMode.showDebugOverlay = e.target.checked;
    });

    this.drawerEl.querySelector('#godAddCash')?.addEventListener('click', () => {
      this.engine.cash += 500;
      soundEngine.playCash();
      this.onStateUpdated();
    });

    this.drawerEl.querySelector('#godUnlockAll')?.addEventListener('click', () => {
      this.engine.godUnlockAllFriends();
      this.onStateUpdated();
    });

    this.drawerEl.querySelector('#godGrantFree')?.addEventListener('click', () => {
      this.engine.godGrantAllFreeTokens();
      this.onStateUpdated();
    });

    this.drawerEl.querySelector('#godClearBloons')?.addEventListener('click', () => {
      this.engine.godClearBloons();
      this.onStateUpdated();
    });

    this.drawerEl.querySelector('#godTriggerVictory')?.addEventListener('click', () => {
      this.engine.phase = 'victory';
      soundEngine.playVictory();
      if (this.engine.callbacks.onVictory) this.engine.callbacks.onVictory();
      this.onStateUpdated();
    });

    this.drawerEl.querySelectorAll('[data-jump-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.godJumpToLevel(Number(btn.dataset.jumpLevel));
        this.onStateUpdated();
      });
    });

    this.drawerEl.querySelectorAll('[data-spawn-bloon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.spawnBloon;
        const count = Number(btn.dataset.spawnCount || 1);
        this.engine.godSpawnTestBloons(type, count);
        this.onStateUpdated();
      });
    });
  }
}
