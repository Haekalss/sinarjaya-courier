import type {
  BikeModelId,
  CameraViewMode,
  CourierGender,
  CourierProfile,
  DebtItem,
  EndingChoiceId,
  HelmetStyleId,
  JacketStyleId,
  SaveData,
  SavedLiveSession,
  SettingsState,
  StoryCharacterId,
  StoryProgressState,
  TwistPerkId,
  UpgradeLevels,
} from '../types';
import {
  BIKE_COLOR_SWATCHES,
  HELMET_COLOR_SWATCHES,
  INITIAL_DEBT_ITEMS,
  JACKET_SWATCHES,
  SCOOTER_PHYSICS,
} from './constants';
import { createDefaultStoryState } from './story';

// Hybrid 3-tier storage: IndexedDB (durable primary) + localStorage (instant sync boot) + tiny Session Cookie.
const STORAGE_KEY_V4 = 'sinarjaya_courier_hd2d_save_v4';
const LEGACY_KEYS = [
  'tirtawangi_courier_hd2d_save_v4',
  'tirtawangi_courier_hd2d_save_v3',
  'tirtawangi_courier_hd2d_save_v2',
];
const COOKIE_NAME = 'sinarjaya_sid';
const LEGACY_COOKIE_NAME = 'tirtawangi_sid';
const IDB_NAME = 'tirtawangi_courier_db';
const IDB_STORE = 'saves';
const IDB_KEY = 'active_profile_v4';
const LEGACY_IDB_KEY = 'active_profile';
const SAVE_EXPORT_PREFIX = 'SNJ4:';

let idbReady = false;

const VALID_PERKS: Set<TwistPerkId> = new Set([
  'sinyal_5g',
  'doa_ibu',
  'kasur_empuk',
  'modif_motor',
  'jaket_badai',
  'kredit_motor',
  'asuransi_jalan',
  'pangkalan_mandiri',
  'legenda_aspal',
]);

const VALID_STORY_CHARS: StoryCharacterId[] = [
  'ibu_kontrakan',
  'bang_hendra',
  'kang_ujang',
  'bu_tati',
  'mandor_material',
  'kernet_terminal',
  'kang_udin',
];

const VALID_BIKE_MODELS: Set<BikeModelId> = new Set([
  'vespa',
  'matic',
  'bebek',
  'nmax',
  'trail',
  'sport',
]);

const VALID_HELMET_STYLES: Set<HelmetStyleId> = new Set([
  'standar',
  'bogo',
  'fullface',
  'trail',
]);

const VALID_JACKET_STYLES: Set<JacketStyleId> = new Set([
  'ojol',
  'bomber',
  'parka',
  'racing',
]);

export function createDefaultProfile(): CourierProfile {
  return {
    name: 'Bima',
    gender: 'cowo',
    jacketColor: JACKET_SWATCHES[0].hex,
    jacketStyle: 'ojol',
    helmetStyle: 'standar',
    helmetColor: HELMET_COLOR_SWATCHES[0].hex,
    bikeModel: 'vespa',
    bikeColor: BIKE_COLOR_SWATCHES[0].hex,
    configured: false,
  };
}

