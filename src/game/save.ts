import type {
  BikeModelId,
  CameraViewMode,
  CourierGender,
  CourierProfile,
  DebtItem,
  MobileControlMode,
  SaveData,
  SettingsState,
  TwistPerkId,
  UpgradeLevels,
} from '../types';
import {
  BIKE_COLOR_SWATCHES,
  INITIAL_DEBT_ITEMS,
  JACKET_SWATCHES,
  SCOOTER_PHYSICS,
} from './constants';

// Hybrid 3-tier storage: IndexedDB (durable primary) + localStorage (instant sync boot) + tiny Session Cookie.
const STORAGE_KEY_V4 = 'tirtawangi_courier_hd2d_save_v4';
const LEGACY_KEYS = ['tirtawangi_courier_hd2d_save_v3', 'tirtawangi_courier_hd2d_save_v2'];
const COOKIE_NAME = 'tirtawangi_sid';
const IDB_NAME = 'tirtawangi_courier_db';
const IDB_STORE = 'saves';
const IDB_KEY = 'active_profile_v4';
const LEGACY_IDB_KEY = 'active_profile';

let idbReady = false;

const VALID_PERKS: Set<TwistPerkId> = new Set([
  'sinyal_5g',
  'doa_ibu',
  'kasur_empuk',
  'modif_motor',
  'jaket_badai',
  'kredit_motor',
  'asuransi_jalan',
]);

export function createDefaultProfile(): CourierProfile {
  return {
    name: 'Bima',
    gender: 'cowo',
    jacketColor: JACKET_SWATCHES[0].hex,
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
    upgrades: {
      ban: 0,
      knalpot: 0,
      helm: 0,
      suspensi: 0,
      tas: 0,
      mesin: 0,
    },
    settings: {
      muted: false,
      musicVolume: 0.65,
      sfxVolume: 0.78,
      audioBoostedV2: true,
      audioBalancedV3: true,
      bloom: false,
      quality: 'standar',
      cameraMode: 'iso',
      cozyMode: false,
      showTouchControls: isTouchCapable,
      joystickSide: 'left',
      mobileControlMode: 'one_hand_smart',
      reducedMotion: prefersReduced,
      fixedWeather: 'auto',
    },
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
  };

  const pRaw = parsed.profile;
  const gender: CourierGender = pRaw?.gender === 'cewe' ? 'cewe' : 'cowo';
  const bikeModel: BikeModelId =
    pRaw?.bikeModel === 'matic' || pRaw?.bikeModel === 'bebek' ? pRaw.bikeModel : 'vespa';
  const profile: CourierProfile = {
    name: sanitizeCourierName(pRaw?.name, fallback.profile.name),
    gender,
    jacketColor: sanitizeColor(pRaw?.jacketColor, fallback.profile.jacketColor),
    bikeModel,
    bikeColor: sanitizeColor(pRaw?.bikeColor, fallback.profile.bikeColor),
    configured: Boolean(pRaw?.configured),
  };

  const ownedSet = new Set<BikeModelId>();
  if (Array.isArray(parsed.ownedBikes)) {
    for (const b of parsed.ownedBikes) {
      if (b === 'vespa' || b === 'matic' || b === 'bebek') ownedSet.add(b);
    }
  }
  ownedSet.add(bikeModel);
  const ownedBikes = Array.from(ownedSet);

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
      parsed.settings?.mobileControlMode === 'two_hand' ||
      parsed.settings?.mobileControlMode === 'one_hand_classic' ||
      parsed.settings?.mobileControlMode === 'one_hand_smart'
        ? (parsed.settings.mobileControlMode as MobileControlMode)
        : 'one_hand_smart',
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
    upgrades,
    settings,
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
    const match = document.cookie
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(`${COOKIE_NAME}=`));
    if (!match) return null;
    const raw = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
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
