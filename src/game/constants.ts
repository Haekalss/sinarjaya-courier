import type {
  AccountTier,
  BikeModelId,
  DebtItem,
  HelmetStyleId,
  JacketStyleId,
  PackageType,
  PlotTwistEvent,
  UpgradeKey,
  WeatherPhaseId,
  ZoneId,
} from '../types';

// Expanded 96x96 fictional Kota Sinarjaya grid split into 8x8 (64) spatial chunks.
export const GRID_SIZE = 96;
export const CHUNK_TILES = 12;
export const CHUNKS_PER_AXIS = GRID_SIZE / CHUNK_TILES;
export const TILE_SIZE = 1.6;
export const WORLD_SIZE = GRID_SIZE * TILE_SIZE;
export const WORLD_HALF = WORLD_SIZE * 0.5;

// Fase 7 tuned scooter physics: calmer top speed, smoother acceleration, crisp tight-corner grip.
export const SCOOTER_PHYSICS = {
  baseMaxSpeed: 6.4,
  baseAccel: 9.5,
  brakeDecel: 14.2,
  coastDrag: 4.5,
  reverseMaxSpeed: 2.2,
  pushSpeed: 1.85,
  breakdownDurabilityThreshold: 10,
  baseTurnRate: 2.9,
  driftTurnBonus: 0.95,
  normalLateralGrip: 10.6,
  driftLateralGrip: 3.8,
  rainGripFactor: 0.76,
  crashThreshold: 4.35,
  crashRecoverySec: 1.85,
  dismountMaxSpeed: 2.1,
  remountRadius: 2.7,
  walkSpeed: 3.2,
  pickupRadius: 2.9,
  deliveryRadius: 2.6,
  coffeeCost: 4000,
  pklSnackCost: 6000,
  mealCost: 14000,
  spbuHalfCost: 8000,
  spbuFullCost: 15000,
  eceranFuelCost: 12000,
  serviceLightCost: 12000,
  serviceFullCost: 26000,
  parkingFee: 2000,
  policeFine: 15000,
  knockdownCompFine: 10000,
  faintRescueFee: 10000,
  kasbonInterestRate: 0.1,
  weeklyRentCost: 150000,
  rentLatePenalty: 25000,
  initialDebt: 350000,
  rainSurgeMultiplier: 1.3,
};

export interface BikeModelSpec {
  id: BikeModelId;
  name: string;
  tagline: string;
  isStarter: boolean;
  price: number;
  speedBonus: number;
  accelMult: number;
  turnMult: number;
  floodMitigation: number;
}

export const BIKE_MODELS: BikeModelSpec[] = [
  {
    id: 'vespa',
    name: 'Vespa Klasik',
    tagline: 'Stabil & santai di jalur paving Koridor Sinar',
    isStarter: true,
    price: 85000,
    speedBonus: 0,
    accelMult: 1.0,
    turnMult: 1.0,
    floodMitigation: 0,
  },
  {
    id: 'matic',
    name: 'Skutik Matic',
    tagline: 'Lincah di tikungan gang tikus & tarikan responsif',
    isStarter: true,
    price: 95000,
    speedBonus: 0.15,
    accelMult: 1.08,
    turnMult: 1.12,
    floodMitigation: 0,
  },
  {
    id: 'bebek',
    name: 'Bebek Tangguh',
    tagline: 'Ground clearance tinggi, lebih tahan genangan & tanjakan',
    isStarter: true,
    price: 110000,
    speedBonus: 0.25,
    accelMult: 1.02,
    turnMult: 0.96,
    floodMitigation: 0.18,
  },
  {
    id: 'nmax',
    name: 'Maxi Skutik Bongsor',
    tagline: 'Dek lebar, windshield tinggi & nyaman buat perjalanan jauh',
    isStarter: false,
    price: 260000,
    speedBonus: 0.45,
    accelMult: 1.08,
    turnMult: 0.96,
    floodMitigation: 0.14,
  },
  {
    id: 'trail',
    name: 'Motor Trail Off-Road',
    tagline: 'Suspensi jangkung, kebal genangan banjir & redam lubang',
    isStarter: false,
    price: 320000,
    speedBonus: 0.35,
    accelMult: 1.14,
    turnMult: 1.16,
    floodMitigation: 0.38,
  },
  {
    id: 'sport',
    name: 'Sport Naked 150cc',
    tagline: 'Tangki kekar, tarikan galak & top speed kencang di arteri',
    isStarter: false,
    price: 420000,
    speedBonus: 0.72,
    accelMult: 1.24,
    turnMult: 1.04,
    floodMitigation: 0.12,
  },
];