export function createDefaultSave(): SaveData {
  const isTouchCapable =
    typeof window !== 'undefined' &&
    ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.innerWidth <= 1180));

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    version: 4,
    cash: 35000,
    dayIndex: 0,
    week: 1,
    totalDelivered: 0,
    totalLate: 0,
    rating: 4.6,
    bestDayIncome: 0,
    fuel: 100,
    stamina: 100,
    durability: 100,
    rentPaid: 0,
    rentDueDay: 7,
    debtRemaining: SCOOTER_PHYSICS.initialDebt,
    debtCycleTotal: SCOOTER_PHYSICS.initialDebt,
    debtItems: INITIAL_DEBT_ITEMS.map((item) => ({ ...item })),
    introSeen: false,
    hustleChapter: 1,
    usedTwistIds: [],
    unlockedPerks: [],
    badges: [],
    urbanLegendsFound: [],
    rejectStreak: 0,
    lastSpbuDramaDay: -10,
    profile: createDefaultProfile(),
    ownedBikes: ['vespa'],
    ownedHelmetStyles: ['standar'],
    ownedJacketStyles: ['ojol'],
    upgrades: {
      ban: 0,
      knalpot: 0,
      helm: 0,
      suspensi: 0,
      tas: 0,
      mesin: 0,
      lampu: 0,
      tangki: 0,
    },
    settings: {
      muted: false,
      musicVolume: 0.65,
      sfxVolume: 0.78,
      audioBoostedV2: true,
      audioBalancedV3: true,
      bloom: true,
      quality: 'standar',
      cameraMode: 'iso',
      cozyMode: false,
      showTouchControls: isTouchCapable,
      joystickSide: 'left',
      mobileControlMode: 'joystick',
      reducedMotion: prefersReduced,
      fixedWeather: 'auto',
    },
    story: createDefaultStoryState(),
    liveSession: null,
  };
}

function clampUpgrade(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(3, Math.floor(value)));
}

function clampPct(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, Number(value.toFixed(2))));
}

function sanitizeColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)) return value;
  return fallback;
}

export function sanitizeCourierName(value: unknown, fallback = 'Bima'): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[<>]/g, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : fallback;
}

