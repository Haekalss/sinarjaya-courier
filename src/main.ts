import { BandungCourierEngine } from './game/engine';
import { SinarjayaGamepadController } from './game/gamepad';
import {
  exportSaveCode,
  hydrateSaveFromIndexedDb,
  importSaveCode,
  loadSaveData,
  persistSaveData,
  resetSaveData,
} from './game/save';
import type {
  BikeModelId,
  HelmetStyleId,
  HudSnapshot,
  JacketStyleId,
  SaveData,
  UpgradeKey,
  UpgradeLevels,
} from './types';
import { BandungHudController } from './ui/hud';

function bootstrap(): void {
  const mount = document.getElementById('canvas-mount');
  const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement | null;
  if (!mount || !minimapCanvas) return;

  let save = loadSaveData();
  let engine: BandungCourierEngine | null = null;
  let returnModeAfterModal: HudSnapshot['mode'] = 'title';
  let lastSnapshot: HudSnapshot | null = null;

  // Auto-Landscape shell for Mobile & Tablet devices:
  // Keeps desktop & touchscreen laptops clean, while phones & tablets ALWAYS present a wide panoramic landscape stage!
  const applyAutoLandscapeLayout = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const minSide = Math.min(w, h);
    const maxSide = Math.max(w, h);
    const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const fine = Boolean(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
    const hasTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    const isMobileOrTablet =
      coarse ||
      (hasTouch && !fine && maxSide <= 1366) ||
      (minSide <= 920 && h > w) ||
      maxSide <= 960;

    const root = document.documentElement;
    root.classList.toggle('is-touch-device', isMobileOrTablet);
    root.classList.toggle('is-phone-compact', isMobileOrTablet && minSide <= 540);
    root.classList.toggle('is-tablet-landscape', isMobileOrTablet && minSide > 540);
    root.classList.toggle('is-auto-landscape', isMobileOrTablet && h > w);
  };

  // Attempt native fullscreen + landscape lock on supported Android/tablet browsers when user starts playing!
  const tryNativeLandscapeLock = (): void => {
    if (!document.documentElement.classList.contains('is-touch-device')) return;
    try {
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (!document.fullscreenElement) {
        const req = el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.();
        if (req && typeof (req as Promise<void>).catch === 'function') {
          (req as Promise<void>).catch(() => undefined);
        }
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      orient?.lock?.('landscape')?.catch?.(() => undefined);
    } catch {
      // Gracefully fall back to CSS auto-landscape rotation (e.g. iOS Safari).
    }
  };

  // Run BEFORE creating WebGLRenderer so initial canvas size is immediately wide landscape on mobile/tablet!
  applyAutoLandscapeLayout();

  const hud = new BandungHudController({
    onMenuPlay() {
      if (!engine) return;
      engine.audio.unlock();
      tryNativeLandscapeLock();
      if (!engine.save.profile.configured) {
        engine.setMode('setup');
        hud.syncSaveUI(engine.save);
        hud.syncScreens('setup', engine.save);
      } else {
        returnModeAfterModal = 'playing';
        engine.resumeOrStartShift();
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
        if (engine.mode === 'playing') engine.persistLiveSessionNow(true);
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
      engine.persistLiveSessionNow(true);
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
      hud.syncScreens(engine.mode, engine.save);
    },
    onStartStoryQuest(questId) {
      if (!engine) return;
      if (engine.startStoryQuest(questId)) {
        hud.syncSaveUI(engine.save);
        hud.syncScreens('playing', engine.save);
      }
    },
    onMarkStoryRead() {
      if (!engine) return;
      engine.markStoryInboxRead();
      hud.renderHomeBook(engine.save, engine.isAtKontrakan());
    },
    onResolveDilemma(choice) {
      if (!engine) return;
      engine.resolveRoadDilemma(choice);
      hud.syncSaveUI(engine.save);
      hud.syncScreens('playing', engine.save);
    },
    onSelectEnding(choice) {
      if (!engine) return;
      if (engine.selectStoryEnding(choice)) {
        hud.syncSaveUI(engine.save);
        hud.renderHomeBook(engine.save, engine.isAtKontrakan());
      }
    },
    onCutsceneNext() {
      if (!engine) return;
      engine.advanceCutsceneBeat();
      hud.syncScreens(engine.mode, engine.save);
      hud.syncSaveUI(engine.save);
    },
    onCutsceneSkip() {
      if (!engine) return;
      engine.skipCutscene();
      hud.syncScreens(engine.mode, engine.save);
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
    onBuyMaterialKit(kind, useKasbon) {
      if (!engine) return;
      if (engine.buyMaterialToolKit(kind, useKasbon)) {
        hud.syncScreens('playing', engine.save);
        hud.syncSaveUI(engine.save);
      }
    },
    onBuyClinicVitamin(useKasbon) {
      if (!engine) return;
      if (engine.buyClinicVitamin(useKasbon)) {
        hud.syncScreens('playing', engine.save);
        hud.syncSaveUI(engine.save);
      }
    },
    onRequestTerminalOrder() {
      if (!engine) return;
      engine.requestTerminalOrder();
      hud.syncScreens('playing', engine.save);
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
    onBuyOrEquipHelmetStyle(style) {
      if (!engine) return;
      if (engine.buyOrEquipHelmetStyle(style)) {
        hud.syncSaveUI(engine.save);
        hud.renderBengkel(engine.save);
      }
    },
    onBuyOrEquipJacketStyle(style) {
      if (!engine) return;
      if (engine.buyOrEquipJacketStyle(style)) {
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
    onExportSave() {
      if (!engine) return '';
      return exportSaveCode(engine.save);
    },
    onImportSave(rawCode) {
      if (!engine) return { ok: false, message: 'Engine belum siap.' };
      const res = importSaveCode(rawCode);
      if (!res.ok) {
        return { ok: false, message: res.error };
      }
      save = res.data;
      persistSaveData(save);
      engine.replaceSave(save);
      returnModeAfterModal = 'title';
      hud.syncSaveUI(save);
      hud.syncScreens('title', save);
      engine.showBanner(`Save profil "${save.profile.name}" berhasil dimuat!`, 'success', 3.6);
      return { ok: true, message: `Profil "${save.profile.name}" berhasil dimuat!` };
    },
    onPinFacilityType(type) {
      if (!engine) return null;
      const pin = engine.setManualGpsPinByFacilityType(type);
      return pin?.label ?? null;
    },
    onPinMapUv(u, v) {
      if (!engine) return '';
      return engine.setManualGpsPinFromMapUv(u, v).label;
    },
    onClearMapPin() {
      engine?.clearManualGpsPin();
    },
    onGetManualPinLabel() {
      return engine?.getManualGpsPin()?.label ?? null;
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
    onTouchAnalog(x, y, directIso, brake) {
      if (!engine) return;
      if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05 || brake > 0.05) engine.audio.unlock();
      engine.input.analogX = x;
      engine.input.analogY = y;
      engine.input.analogDirectIso = directIso;
      engine.input.analogBrake = brake;
    },
    onControlModeSwitched(mode) {
      if (!engine) return;
      const msg =
        mode === 'pedal'
          ? 'Mode Pedal Balap aktif: geser setir kiri + pedal GAS & REM kanan.'
          : 'Mode Joystick 360° aktif: arahkan jempol kiri ke arah jalan.';
      engine.showBanner(msg, 'neutral', 2.8);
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
      onDilemmaTrigger(dilemma) {
        if (!engine) return;
        hud.showDilemma(dilemma);
        hud.syncScreens('dilemma', engine.save);
      },
      onCutsceneStateChange(view) {
        if (!engine) return;
        hud.showCutsceneBeat(view, engine.save.profile);
        hud.syncScreens(engine.mode, engine.save);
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
      onContextLost(lost) {
        if (!engine) return;
        if (lost) {
          hud.showError('Konteks 3D WebGL terputus oleh sistem. Menunggu pemulihan otomatis atau muat ulang halaman.');
        } else {
          const errEl = document.getElementById('error-screen');
          if (errEl) errEl.hidden = true;
          hud.syncScreens(engine.mode, engine.save);
        }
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
    getTelemetry: () => engine?.getTechnicalTelemetry() ?? null,
    setWeather: (phase: SaveData['settings']['fixedWeather']) => engine?.applySettings({ fixedWeather: phase }),
    setCamera: (mode: 'iso' | 'fpv') => engine?.applySettings({ cameraMode: mode }),
    startPlay: () => {
      if (!engine) return;
      engine.save.profile.configured = true;
      engine.save.introSeen = true;
      engine.startNewShift();
      hud.syncScreens('playing', engine.save);
      hud.syncSaveUI(engine.save);
    },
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
    getAtmosphereStats: () => engine?.getAtmosphereStats() ?? null,
    getSpbuFlowDebug: () => engine?.getSpbuFlowDebug() ?? null,
    getRoadworkState: () => engine?.getRoadworkState() ?? null,
    advanceRoadwork: (seconds: number) => engine?.advanceRoadworkForInspection(seconds) ?? null,
    getWeatherDebug: () => engine?.getWeatherDebug() ?? null,
    rollRandomWeather: (forceMode?: 'clear' | 'drizzle' | 'heavy') =>
      engine?.rollRandomWeatherForInspection(forceMode) ?? null,
    stageAngkotAtHalte: (halteId = 'halte_alun') =>
      engine?.stageAngkotAtHalteForInspection(halteId) ?? false,
    setDayIndex: (dayIndex: number) => {
      if (!engine) return;
      engine.save.dayIndex = ((dayIndex % 7) + 7) % 7;
      hud.syncSaveUI(engine.save);
    },
    getJamHorns: () => engine?.getJamHornsTriggered() ?? 0,
    getUpgrades: () => engine?.save.upgrades ?? null,
    grantCashAndBuyUpgrade: (key: UpgradeKey) => {
      if (!engine) return false;
      engine.save.cash = Math.max(engine.save.cash, 500000);
      const ok = engine.buyUpgrade(key);
      hud.syncSaveUI(engine.save);
      return ok;
    },
    openBengkelForQA: (tab?: 'upgrades' | 'garage' | 'apparel') => {
      if (!engine) return;
      returnModeAfterModal = 'playing';
      engine.save.cash = Math.max(engine.save.cash, 800000);
      if (tab) hud.setBengkelTab(tab);
      engine.setMode('bengkel');
      hud.syncScreens('bengkel', engine.save);
    },
    getFadeableDebug: () => engine?.getFadeableDebug() ?? null,
    equipLoadout: (opts: {
      bikeModel?: BikeModelId;
      bikeColor?: string;
      helmetStyle?: HelmetStyleId;
      helmetColor?: string;
      jacketStyle?: JacketStyleId;
      jacketColor?: string;
      upgrades?: Partial<UpgradeLevels>;
    }) => {
      if (!engine) return null;
      engine.equipLoadoutForQA(opts);
      hud.syncSaveUI(engine.save);
      return { profile: engine.save.profile, upgrades: engine.save.upgrades };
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
    getStoryDebug: () => engine?.getStoryDebug() ?? null,
    openStoryTab: () => {
      if (!engine) return;
      engine.setMode('home');
      hud.setHomeTab('story');
      hud.renderHomeBook(engine.save, engine.isAtKontrakan());
      hud.syncScreens('home', engine.save, false, engine.isAtKontrakan());
    },
    startStoryQuest: (questId: string) => {
      if (!engine) return false;
      const ok = engine.startStoryQuest(questId);
      if (ok) {
        hud.syncSaveUI(engine.save);
        hud.syncScreens('playing', engine.save);
      }
      return ok;
    },
    triggerDilemma: () => engine?.triggerRoadDilemmaNow() ?? null,
    resolveDilemma: (choice: 'A' | 'B') => {
      if (!engine) return;
      engine.resolveRoadDilemma(choice);
      hud.syncSaveUI(engine.save);
      hud.syncScreens('playing', engine.save);
    },
    setChapter: (ch: number) => {
      if (!engine) return;
      engine.save.story.chapter = Math.max(1, Math.min(5, Math.round(ch)));
      hud.syncSaveUI(engine.save);
    },
    selectEnding: (choice: 'pangkalan_mandiri' | 'legenda_aspal') => {
      if (!engine) return false;
      const ok = engine.selectStoryEnding(choice);
      hud.syncSaveUI(engine.save);
      return ok;
    },
    getHotspot: () => engine?.getCurrentHotspot() ?? null,
    getShiftBoundaryDebug: () => engine?.getShiftBoundaryDebug() ?? null,
    completeActiveOrderForQA: () => engine?.completeActiveOrderForInspection() ?? false,
    triggerChapterCutscene: (ch: number) => engine?.triggerChapterCutsceneForQA(ch) ?? false,
    triggerRoadTwistCutscene: (twistId?: string) =>
      engine?.triggerRoadTwistCutsceneForQA(twistId) ?? false,
    getPendingTwist: () => engine?.save.story.pendingTwist ?? null,
    payAllDebtForQA: () => {
      if (!engine) return null;
      engine.save.cash = Math.max(engine.save.cash, engine.save.debtRemaining + 50000);
      const res = engine.payDebtInstallment(engine.save.debtRemaining);
      hud.syncSaveUI(engine.save);
      return {
        returnedTwist: res,
        debtRemaining: engine.save.debtRemaining,
        pendingTwist: engine.save.story.pendingTwist,
        mode: engine.mode,
      };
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

    if (engine.mode === 'cutscene') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        hud.handleCutsceneAdvance();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        engine.skipCutscene();
        hud.syncScreens(engine.mode, engine.save);
      }
      return;
    }

    if (engine.mode === 'home' && e.code === 'KeyC') {
      e.preventDefault();
      engine.setMode('playing');
      hud.syncScreens('playing', engine.save);
      return;
    }

    if (engine.mode === 'dilemma') {
      if (e.code === 'Digit1' || e.code === 'Numpad1') {
        e.preventDefault();
        engine.resolveRoadDilemma('A');
        hud.syncSaveUI(engine.save);
        hud.syncScreens('playing', engine.save);
      } else if (e.code === 'Digit2' || e.code === 'Numpad2' || e.code === 'Escape') {
        e.preventDefault();
        engine.resolveRoadDilemma('B');
        hud.syncSaveUI(engine.save);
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

  // Plug-and-play Xbox / PlayStation / Bluetooth Gamepad controller support across desktop, tablet & mobile!
  const gamepad = new SinarjayaGamepadController({
    onAnalogDrive(x, y, directIso, brake) {
      if (!engine || engine.mode !== 'playing') return;
      if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05 || brake > 0.05) engine.audio.unlock();
      engine.input.analogX = x;
      engine.input.analogY = y;
      engine.input.analogDirectIso = directIso;
      engine.input.analogBrake = brake;
    },
    onDrift(pressed) {
      if (!engine || engine.mode !== 'playing') return;
      engine.input.drift = pressed;
    },
    onAcceptOrInteract() {
      if (!engine) return;
      if (engine.mode === 'intro') {
        engine.advanceIntroBeat();
        return;
      }
      if (engine.mode !== 'playing') return;
      if (lastSnapshot?.parkingPrompt) {
        engine.respondParkingPrompt(true);
      } else if (lastSnapshot?.pendingOffer) {
        engine.acceptOrderOffer();
      } else {
        engine.interactNearbyFacility();
      }
    },
    onMount() {
      if (engine?.mode === 'playing') engine.toggleMount();
    },
    onHorn() {
      if (engine?.mode === 'playing') engine.triggerHorn();
    },
    onCamera() {
      if (!engine || engine.mode !== 'playing') return;
      engine.toggleCameraMode();
      hud.syncSaveUI(engine.save);
    },
    onMap() {
      if (engine?.mode === 'playing') hud.toggleFullMap();
    },
    onPause() {
      if (!engine) return;
      if (engine.mode === 'playing') {
        returnModeAfterModal = 'playing';
        engine.setMode('paused');
        hud.syncScreens('paused', engine.save);
      } else if (engine.mode === 'paused') {
        const target = returnModeAfterModal === 'title' ? 'title' : 'playing';
        engine.setMode(target);
        hud.syncScreens(target, engine.save);
      }
    },
    onConnectionChange(connected, label) {
      if (!engine) return;
      engine.showBanner(
        connected
          ? `Gamepad terhubung (${label}): Stick kemudi, RT gas, LT rem, A aksi.`
          : 'Gamepad terputus. Kontrol keyboard/sentuh siap digunakan.',
        connected ? 'success' : 'neutral',
        3.6
      );
    },
  });

  // Automatically enable adaptive touch controls if a real touch tap occurs on hybrid/tablet devices!
  window.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch' && engine) {
        hud.notifyLiveTouchInput(engine.save);
      }
    },
    { passive: true }
  );

  const resetHeldInputs = () => {
    if (!engine) return;
    engine.input.up = false;
    engine.input.down = false;
    engine.input.left = false;
    engine.input.right = false;
    engine.input.drift = false;
    engine.input.analogX = 0;
    engine.input.analogY = 0;
    engine.input.analogDirectIso = false;
    engine.input.analogBrake = 0;
  };

  window.addEventListener('blur', resetHeldInputs);

  // Auto-pause active shift and suspend Web Audio cleanly when tab is hidden or phone screen locks.
  document.addEventListener('visibilitychange', () => {
    if (!engine) return;
    if (document.hidden) {
      resetHeldInputs();
      engine.persistLiveSessionNow(true);
      engine.audio.suspend();
      if (engine.mode === 'playing') {
        returnModeAfterModal = 'playing';
        engine.setMode('paused');
        hud.syncScreens('paused', engine.save);
      }
    } else {
      engine.audio.resume();
    }
  });

  window.addEventListener('pagehide', () => {
    if (!engine) return;
    engine.persistLiveSessionNow(true);
    gamepad.dispose();
  });

  const syncViewportLayout = () => {
    applyAutoLandscapeLayout();
    if (!engine) return;
    engine.refreshViewportSize();
    hud.syncSaveUI(engine.save);
  };
  window.addEventListener('resize', syncViewportLayout);
  window.addEventListener('orientationchange', () => {
    window.setTimeout(syncViewportLayout, 140);
  });

  // Register offline PWA Service Worker cleanly in production builds.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    });
  }
}

bootstrap();