export interface HelmetStyleSpec {
  id: HelmetStyleId;
  name: string;
  tagline: string;
  price: number;
}

export const HELMET_STYLES: HelmetStyleSpec[] = [
  {
    id: 'standar',
    name: 'Half-Face Ojol',
    tagline: 'Ringan & praktis buat narik harian keliling kota',
    price: 0,
  },
  {
    id: 'bogo',
    name: 'Bogo Retro',
    tagline: 'Batok bulat klasik dengan kaca cembung & lis kulit',
    price: 38000,
  },
  {
    id: 'fullface',
    name: 'Full-Face Racing',
    tagline: 'Moncong pelindung penuh & visor gelap aerodinamis',
    price: 65000,
  },
  {
    id: 'trail',
    name: 'Helm Cross Peak',
    tagline: 'Pet panjang off-road dengan tali goggle kontras',
    price: 72000,
  },
];

export interface JacketStyleSpec {
  id: JacketStyleId;
  name: string;
  tagline: string;
  price: number;
}

export const JACKET_STYLES: JacketStyleSpec[] = [
  {
    id: 'ojol',
    name: 'Jaket Ojol Reflektif',
    tagline: 'Garis reflektif terang, ciri khas kurir Sinarjaya',
    price: 0,
  },
  {
    id: 'bomber',
    name: 'Bomber Street',
    tagline: 'Kerah rib tebal, saku depan & potongan kasual kota',
    price: 45000,
  },
  {
    id: 'parka',
    name: 'Parka Anti-Hujan',
    tagline: 'Tudung belakang lipat & kancing depan tahan gerimis',
    price: 68000,
  },
  {
    id: 'racing',
    name: 'Jaket Touring Balap',
    tagline: 'Bantalan bahu kontras & strip balap ganda di dada',
    price: 92000,
  },
];

export const REPAINT_BIKE_COST = 10000;
export const REPAINT_JACKET_COST = 8000;
export const REPAINT_HELMET_COST = 7000;

export const JACKET_SWATCHES = [
  { id: 'hijau', label: 'Hijau Kurir', hex: '#1f6e52' },
  { id: 'amber', label: 'Kuning Kunyit', hex: '#c78122' },
  { id: 'biru', label: 'Biru Langit', hex: '#285e96' },
  { id: 'bata', label: 'Merah Bata', hex: '#a84239' },
  { id: 'plum', label: 'Ungu Senja', hex: '#64468a' },
  { id: 'karbon', label: 'Hitam Karbon', hex: '#272e3a' },
  { id: 'army', label: 'Hijau Army', hex: '#4d5c38' },
] as const;

export const BIKE_COLOR_SWATCHES = [
  { id: 'toska', label: 'Toska Klasik', hex: '#2b7a62' },
  { id: 'krem', label: 'Krem Retro', hex: '#d4c3a3' },
  { id: 'merah', label: 'Merah Marun', hex: '#9e3b35' },
  { id: 'biru', label: 'Biru Navy', hex: '#2c4c78' },
  { id: 'hitam', label: 'Hitam Doff', hex: '#2c3340' },
  { id: 'kuning', label: 'Kuning Sport', hex: '#d8a324' },
  { id: 'putih', label: 'Putih Mutiara', hex: '#e4e8ee' },
] as const;