// Safely migrates any v2/v3 save object into v4 without undefined fields (Bug M5 fix).
export function migrateSaveV3toV4(parsed: Partial<SaveData> | null | undefined): SaveData {
  const fallback = createDefaultSave();
  if (!parsed || typeof parsed !== 'object') return fallback;

  const upgrades: UpgradeLevels = {
    ban: clampUpgrade(parsed.upgrades?.ban),
    knalpot: clampUpgrade(parsed.upgrades?.knalpot),
    helm: clampUpgrade(parsed.upgrades?.helm),
    suspensi: clampUpgrade(parsed.upgrades?.suspensi),
    tas: clampUpgrade(parsed.upgrades?.tas),
    mesin: clampUpgrade(parsed.upgrades?.mesin),
    lampu: clampUpgrade(parsed.upgrades?.lampu),
    tangki: clampUpgrade(parsed.upgrades?.tangki),
  };

  const pRaw = parsed.profile;
  const gender: CourierGender = pRaw?.gender === 'cewe' ? 'cewe' : 'cowo';
  const bikeModel: BikeModelId =
    pRaw?.bikeModel && VALID_BIKE_MODELS.has(pRaw.bikeModel) ? pRaw.bikeModel : 'vespa';
  const helmetStyle: HelmetStyleId =
    pRaw?.helmetStyle && VALID_HELMET_STYLES.has(pRaw.helmetStyle)
      ? pRaw.helmetStyle
      : 'standar';
  const jacketStyle: JacketStyleId =
    pRaw?.jacketStyle && VALID_JACKET_STYLES.has(pRaw.jacketStyle)
      ? pRaw.jacketStyle
      : 'ojol';
  const profile: CourierProfile = {
    name: sanitizeCourierName(pRaw?.name, fallback.profile.name),
    gender,
    jacketColor: sanitizeColor(pRaw?.jacketColor, fallback.profile.jacketColor),
    jacketStyle,
    helmetStyle,
    helmetColor: sanitizeColor(pRaw?.helmetColor, fallback.profile.helmetColor),
    bikeModel,
    bikeColor: sanitizeColor(pRaw?.bikeColor, fallback.profile.bikeColor),
    configured: Boolean(pRaw?.configured),
  };

  const ownedSet = new Set<BikeModelId>();
  if (Array.isArray(parsed.ownedBikes)) {
    for (const b of parsed.ownedBikes) {
      if (VALID_BIKE_MODELS.has(b)) ownedSet.add(b);
    }
  }
  ownedSet.add(bikeModel);
  const ownedBikes = Array.from(ownedSet);

  const ownedHelmetSet = new Set<HelmetStyleId>(['standar']);
  if (Array.isArray(parsed.ownedHelmetStyles)) {
    for (const h of parsed.ownedHelmetStyles) {
      if (VALID_HELMET_STYLES.has(h)) ownedHelmetSet.add(h);
    }
  }
  ownedHelmetSet.add(helmetStyle);
  const ownedHelmetStyles = Array.from(ownedHelmetSet);

  const ownedJacketSet = new Set<JacketStyleId>(['ojol']);
  if (Array.isArray(parsed.ownedJacketStyles)) {
    for (const j of parsed.ownedJacketStyles) {
      if (VALID_JACKET_STYLES.has(j)) ownedJacketSet.add(j);
    }
  }
  ownedJacketSet.add(jacketStyle);
  const ownedJacketStyles = Array.from(ownedJacketSet);

  const cam: CameraViewMode = parsed.settings?.cameraMode === 'fpv' ? 'fpv' : 'iso';
  const rawMusicVol = clampUnit(parsed.settings?.musicVolume, fallback.settings.musicVolume);
  const balancedMusicVol =
    !parsed.settings?.audioBalancedV3 &&
    (Math.abs(rawMusicVol - 0.45) < 0.02 || Math.abs(rawMusicVol - 0.85) < 0.02)
      ? 0.65
      : rawMusicVol;
  const settings: SettingsState = {
    muted: Boolean(parsed.settings?.muted ?? fallback.settings.muted),
    musicVolume: balancedMusicVol,
    sfxVolume: clampUnit(parsed.settings?.sfxVolume, fallback.settings.sfxVolume),
    audioBoostedV2: true,
    audioBalancedV3: true,
    bloom: Boolean(parsed.settings?.bloom ?? fallback.settings.bloom),
    quality:
      parsed.settings?.quality === 'ringan' ||
      parsed.settings?.quality === 'standar' ||
      parsed.settings?.quality === 'tinggi'
        ? parsed.settings.quality
        : 'standar',
    cameraMode: cam,
    cozyMode: Boolean(parsed.settings?.cozyMode ?? false),
    showTouchControls: Boolean(
      parsed.settings?.showTouchControls ?? fallback.settings.showTouchControls
    ),
    joystickSide: parsed.settings?.joystickSide === 'right' ? 'right' : 'left',
    mobileControlMode:
      parsed.settings?.mobileControlMode === 'pedal' ||
      (parsed.settings?.mobileControlMode as string) === 'two_hand'
        ? 'pedal'
        : 'joystick',
    reducedMotion: Boolean(parsed.settings?.reducedMotion ?? fallback.settings.reducedMotion),
    fixedWeather:
      parsed.settings?.fixedWeather === 'pagi' ||
      parsed.settings?.fixedWeather === 'siang' ||
      parsed.settings?.fixedWeather === 'sore_hujan' ||
      parsed.settings?.fixedWeather === 'banjir' ||
      parsed.settings?.fixedWeather === 'senja' ||
      parsed.settings?.fixedWeather === 'malam' ||
      parsed.settings?.fixedWeather === 'larut'
        ? parsed.settings.fixedWeather
        : 'auto',
  };

  const unlockedPerks = Array.isArray(parsed.unlockedPerks)
    ? parsed.unlockedPerks.filter((p): p is TwistPerkId => VALID_PERKS.has(p as TwistPerkId))
    : [];

  const debtRemaining =
    typeof parsed.debtRemaining === 'number' && Number.isFinite(parsed.debtRemaining)
      ? Math.max(0, Math.round(parsed.debtRemaining))
      : fallback.debtRemaining;

  const debtCycleTotal =
    typeof parsed.debtCycleTotal === 'number' && Number.isFinite(parsed.debtCycleTotal)
      ? Math.max(debtRemaining, Math.round(parsed.debtCycleTotal))
      : Math.max(debtRemaining, fallback.debtCycleTotal);

  let debtItems: DebtItem[] = [];
  if (Array.isArray(parsed.debtItems) && parsed.debtItems.length > 0) {
    debtItems = parsed.debtItems
      .filter((d): d is DebtItem => Boolean(d && typeof d.title === 'string'))
      .map((d, idx) => ({
        id: typeof d.id === 'string' ? d.id : `debt_${idx}`,
        title: d.title.slice(0, 64),
        creditor: typeof d.creditor === 'string' ? d.creditor.slice(0, 48) : 'Tagihan Kota',
        originalAmount: Math.max(0, Math.round(Number(d.originalAmount) || 0)),
        remainingAmount: Math.max(0, Math.round(Number(d.remainingAmount) || 0)),
        category:
          d.category === 'kasbon' || d.category === 'kejadian' ? d.category : 'awal',
      }));
  } else {
    // Reconstruct itemized initial ledger matching existing remaining balance.
    let left = debtRemaining;
    debtItems = INITIAL_DEBT_ITEMS.map((base) => {
      const rem = Math.min(base.originalAmount, Math.max(0, left));
      left = Math.max(0, left - rem);
      return { ...base, remainingAmount: rem };
    });
    if (left > 0) {
      debtItems.push({
        id: 'debt_extra_carry',
        title: 'Sisa Cicilan & Kasbon Berjalan',
        creditor: 'Koperasi & Warung Kota',
        originalAmount: left,
        remainingAmount: left,
        category: 'kejadian',
      });
    }
  }

  let liveSession: SavedLiveSession | null = null;
  const ls = parsed.liveSession;
  if (
    ls &&
    typeof ls === 'object' &&
    ls.active === true &&
    typeof ls.scooterX === 'number' &&
    Number.isFinite(ls.scooterX) &&
    typeof ls.scooterZ === 'number' &&
    Number.isFinite(ls.scooterZ) &&
    typeof ls.hour === 'number' &&
    Number.isFinite(ls.hour)
  ) {
    const rawPin = ls.manualPin;
    const validPin =
      rawPin &&
      typeof rawPin === 'object' &&
      typeof rawPin.label === 'string' &&
      typeof rawPin.x === 'number' &&
      Number.isFinite(rawPin.x) &&
      typeof rawPin.z === 'number' &&
      Number.isFinite(rawPin.z)
        ? { label: rawPin.label.slice(0, 48), x: rawPin.x, z: rawPin.z }
        : null;
    liveSession = {
      active: true,
      hour: Math.max(8, Math.min(23.85, ls.hour)),
      scooterX: Math.max(-74, Math.min(74, ls.scooterX)),
      scooterZ: Math.max(-74, Math.min(74, ls.scooterZ)),
      scooterYaw: typeof ls.scooterYaw === 'number' && Number.isFinite(ls.scooterYaw) ? ls.scooterYaw : 0,
      onFoot: Boolean(ls.onFoot),
      footX:
        typeof ls.footX === 'number' && Number.isFinite(ls.footX)
          ? Math.max(-74, Math.min(74, ls.footX))
          : Math.max(-74, Math.min(74, ls.scooterX)),
      footZ:
        typeof ls.footZ === 'number' && Number.isFinite(ls.footZ)
          ? Math.max(-74, Math.min(74, ls.footZ))
          : Math.max(-74, Math.min(74, ls.scooterZ)),
      footYaw: typeof ls.footYaw === 'number' && Number.isFinite(ls.footYaw) ? ls.footYaw : 0,
      onFlyover: Boolean(ls.onFlyover),
      deliveredToday:
        typeof ls.deliveredToday === 'number' && Number.isFinite(ls.deliveredToday)
          ? Math.max(0, Math.floor(ls.deliveredToday))
          : 0,
      earnedToday:
        typeof ls.earnedToday === 'number' && Number.isFinite(ls.earnedToday)
          ? Math.max(0, Math.round(ls.earnedToday))
          : 0,
      overtimeActive: Boolean(ls.overtimeActive),
      restAdvisoryShown: Boolean(ls.restAdvisoryShown),
      manualPin: validPin,
    };
  }

  const rawStory = parsed.story as Partial<StoryProgressState> | undefined;
  const defStory = createDefaultStoryState();
  const affinity = { ...defStory.affinity };
  if (rawStory?.affinity && typeof rawStory.affinity === 'object') {
    for (const cid of VALID_STORY_CHARS) {
      const val = rawStory.affinity[cid];
      if (typeof val === 'number' && Number.isFinite(val)) {
        affinity[cid] = Math.max(0, Math.min(10, Math.floor(val)));
      }
    }
  }
  const endingChoice: EndingChoiceId | null =
    rawStory?.endingChoice === 'pangkalan_mandiri' ||
    rawStory?.endingChoice === 'legenda_aspal'
      ? rawStory.endingChoice
      : null;
  const story: StoryProgressState = {
    chapter:
      typeof rawStory?.chapter === 'number' && Number.isFinite(rawStory.chapter)
        ? Math.max(1, Math.min(5, Math.floor(rawStory.chapter)))
        : 1,
    completedQuestIds: Array.isArray(rawStory?.completedQuestIds)
      ? rawStory.completedQuestIds.filter((s): s is string => typeof s === 'string')
      : [],
    readQuestIds: Array.isArray(rawStory?.readQuestIds)
      ? rawStory.readQuestIds.filter((s): s is string => typeof s === 'string')
      : [],
    affinity,
    vipContacts: Array.isArray(rawStory?.vipContacts)
      ? rawStory.vipContacts.filter((s): s is StoryCharacterId =>
          VALID_STORY_CHARS.includes(s as StoryCharacterId)
        )
      : [],
    seenDilemmaIds: Array.isArray(rawStory?.seenDilemmaIds)
      ? rawStory.seenDilemmaIds.filter((s): s is string => typeof s === 'string')
      : [],
    seenCutsceneIds: Array.isArray(rawStory?.seenCutsceneIds)
      ? rawStory.seenCutsceneIds.filter((s): s is string => typeof s === 'string')
      : [],
    pendingTwist:
      rawStory?.pendingTwist &&
      typeof rawStory.pendingTwist === 'object' &&
      typeof rawStory.pendingTwist.twistId === 'string' &&
      typeof rawStory.pendingTwist.remainingSec === 'number' &&
      Number.isFinite(rawStory.pendingTwist.remainingSec)
        ? {
            twistId: rawStory.pendingTwist.twistId,
            remainingSec: Math.max(0, Math.round(rawStory.pendingTwist.remainingSec)),
            remainingDeliveries:
              typeof rawStory.pendingTwist.remainingDeliveries === 'number' &&
              Number.isFinite(rawStory.pendingTwist.remainingDeliveries)
                ? Math.max(0, Math.floor(rawStory.pendingTwist.remainingDeliveries))
                : 0,
          }
        : null,
    solidarityCount:
      typeof rawStory?.solidarityCount === 'number' && Number.isFinite(rawStory.solidarityCount)
        ? Math.max(0, Math.floor(rawStory.solidarityCount))
        : 0,
    endingChoice,
    dailyTupoPoints:
      typeof rawStory?.dailyTupoPoints === 'number' && Number.isFinite(rawStory.dailyTupoPoints)
        ? Math.max(0, Math.floor(rawStory.dailyTupoPoints))
        : 0,
    dailyTupoClaimedTier:
      typeof rawStory?.dailyTupoClaimedTier === 'number' &&
      Number.isFinite(rawStory.dailyTupoClaimedTier)
        ? Math.max(0, Math.min(3, Math.floor(rawStory.dailyTupoClaimedTier)))
        : 0,
    dailyJournal: Array.isArray(rawStory?.dailyJournal)
      ? rawStory.dailyJournal.filter((s): s is string => typeof s === 'string').slice(0, 8)
      : [],
  };

  return {
    version: 4,
    cash:
      typeof parsed.cash === 'number' && Number.isFinite(parsed.cash)
        ? Math.max(0, Math.round(parsed.cash))
        : fallback.cash,
    dayIndex:
      typeof parsed.dayIndex === 'number' && Number.isFinite(parsed.dayIndex)
        ? ((Math.floor(parsed.dayIndex) % 7) + 7) % 7
        : 0,
    week:
      typeof parsed.week === 'number' && Number.isFinite(parsed.week)
        ? Math.max(1, Math.floor(parsed.week))
        : 1,
    totalDelivered:
      typeof parsed.totalDelivered === 'number' && Number.isFinite(parsed.totalDelivered)
        ? Math.max(0, Math.floor(parsed.totalDelivered))
        : 0,
    totalLate:
      typeof parsed.totalLate === 'number' && Number.isFinite(parsed.totalLate)
        ? Math.max(0, Math.floor(parsed.totalLate))
        : 0,
    rating:
      typeof parsed.rating === 'number' && Number.isFinite(parsed.rating)
        ? Math.max(1.0, Math.min(5.0, Number(parsed.rating.toFixed(2))))
        : fallback.rating,
    bestDayIncome:
      typeof parsed.bestDayIncome === 'number' && Number.isFinite(parsed.bestDayIncome)
        ? Math.max(0, Math.round(parsed.bestDayIncome))
        : 0,
    fuel: clampPct(parsed.fuel, fallback.fuel),
    stamina: clampPct(parsed.stamina, fallback.stamina),
    durability: clampPct(parsed.durability, fallback.durability),
    rentPaid:
      typeof parsed.rentPaid === 'number' && Number.isFinite(parsed.rentPaid)
        ? Math.max(0, Math.round(parsed.rentPaid))
        : 0,
    rentDueDay:
      typeof parsed.rentDueDay === 'number' && Number.isFinite(parsed.rentDueDay)
        ? Math.max(1, Math.floor(parsed.rentDueDay))
        : 7,
    debtRemaining,
    debtCycleTotal,
    debtItems,
    introSeen: Boolean(parsed.introSeen ?? parsed.profile?.configured ?? false),
    hustleChapter:
      typeof parsed.hustleChapter === 'number' && Number.isFinite(parsed.hustleChapter)
        ? Math.max(1, Math.floor(parsed.hustleChapter))
        : 1,
    usedTwistIds: Array.isArray(parsed.usedTwistIds)
      ? parsed.usedTwistIds.filter((s): s is string => typeof s === 'string')
      : [],
    unlockedPerks,
    badges: Array.isArray(parsed.badges)
      ? parsed.badges.filter((s): s is string => typeof s === 'string')
      : [],
    urbanLegendsFound: Array.isArray(parsed.urbanLegendsFound)
      ? parsed.urbanLegendsFound.filter((s): s is string => typeof s === 'string')
      : [],
    rejectStreak:
      typeof parsed.rejectStreak === 'number' && Number.isFinite(parsed.rejectStreak)
        ? Math.max(0, Math.floor(parsed.rejectStreak))
        : 0,
    lastSpbuDramaDay:
      typeof parsed.lastSpbuDramaDay === 'number' && Number.isFinite(parsed.lastSpbuDramaDay)
        ? Math.floor(parsed.lastSpbuDramaDay)
        : -10,
    profile,
    ownedBikes,
    ownedHelmetStyles,
    ownedJacketStyles,
    upgrades,
    settings,
    story,
    liveSession,
  };
}

