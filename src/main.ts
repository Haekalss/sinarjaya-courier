import { BandungCourierEngine } from './game/engine';
import { hydrateSaveFromIndexedDb, loadSaveData, persistSaveData, resetSaveData } from './game/save';
import type { HudSnapshot } from './types';
import { BandungHudController } from './ui/hud';

function bootstrap(): void {
  const mount = document.getElementById('canvas-mount');
  const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement | null;
  if (!mount || !minimapCanvas) return;

  let save = loadSaveData();
  let engine: BandungCourierEngine | null = null;
  let returnModeAfterModal: HudSnapshot['mode'] = 'title';
  let lastSnapshot: HudSnapshot | null = null;

  const hud = new BandungHudController({
    onMenuPlay() {
      if (!engine) return;
      engine.audio.unlock();
      if (!engine.save.profile.configured) {
        engine.setMode('setup');
        hud.syncSaveUI(engine.save);
        hud.syncScreens('setup', engine.save);
      } else {
        returnModeAfterModal = 'playing';
        engine.startNewShift();
        hud.syncScreens('playing', engine.save);
        hud.syncSaveUI(engine.save);
      }
    },
    onMenuNewProfile() {
      if (!engine) return;
      const fresh = resetSaveData();
      save = fresh;
      engine.replaceSave(fresh);
      engine.setMode('setup');
      hud.syncSaveUI(fresh);
      hud.syncScreens('setup', fresh);
    },
    onSetupConfirm() {
      if (!engine) return;
      returnModeAfterModal = 'playing';
      engine.completeFirstTimeSetup();
      hud.syncScreens(engine.mode, engine.save);
      hud.syncSaveUI(engine.save);
    },
    onSetupBack() {
      if (!engine) return;
      engine.setMode('title');
      hud.syncSaveUI(engine.save);
      hud.syncScreens('title', engine.save);
    },
    onIntroNext() {
      if (!engine) return;
      returnModeAfterModal = 'playing';
      engine.advanceIntroBeat();
      hud.syncScreens(engine.mode, engine.save);
      hud.syncSaveUI(engine.save);
    },
    onIntroSkip() {
      if (!engine) return;
      returnModeAfterModal = 'playing';
      engine.skipIntroCutscene();
      hud.syncScreens('playing', engine.save);
      hud.syncSaveUI(engine.save);
    },
    onReplayIntro() {
      if (!engine) return;
      engine.startIntroCutscene();
      hud.syncScreens('intro', engine.save);
    },
    onOpenNotebook() {
      engine?.tryOpenHomeBook();
    },
    onResumeGame() {
      if (!engine) return;
      const nextMode = returnModeAfterModal === 'title' ? 'title' : 'playing';
      engine.setMode(nextMode);
      hud.syncScreens(nextMode, engine.save);
    },
    onPauseToggle() {
      if (!engine) return;
      if (engine.mode === 'paused') {
        const nextMode = returnModeAfterModal === 'title' ? 'title' : 'playing';
        engine.setMode(nextMode);
        hud.syncScreens(nextMode, engine.save);
      } else if (engine.mode === 'playing' || engine.mode === 'title') {
        returnModeAfterModal = engine.mode;
        engine.setMode('paused');
        hud.syncScreens('paused', engine.save, returnModeAfterModal === 'title');
      }
    },
    onEndShift() {
      engine?.finishShiftNow();
    },
    onNextDay() {
      if (!engine) return;
      engine.advanceNextDay();
      hud.syncScreens('playing', engine.save);
      hud.syncSaveUI(engine.save);
    },
    onReturnToTitle() {
      if (!engine) return;
      engine.setMode('title');
      hud.syncSaveUI(engine.save);
      hud.syncScreens('title', engine.save);
    },
    onInteractFacility() {
      engine?.interactNearbyFacility();
    },
    onCloseFacility() {
      if (!engine) return;
      engine.setMode('playing');
      hud.syncScreens('playing', engine.save);
    },
    onCloseHome() {
      if (!engine) return;
      engine.setMode('playing');
      hud.syncScreens('playing', engine.save);
    },
    onPayRent(amount) {
      if (!engine) return;
      if (engine.payRentInstallment(amount)) {
        hud.syncSaveUI(engine.save);
        hud.renderHomeBook(engine.save, engine.isAtKontrakan());
      }
    },
    onPayDebt(amount) {
      if (!engine) return;
      const twist = engine.payDebtInstallment(amount);
      hud.syncSaveUI(engine.save);
      if (twist) {
        hud.showPlotTwist(twist, engine.save);
        hud.syncScreens('twist', engine.save);
      } else {
        hud.renderHomeBook(engine.save, engine.isAtKontrakan());
      }
    },
    onSleepHome() {
      engine?.sleepAtKontrakan();
    },
    onResolveTwist(twist, accept) {
      if (!engine) return;
      engine.resolvePlotTwist(twist, accept);
      hud.syncSaveUI(engine.save);
    },
    onStartSpbuRefuel(mode, useKasbon) {
      if (!engine) return;
      if (engine.startSpbuRefuel(mode, useKasbon)) {
        hud.syncScreens('playing', engine.save);
        hud.syncSaveUI(engine.save);
      }
    },
    onBuyEceranFuel(useKasbon) {
      if (!engine) return;
      if (engine.buyEceranFuel(useKasbon)) {
        hud.syncScreens('playing', engine.save);
        hud.syncSaveUI(engine.save);
      }
    },
    onBuyFoodOrCoffee(kind, useKasbon) {
      if (!engine) return;
      if (engine.buyFoodOrCoffee(kind, useKasbon)) {
        hud.syncScreens('playing', engine.save);
        hud.syncSaveUI(engine.save);
      }
    },
    onBuyVendorDish(facility, useKasbon) {
      if (!engine) return;
      if (engine.buyScheduledVendorDish(facility, useKasbon)) {
        hud.syncScreens('playing', engine.save);
        hud.syncSaveUI(engine.save);
      }
    },
    onGetWarkopIntel() {
      return engine ? engine.generateWarkopStreetIntel() : 'Jalanan kota sedang lengang.';
    },
    onCloseBengkel() {
      if (!engine) return;
      const target =
        returnModeAfterModal === 'recap' || returnModeAfterModal === 'title'
          ? returnModeAfterModal
          : 'playing';
      engine.setMode(target);
      hud.syncSaveUI(engine.save);
      hud.syncScreens(target, engine.save);
    },
    onServiceMotor(tier, useKasbon) {
      if (!engine) return;
      if (engine.serviceMotorAtBengkel(tier, useKasbon)) {
        hud.syncSaveUI(engine.save);
        hud.renderBengkel(engine.save);
      }
    },
    onBuyUpgrade(key) {
      if (!engine) return;
      if (engine.buyUpgrade(key)) {
        hud.syncSaveUI(engine.save);
        hud.renderBengkel(engine.save);
      }
    },
    onTestExhaust(level) {
      engine?.testExhaustSound(level);
    },
    onRenderFullMap(canvas) {
      engine?.renderFullCityMap(canvas);
    },
    onBuyOrEquipBike(model) {
      if (!engine) return;
      if (engine.buyOrEquipBikeAtBengkel(model)) {
        hud.syncSaveUI(engine.save);
        hud.renderBengkel(engine.save);
      }
    },
    onRepaint(kind, hex) {
      if (!engine) return;
      if (engine.repaintAtBengkel(kind, hex)) {
        hud.syncSaveUI(engine.save);
        hud.renderBengkel(engine.save);
      }
    },
    onAcceptOffer() {
      engine?.acceptOrderOffer();
    },
    onRejectOffer() {
      engine?.rejectOrderOffer();
    },
    onRespondParkir(pay) {
      engine?.respondParkingPrompt(pay);
    },
    onToggleMute() {
      if (!engine) return;
      engine.audio.unlock();
      engine.applySettings({ muted: !engine.save.settings.muted });
      hud.syncSaveUI(engine.save);
    },
    onToggleCamera() {
      if (!engine) return;
      engine.toggleCameraMode();
      hud.syncSaveUI(engine.save);
    },
    onUpdateProfile(partial) {
      if (!engine) return;
      engine.updateProfile(partial);
      hud.syncSaveUI(engine.save);
    },
    onUpdateSettings(partial) {
      if (!engine) return;
      engine.applySettings(partial);
      hud.syncSaveUI(engine.save);
    },
    onSetClockHour(hour) {
      if (!engine) return;
      engine.setManualClockHour(hour);
      hud.syncSaveUI(engine.save);
    },
    onRestHome() {
      engine?.chooseRestHome();
    },
    onContinueOvertime() {
      if (!engine) return;
      engine.chooseOvertimeContinue();
      hud.syncScreens('playing', engine.save);
      hud.syncSaveUI(engine.save);
    },
    onResetSave() {
      if (!engine) return;
      const fresh = resetSaveData();
      save = fresh;
      engine.replaceSave(fresh);
      returnModeAfterModal = 'title';
      hud.syncSaveUI(fresh);
      hud.syncScreens('title', fresh);
    },
    onToggleMount() {
      engine?.toggleMount();
    },
    onHorn() {
      engine?.triggerHorn();
    },
    onTouchInput(key, pressed) {
      if (!engine) return;
      engine.audio.unlock();
      engine.input[key] = pressed;
    },
    onTouchAnalog(x, y) {
      if (!engine) return;
      if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05) engine.audio.unlock();
      engine.input.analogX = x;
      engine.input.analogY = y;
    },
  });

  try {
    engine = new BandungCourierEngine(mount, minimapCanvas, save, {
      onHudUpdate(snapshot) {
        lastSnapshot = snapshot;
        hud.updateHud(snapshot);
      },
      onDayRecap(summary) {
        if (!engine) return;
        hud.showRecap(summary);
        hud.syncSaveUI(engine.save);
        hud.syncScreens('recap', engine.save);
      },
      onBengkelTrigger() {
        if (!engine) return;
        returnModeAfterModal = 'playing';
        hud.syncScreens('bengkel', engine.save);
      },
      onHomeTrigger() {
        if (!engine) return;
        const atHome = engine.isAtKontrakan();
        hud.renderHomeBook(engine.save, atHome);
        hud.syncScreens('home', engine.save, false, atHome);
      },
      onFacilityTrigger(facility) {
        if (!engine) return;
        hud.showFacilityModal(facility, engine.save);
        hud.syncScreens('facility', engine.save);
      },
      onPlotTwistTrigger(twist) {
        if (!engine) return;
        hud.showPlotTwist(twist, engine.save);
        hud.syncScreens('twist', engine.save);
      },
      onRestAdvisory() {
        if (!engine) return;
        hud.syncScreens('overtime', engine.save);
      },
      onIntroStateChange(active) {
        if (!engine) return;
        hud.syncScreens(active ? 'intro' : 'playing', engine.save);
        hud.syncSaveUI(engine.save);
      },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Gagal menginisialisasi WebGL renderer.';
    hud.showError(detail);
    return;
  }

  hud.syncSaveUI(save);
  hud.hideLoading();
  hud.syncScreens('title', save);

  // Lightweight inspection bridge for automated visual & overlap verification.
  (window as unknown as Record<string, unknown>).__TIRTA_QA__ = {
    getAudit: () => engine?.world.overlapAudit ?? null,
    getActiveVendors: () =>
      engine?.world.scheduledVendors
        .filter((v) => v.active)
        .map((v) => ({ id: v.spec.id, sign: v.spec.signText, shift: v.spec.shift })) ?? [],
    getConstructionStates: () =>
      engine?.world.constructionSites.map((s) => ({
        id: s.spec.id,
        name: s.spec.buildingName,
        district: s.spec.districtName,
        stage: s.stage,
        progress: Math.round(s.progress * 100),
      })) ?? [],
    advanceConstruction: (seconds: number) =>
      engine?.world.updateConstructionSites(seconds, performance.now() / 1000, 0, 0, 0) ?? null,
    getVehicleOverlaps: () => engine?.getVehicleOverlapCount() ?? -1,
    getTrafficLights: () => engine?.getTrafficLightStates() ?? [],
    getPedHealth: () => engine?.getPedestrianHealth() ?? null,
    getJamHorns: () => engine?.getJamHornsTriggered() ?? 0,
    getUpgrades: () => engine?.save.upgrades ?? null,
    grantCashAndBuyUpgrade: (key: 'mesin' | 'knalpot' | 'helm' | 'ban' | 'suspensi' | 'tas') => {
      if (!engine) return false;
      engine.save.cash = Math.max(engine.save.cash, 250000);
      const ok = engine.buyUpgrade(key);
      hud.syncSaveUI(engine.save);
      return ok;
    },
    openBengkelForQA: () => {
      if (!engine) return;
      returnModeAfterModal = 'playing';
      engine.save.cash = Math.max(engine.save.cash, 250000);
      engine.setMode('bengkel');
      hud.syncScreens('bengkel', engine.save);
    },
    openFullMap: () => hud.openFullMap(),
    forceJam: (corridorIdx = 2) => engine?.forceTrafficJamForInspection(corridorIdx) ?? null,
    spawnAndAcceptOrder: () => engine?.spawnAndAcceptOrderForInspection() ?? null,
    getGpsNav: () => engine?.getLastGpsNavigation() ?? null,
    setVitals: (fuel: number, durability: number) => engine?.setVitalsForInspection(fuel, durability),
    getPushReason: () => engine?.getPushReason() ?? 'none',
    teleport: (gx: number, gz: number, yaw = 0) => engine?.teleportForInspection(gx, gz, yaw),
    setHour: (h: number) => engine?.setManualClockHour(h),
    getMode: () => engine?.mode ?? null,
    getNearbyFacility: () => lastSnapshot?.nearbyFacility?.name ?? null,
    getAudioDebug: () => engine?.audio.getMusicDebugState() ?? null,
    getIntroState: () => lastSnapshot?.introBeat ?? null,
    setCameraMode: (cam: 'iso' | 'fpv') => {
      if (!engine) return;
      engine.applySettings({ cameraMode: cam });
      hud.syncSaveUI(engine.save);
    },
    triggerOfferForQA: () => {
      if (!engine) return;
      engine.applySettings({ showTouchControls: true });
      hud.syncSaveUI(engine.save);
    },
  };

  // Unlock full-game BGM on the very first user click or key press anywhere in the app.
  const unlockAudioOnce = () => {
    engine?.audio.unlock();
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { once: true });
  window.addEventListener('keydown', unlockAudioOnce, { once: true });

  // Hydrate from IndexedDB asynchronously if available.
  void hydrateSaveFromIndexedDb().then((idbSave) => {
    if (!idbSave || !engine || engine.mode !== 'title') return;
    if (!save.profile.configured && idbSave.profile.configured) {
      save = idbSave;
      engine.replaceSave(idbSave);
      persistSaveData(idbSave);
    }
    hud.syncSaveUI(engine.save);
  });

  const setKeyState = (code: string, down: boolean) => {
    if (!engine) return;
    if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = down;
    if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = down;
    if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = down;
    if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = down;
    if (code === 'Space') engine.input.drift = down;
  };

  window.addEventListener('keydown', (e) => {
    if (!engine) return;

    const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      if (e.code === 'Escape') (document.activeElement as HTMLElement).blur();
      return;
    }

    if (engine.mode === 'intro') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        engine.advanceIntroBeat();
        hud.syncScreens(engine.mode, engine.save);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        engine.skipIntroCutscene();
        hud.syncScreens('playing', engine.save);
      }
      return;
    }

    if (e.code === 'Escape') {
      if (hud.isFullMapOpen()) {
        e.preventDefault();
        hud.closeFullMap();
      } else if (hud.isHowtoOpen()) {
        e.preventDefault();
        hud.closeHowto();
      } else if (engine.mode === 'setup') {
        e.preventDefault();
        engine.setMode('title');
        hud.syncScreens('title', engine.save);
      } else if (engine.mode === 'home' || engine.mode === 'facility') {
        e.preventDefault();
        engine.setMode('playing');
        hud.syncScreens('playing', engine.save);
      } else if (engine.mode === 'bengkel') {
        e.preventDefault();
        const target =
          returnModeAfterModal === 'recap' || returnModeAfterModal === 'title'
            ? returnModeAfterModal
            : 'playing';
        engine.setMode(target);
        hud.syncSaveUI(engine.save);
        hud.syncScreens(target, engine.save);
      } else if (engine.mode === 'paused') {
        e.preventDefault();
        const target = returnModeAfterModal === 'title' ? 'title' : 'playing';
        engine.setMode(target);
        hud.syncScreens(target, engine.save);
      } else if (engine.mode === 'playing') {
        e.preventDefault();
        returnModeAfterModal = 'playing';
        engine.setMode('paused');
        hud.syncScreens('paused', engine.save);
      }
      return;
    }

    if (engine.mode !== 'playing') return;

    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    setKeyState(e.code, true);

    if (!e.repeat) {
      if (e.code === 'KeyF') {
        engine.toggleMount();
      } else if (e.code === 'KeyV') {
        engine.toggleCameraMode();
        hud.syncSaveUI(engine.save);
      } else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engine.triggerHorn();
      } else if (e.code === 'KeyB') {
        engine.tryOpenBengkelFromWorld();
      } else if (e.code === 'KeyH' || e.code === 'KeyC') {
        engine.tryOpenHomeBook();
      } else if (e.code === 'KeyM') {
        hud.toggleFullMap();
      } else if (e.code === 'KeyG') {
        engine.interactNearbyFacility();
      } else if (e.code === 'KeyY') {
        if (lastSnapshot?.parkingPrompt) {
          engine.respondParkingPrompt(true);
        } else if (lastSnapshot?.pendingOffer) {
          engine.acceptOrderOffer();
        }
      } else if (e.code === 'KeyN') {
        if (lastSnapshot?.parkingPrompt) {
          engine.respondParkingPrompt(false);
        } else if (lastSnapshot?.pendingOffer) {
          engine.rejectOrderOffer();
        }
      } else if (e.code === 'KeyP') {
        returnModeAfterModal = 'playing';
        engine.setMode('paused');
        hud.syncScreens('paused', engine.save);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    setKeyState(e.code, false);
  });

  window.addEventListener('blur', () => {
    if (!engine) return;
    engine.input.up = false;
    engine.input.down = false;
    engine.input.left = false;
    engine.input.right = false;
    engine.input.drift = false;
    engine.input.analogX = 0;
    engine.input.analogY = 0;
  });

  window.addEventListener('resize', () => {
    if (!engine) return;
    hud.syncSaveUI(engine.save);
  });
}

bootstrap();