export const HELMET_COLOR_SWATCHES = [
  { id: 'amber', label: 'Kuning Kurir', hex: '#e89b3c' },
  { id: 'hijau', label: 'Hijau Sinar', hex: '#1f6e52' },
  { id: 'hitam', label: 'Hitam Doff', hex: '#242933' },
  { id: 'putih', label: 'Putih Glossy', hex: '#e7ebf0' },
  { id: 'merah', label: 'Merah Balap', hex: '#b83a32' },
  { id: 'biru', label: 'Biru Cobalt', hex: '#285e96' },
  { id: 'krem', label: 'Krem Retro', hex: '#cbb693' },
] as const;

export const INITIAL_DEBT_ITEMS: DebtItem[] = [
  {
    id: 'debt_init_motor',
    title: 'Cicilan DP Motor Pertama',
    creditor: 'Dealer Motor Sinarjaya',
    originalAmount: 200000,
    remainingAmount: 200000,
    category: 'awal',
  },
  {
    id: 'debt_init_modal',
    title: 'Pinjaman Jaket, Helm & Box Kurir',
    creditor: 'Bang Hendra (Senior Ojol)',
    originalAmount: 100000,
    remainingAmount: 100000,
    category: 'awal',
  },
  {
    id: 'debt_init_listrik',
    title: 'Tunggakan Listrik & Air',
    creditor: 'Ibu Kontrakan RT 04',
    originalAmount: 50000,
    remainingAmount: 50000,
    category: 'awal',
  },
];

export interface IntroCutsceneBeat {
  tag: string;
  title: string;
  caption: string;
  durationSec: number;
  inBedroom: boolean;
  camFrom: { x: number; y: number; z: number };
  camTo: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
}

export const INTRO_CUTSCENE_BEATS: IntroCutsceneBeat[] = [
  {
    tag: 'PROLOG 1 / 3',
    title: 'Pagi Pertama di Kota Sinarjaya',
    caption:
      'Sewa kontrakan Rp150.000/minggu dan tagihan awal Rp350.000 menunggu untuk kamu lunasi lewat narik harian.',
    durationSec: 10.5,
    inBedroom: true,
    camFrom: { x: 263.6, y: 3.1, z: 3.4 },
    camTo: { x: 262.4, y: 2.5, z: 2.3 },
    lookAt: { x: 260.4, y: 1.15, z: -1.1 },
  },
  {
    tag: 'PROLOG 2 / 3',
    title: 'Ikuti Peta & Jaga Motor',
    caption:
      'Ambil order (Y), ikuti arah panah GPS di peta, mampir jajan (G) saat lapar, dan upgrade sparepart di Bengkel (B).',
    durationSec: 11.5,
    inBedroom: true,
    camFrom: { x: 262.8, y: 2.4, z: 1.6 },
    camTo: { x: 261.2, y: 2.2, z: 2.8 },
    lookAt: { x: 261.5, y: 1.45, z: -2.2 },
  },
  {
    tag: 'PROLOG 3 / 3',
    title: 'Saatnya Mulai Narik!',
    caption:
      'Motormu sudah siap di depan Kontrakan RT 04. Nyalakan mesin dan jelajahi jalanan Kota Sinarjaya!',
    durationSec: 10.5,
    inBedroom: false,
    camFrom: { x: 74.2, y: 7.4, z: 60.5 },
    camTo: { x: 72.8, y: 6.4, z: 59.2 },
    lookAt: { x: 69.0, y: 0.9, z: 54.6 },
  },
];