function writeSessionCookie(data: SaveData): void {
  try {
    const hint = JSON.stringify({
      n: data.profile.name,
      d: data.dayIndex,
      w: data.week,
      c: data.hustleChapter,
    });
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(hint)}; path=/; max-age=2592000; SameSite=Lax`;
  } catch {
    // Ignore restricted cookie contexts.
  }
}

function readSessionCookieHint(): { n?: string; d?: number; w?: number } | null {
  try {
    const parts = document.cookie.split(';').map((s) => s.trim());
    const match =
      parts.find((s) => s.startsWith(`${COOKIE_NAME}=`)) ??
      parts.find((s) => s.startsWith(`${LEGACY_COOKIE_NAME}=`));
    if (!match) return null;
    const eqIdx = match.indexOf('=');
    const raw = decodeURIComponent(match.slice(eqIdx + 1));
    return JSON.parse(raw) as { n?: string; d?: number; w?: number };
  } catch {
    return null;
  }
}

function openSaveDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        idbReady = true;
        resolve(req.result);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function persistToIndexedDb(data: SaveData): void {
  void openSaveDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, IDB_KEY);
    } catch {
      // Fall back silently to localStorage + cookie.
    }
  });
}

export async function hydrateSaveFromIndexedDb(): Promise<SaveData | null> {
  const db = await openSaveDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        if (req.result && typeof req.result === 'object') {
          resolve(migrateSaveV3toV4(req.result as Partial<SaveData>));
          return;
        }
        const legacyReq = store.get(LEGACY_IDB_KEY);
        legacyReq.onsuccess = () => {
          if (legacyReq.result && typeof legacyReq.result === 'object') {
            resolve(migrateSaveV3toV4(legacyReq.result as Partial<SaveData>));
          } else {
            resolve(null);
          }
        };
        legacyReq.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getStorageStatusLabel(): string {
  const hasIdb = idbReady || (typeof window !== 'undefined' && 'indexedDB' in window);
  return hasIdb
    ? 'Tersimpan otomatis v4 (IndexedDB + LocalStorage + Cookie Sesi)'
    : 'Tersimpan lokal v4 (LocalStorage + Cookie Sesi)';
}

export function loadSaveData(): SaveData {
  try {
    const rawV4 = window.localStorage.getItem(STORAGE_KEY_V4);
    if (rawV4) {
      return migrateSaveV3toV4(JSON.parse(rawV4) as Partial<SaveData>);
    }
    for (const oldKey of LEGACY_KEYS) {
      const rawOld = window.localStorage.getItem(oldKey);
      if (rawOld) {
        const migrated = migrateSaveV3toV4(JSON.parse(rawOld) as Partial<SaveData>);
        persistSaveData(migrated);
        return migrated;
      }
    }
  } catch {
    // Ignore storage read errors and check session cookie fallback.
  }

  const fallback = createDefaultSave();
  const hint = readSessionCookieHint();
  if (hint?.n) {
    fallback.profile.name = sanitizeCourierName(hint.n, fallback.profile.name);
  }
  return fallback;
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_V4, JSON.stringify(data));
  } catch {
    // Ignore private-mode quota failures.
  }
  writeSessionCookie(data);
  persistToIndexedDb(data);
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  persistSaveData(fresh);
  return fresh;
}

// Encodes SaveData into a portable UTF-8 Base64 transfer code with FNV-1a checksum.
function fnv1aHex(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function utf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToUtf8(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportSaveCode(data: SaveData): string {
  const normalized = migrateSaveV3toV4(data);
  const json = JSON.stringify(normalized);
  const sum = fnv1aHex(json);
  return `${SAVE_EXPORT_PREFIX}${sum}:${utf8ToBase64(json)}`;
}

export function importSaveCode(rawCode: string): { ok: true; data: SaveData } | { ok: false; error: string } {
  const trimmed = rawCode.trim();
  if (!trimmed.startsWith(SAVE_EXPORT_PREFIX)) {
    return { ok: false, error: 'Format kode save tidak dikenali (harus diawali SNJ4:).' };
  }
  const rest = trimmed.slice(SAVE_EXPORT_PREFIX.length);
  const colonIdx = rest.indexOf(':');
  if (colonIdx !== 8) {
    return { ok: false, error: 'Kode save rusak atau terpotong.' };
  }
  const expectedSum = rest.slice(0, 8).toLowerCase();
  const payload = rest.slice(9);
  try {
    const json = base64ToUtf8(payload);
    if (fnv1aHex(json) !== expectedSum) {
      return { ok: false, error: 'Checksum kode save tidak cocok (ada huruf yang hilang/berubah).' };
    }
    const parsed = JSON.parse(json) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Isi data save tidak valid.' };
    }
    return { ok: true, data: migrateSaveV3toV4(parsed) };
  } catch {
    return { ok: false, error: 'Gagal membaca kode save. Pastikan seluruh teks tersalin utuh.' };
  }
}