// Non-repeating story events triggered when remaining debt reaches <= 10%.
export const PLOT_TWIST_DECK: PlotTwistEvent[] = [
  {
    id: 'twist_hp_hujan',
    category: 'musibah',
    title: 'HP Ojol Nyemplung Genangan!',
    story:
      'Saat hampir lunas, HP kesayangan malah jatuh ke genangan hujan dan layarnya retak parah. Mau tidak mau ambil cicilan HP 5G baru supaya tetap bisa narik!',
    debtAdded: 400000,
    creditor: 'Konter HP Sinarjaya (Cicilan 5G)',
    badge: 'Pejuang Cicilan 5G',
    perkId: 'sinyal_5g',
    perkLabel: 'Sinyal 5G (+10% peluang order cepat / Gacor)',
  },
  {
    id: 'twist_racun_modif',
    category: 'godaan',
    title: 'Kena Racun Modif Kang Ujang!',
    story:
      'Melihat saldo mulai aman, Kang Ujang langsung menawari paket kredit shockbreaker empuk & velg racing: "Cicil aja bro, mumpung akun lagi gacor!"',
    debtAdded: 380000,
    creditor: 'Bengkel Kang Ujang (Kredit Modif)',
    badge: 'Korban Racun Modif',
    perkId: 'modif_motor',
    perkLabel: 'Modif Suspensi (Aksesoris motor + belokan makin mantap)',
  },
  {
    id: 'twist_kampung',
    category: 'musibah',
    title: 'Kiriman Darurat ke Kampung',
    story:
      'Ibu menelepon dari kampung: atap dapur bocor dan adik butuh biaya buku sekolah. Kamu langsung kirim dana talangan demi keluarga.',
    debtAdded: 300000,
    creditor: 'Koperasi Ojol (Talangan Kampung)',
    badge: 'Pahlawan Keluarga',
    perkId: 'doa_ibu',
    perkLabel: 'Doa Ibu (+5% bonus tip setiap antaran tepat waktu)',
  },
  {
    id: 'twist_jaket_badai',
    category: 'godaan',
    title: 'Promo Kilat Helm Retro & Jaket Anti-Badai',
    story:
      'Ada promo helm full-face retro dan jaket waterproof kelas berat yang bisa dicicil tanpa DP. Tangan langsung gatal klik beli!',
    debtAdded: 280000,
    creditor: 'Distro Sinar (Cicilan Apparel)',
    badge: 'Gaya Tetap Nomor Satu',
    perkId: 'jaket_badai',
    perkLabel: 'Jaket Anti-Badai (Kebal penurunan stamina ekstra saat hujan)',
  },
  {
    id: 'twist_renov_kontrakan',
    category: 'musibah',
    title: 'Ibu Kontrakan Renovasi & Pasang Wi-Fi',
    story:
      'Ibu Kontrakan mengganti keramik kamar dan memasang Wi-Fi kencang. Ada iuran renovasi ringan yang bisa dicicil sambil narik.',
    debtAdded: 250000,
    creditor: 'Ibu Kontrakan RT 04 (Iuran Renovasi)',
    badge: 'Anak Kos Sejati',
    perkId: 'kasur_empuk',
    perkLabel: 'Tidur Nyenyak (Stamina pagi penuh 100% + penurunan lebih hemat)',
  },
  {
    id: 'twist_nabrak_tikungan',
    category: 'musibah',
    title: 'Diserempet Pengendara Ugal-ugalan!',
    story:
      'Di tikungan sempit kamu diserempet pengendara yang langsung kabur. Motor harus turun mesin darurat dan beli obat urut.',
    debtAdded: 350000,
    creditor: 'Bengkel Darurat (Turun Mesin)',
    badge: 'Tahan Banting Aspal',
    perkId: 'asuransi_jalan',
    perkLabel: 'Rangka Diperkuat (-25% kerusakan motor saat benturan)',
  },
  {
    id: 'twist_kredit_motor',
    category: 'godaan',
    title: 'Tawaran Kredit Motor Impian DP Ringan',
    story:
      'Dealer dekat Arteri Barat menawarkan skema tukar-tambah kredit motor impian dengan angsuran harian. Susah menolak mumpung lagi semangat!',
    debtAdded: 450000,
    creditor: 'Dealer Arteri Barat (Tukar-Tambah)',
    badge: 'Pejuang Cicilan Abadi',
    perkId: 'kredit_motor',
    perkLabel: 'Akselerasi Prima (+0.25 kecepatan puncak permanen)',
  },
];

export const DAY_NAMES = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
] as const;

export const ZONE_LABELS: Record<ZoneId, string> = {
  utara: 'Bukit Sinar Utara',
  pusat: 'Koridor Sinar & Bunderan',
  barat: 'Arteri Melati Barat',
  timur: 'Gang RT 04 & Kontrakan',
  selatan: 'Pasar Sinar Selatan',
};

export const WEATHER_LABELS: Record<WeatherPhaseId, string> = {
  pagi: 'Pagi Cerah',
  siang: 'Siang Terik',
  sore_hujan: 'Hujan (+30%)',
  banjir: 'Hujan Deras (+30%)',
  senja: 'Senja Gerimis',
  malam: 'Malam Sinarjaya',
  larut: 'Lembur Malam',
};

// Automatic clock starts 08:00, triggers 22:00 rest advisory barrier, hard-stops at 24:00 midnight.
export const SHIFT_START_HOUR = 8.0;
export const SHIFT_REST_HOUR = 22.0;
export const SHIFT_HARD_END_HOUR = 24.0;
export const SHIFT_HOURS_PER_REAL_SEC = 16.0 / 340.0;

export interface UpgradeSpec {
  key: UpgradeKey;
  name: string;
  shortTag: string;
  description: string;
  effectPerLevel: string;
  tierNames: [string, string, string];
  costs: [number, number, number];
}

export const UPGRADE_SPECS: UpgradeSpec[] = [
  {
    key: 'knalpot',
    name: 'Knalpot',
    shortTag: 'Suara & Banjir',
    description: 'Ubah karakter suara mesin & tahan genangan.',
    effectPerLevel: 'Lv1 Bobokan, Lv2 Racing Bass, Lv3 Brong Sport',
    tierNames: ['Bobokan Halus', 'Racing Bass', 'Brong Sport'],
    costs: [35000, 75000, 130000],
  },
  {
    key: 'helm',
    name: 'Helm Pelindung',
    shortTag: 'Safety & Gaya',
    description: 'Tampilan helm baru & lindungi saat terjatuh.',
    effectPerLevel: 'Bangun lebih cepat & kurangi penalti rating jatuh',
    tierNames: ['Half-Face Visor', 'Full-Face', 'Touring Pro'],
    costs: [30000, 65000, 110000],
  },
  {
    key: 'mesin',
    name: 'Mesin & CVT',
    shortTag: 'Tarikan & Irit',
    description: 'Top speed, akselerasi tanjakan & hemat bensin.',
    effectPerLevel: '+0.35 top speed, +1.0 akselerasi, -8% bensin/lv',
    tierNames: ['Tune-Up CVT', 'Bore-Up Harian', 'Racing Turbo'],
    costs: [45000, 95000, 165000],
  },
  {
    key: 'ban',
    name: 'Ban Tubeless',
    shortTag: 'Grip & Kontrol',
    description: 'Stabil di jalan basah & tikungan Bunderan.',
    effectPerLevel: '+10% grip hujan & +0.35 batas aman benturan/lv',
    tierNames: ['Tubeless Harian', 'Anti-Selip Basah', 'Soft Compound'],
    costs: [35000, 75000, 130000],
  },
  {
    key: 'suspensi',
    name: 'Suspensi & Rem',
    shortTag: 'Awet Motor',
    description: 'Redam lubang jalan & rem jauh lebih pakem.',
    effectPerLevel: '-25% damage benturan & lubang, rem +12%/lv',
    tierNames: ['Shock Empuk', 'Cakram Ganda', 'Suspensi Pro'],
    costs: [38000, 80000, 140000],
  },
  {
    key: 'tas',
    name: 'Box & Rak Kurir',
    shortTag: 'Paket Aman',
    description: 'Paket pecah belah awet & waktu antar lebih lega.',
    effectPerLevel: '+4 dtk waktu antar & +1 ketahanan pecah belah/lv',
    tierNames: ['Tas Thermal', 'Box Fiber', 'Box Cargo Pro'],
    costs: [32000, 70000, 125000],
  },
  {
    key: 'lampu',
    name: 'Lampu LED & Klakson',
    shortTag: 'Terang & Lantang',
    description: 'Sorot malam makin terang & klakson lebih jauh mengusir begal.',
    effectPerLevel: '+35% jangkauan klakson & sorot LED lebih terang/lv',
    tierNames: ['LED Putih', 'Projie Biled', 'Laser Tourer'],
    costs: [32000, 68000, 118000],
  },
  {
    key: 'tangki',
    name: 'Tangki Jumbo & Eco',
    shortTag: 'Super Irit',
    description: 'Bensin jauh lebih awet untuk narik seharian tanpa antre SPBU.',
    effectPerLevel: '-14% konsumsi bensin & tangki touring cadangan/lv',
    tierNames: ['Injeksi Eco', 'Tangki +30%', 'Touring Jumbo'],
    costs: [36000, 76000, 132000],
  },
];

export interface PackageCatalogEntry {
  type: PackageType;
  label: string;
  items: string[];
  baseReward: number;
  fastTip: number;
  timerSec: number;
  baseIntegrity: number;
}

export const PACKAGE_CATALOG: Record<PackageType, PackageCatalogEntry> = {
  reguler: {
    type: 'reguler',
    label: 'Paket Reguler',
    items: [
      'Kaus Distro Sinar',
      'Buku Novel Pasar Lama',
      'Sepatu Kulit Sinarjaya',
      'Jaket Kanvas Bukit Sinar',
    ],
    baseReward: 15000,
    fastTip: 5000,
    timerSec: 40,
    baseIntegrity: 99,
  },
  makanan: {
    type: 'makanan',
    label: 'Kuliner PKL',
    items: [
      'Batagor Kuah Panas',
      'Seblak Ceker Level 3',
      'Pecel Lele Balai Menara',
      'Martabak Pasar Malam',
      'Cilok Bumbu Kacang & Es Teh',
    ],
    baseReward: 19000,
    fastTip: 7500,
    timerSec: 38,
    baseIntegrity: 99,
  },
  pecah_belah: {
    type: 'pecah_belah',
    label: 'Pecah Belah',
    items: [
      'Keramik Kampung Melati',
      'Lampu Kaca Antik',
      'Toples Kue Kering',
      'Gelas Kopi V60',
    ],
    baseReward: 22000,
    fastTip: 8500,
    timerSec: 42,
    baseIntegrity: 3,
  },
};

export const OJEK_PASSENGER_LABELS = [
  'Antar Pelajar Sekolah',
  'Ojek Warga ke Pasar',
  'Antar Karyawan ke Balai',
  'Ojek Santai ke Sinarjaya',
  'Antar Pulang ke Kampung',
];

export const GHOST_LEGEND_ENTRIES = [
  {
    title: 'Penumpang Beringin Bukit Sinar',
    line: 'Turunin di dekat pohon beringin kosong ujung sana aja ya...',
  },
  {
    title: 'Nonik Pucat Tepi Sinar Timur',
    line: 'Rumah saya gelap di ujung sungai... jangan nengok ke belakang ya...',
  },
  {
    title: 'Bayangan Ujung Gang Melati',
    line: 'Sudah malam banget ya Bang... terima kasih sudah mau nganter...',
  },
];

export const CUSTOMER_NAMES = [
  'Teh Nisa',
  'Kang Dede',
  'Teh Rina',
  'Mang Asep',
  'Teh Sinta',
  'Kang Fajar',
  'Bu Yanti',
  'Kang Rizky',
  'Teh Putri',
  'Pak Hendra',
  'Kang Ilham',
  'Teh Lala',
];

export const MERCHANT_NAMES = [
  'Mang Dadang',
  'Teh Imas',
  'Ko Ahong',
  'Bu Tati',
  'Kang Cecep',
  'Mang Ocep',
];

export const ANGRY_LINES: Record<PackageType, string[]> = {
  reguler: [
    'TELAT BANG! Rating turun nih!',
    'Lama banget, paketnya baru nyampe!',
    'Ditungguin dari tadi, telat banget!',
  ],
  makanan: [
    'Keburu dingin ini makanannya!',
    'TELAT! Batagornya udah lembek nih!',
    'Es tehnya udah cair semua!',
  ],
  pecah_belah: [
    'TELAT! Udah nunggu lama banget!',
    'Aduh lama pisan, padahal acara udah mulai!',
    'Telat banget, potongan ongkir ya!',
  ],
};

export const HAPPY_LINES = [
  'Makasih banyak, cepat banget!',
  'Mantap, bintang 5 langsung!',
  'Nuhun pisan, aman sentosa!',
  'Pas banget datangnya, makasih ya!',
];

export const PICKUP_LINES = [
  'Nih paketnya, hati-hati banyak parkir pinggir jalan!',
  'Sip, langsung gas sebelum dingin ya!',
  'Beres, cek bensin juga sebelum sore biar gak antre di SPBU!',
  'Kalau udah jam 10 malam mending pulang ke kontrakan ya!',
];

export const RIVAL_OJOL_PROFILES = [
  { id: 'ojol_1', name: 'Kang Udin', brand: 'GokilJek', jacket: '#2ea853', helmet: '#248f44', bike: '#23362a', skin: '#d9a47c', hair: '#1d1816' },
  { id: 'ojol_2', name: 'Teh Maya', brand: 'OrenKurir', jacket: '#e06d24', helmet: '#c75914', bike: '#3b2920', skin: '#e8b994', hair: '#241a16' },
  { id: 'ojol_3', name: 'Mang Dani', brand: 'KilatExpress', jacket: '#2f6db0', helmet: '#21528a', bike: '#202c3d', skin: '#d49e76', hair: '#1c1816' },
  { id: 'ojol_4', name: 'Kang Raka', brand: 'GokilJek', jacket: '#2ea853', helmet: '#1f7a3a', bike: '#29352c', skin: '#e2b18c', hair: '#211b17' },
  { id: 'ojol_5', name: 'Kang Ojan', brand: 'OrenKurir', jacket: '#e06d24', helmet: '#d97626', bike: '#3d2a22', skin: '#d8a27c', hair: '#1b1715' },
  { id: 'ojol_6', name: 'Teh Dewi', brand: 'KilatExpress', jacket: '#2f6db0', helmet: '#2b5f9c', bike: '#243242', skin: '#ecc09e', hair: '#291e18' },
];

export function getAccountTier(rating: number): AccountTier {
  if (rating >= 4.6) return 'gacor';
  if (rating >= 3.6) return 'normal';
  return 'anyep';
}

export function getPopulationFactorForHour(hour: number, isWeekend = false): number {
  if (isWeekend) {
    if (hour >= 22.5) return 0.16;
    if (hour >= 21.0) return 0.42;
    if (hour >= 19.0) return 0.76;
    if (hour >= 15.0) return 1.0;
    if (hour >= 11.0) return 0.84;
    return 0.82;
  }
  if (hour >= 22.0) return 0.08;
  if (hour >= 20.5) return 0.22;
  if (hour >= 19.25) return 0.44;
  if (hour >= 15.0) return 1.0;
  if (hour >= 11.0) return 0.76;
  return 0.86;
}

export function isSpbuRushHour(hour: number): boolean {
  return (hour >= 8.0 && hour <= 9.5) || (hour >= 16.5 && hour <= 18.5);
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return `Rp${rounded.toLocaleString('id-ID')}`;
}

export function getWeekendMultiplier(dayIndex: number): number {
  if (dayIndex === 5) return 1.5;
  if (dayIndex === 6) return 2.0;
  return 1.0;
}
