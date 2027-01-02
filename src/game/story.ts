import type {
  ActiveHotspotZone,
  EndingChoiceId,
  OrderType,
  PackageType,
  RoadDilemmaEvent,
  RoadDilemmaOption,
  SaveData,
  StoryChapterDef,
  StoryCharacterId,
  StoryProgressState,
  StoryQuestDef,
  TupoTier,
} from '../types';
import { GRID_SIZE, TILE_SIZE, WORLD_HALF } from './constants';

function gridPos(gx: number, gz: number): { x: number; z: number } {
  const cx = Math.max(0, Math.min(GRID_SIZE - 1, gx));
  const cz = Math.max(0, Math.min(GRID_SIZE - 1, gz));
  return {
    x: -WORLD_HALF + (cx + 0.5) * TILE_SIZE,
    z: -WORLD_HALF + (cz + 0.5) * TILE_SIZE,
  };
}

// --- TAHAP 1: TUPO (TUTUP POIN HARIAN) & ZONA GACOR DINAMIS ---

export const TUPO_TIERS: TupoTier[] = [
  { tier: 1, label: 'Tupo Perunggu', pointsRequired: 5, bonusCash: 15000 },
  { tier: 2, label: 'Tupo Perak', pointsRequired: 10, bonusCash: 30000 },
  { tier: 3, label: 'Tupo Emas', pointsRequired: 16, bonusCash: 55000 },
];

export function computeOrderTupoPoints(
  orderType: OrderType,
  packageType: PackageType,
  rainSurge: boolean
): number {
  if (orderType === 'story_quest' || orderType === 'batch' || orderType === 'heavy_cargo') {
    return 3;
  }
  if (orderType === 'terminal_express' || orderType === 'ghost_ojek') {
    return 2;
  }
  if (packageType === 'pecah_belah' || packageType === 'makanan' || rainSurge) {
    return 2;
  }
  return 1;
}

export function awardTupoPoints(
  save: SaveData,
  pointsEarned: number
): { newlyClaimed: TupoTier[]; totalBonusCash: number; nextTier: TupoTier | null } {
  const add = Math.max(0, Math.round(pointsEarned));
  save.story.dailyTupoPoints += add;
  const newlyClaimed: TupoTier[] = [];
  let totalBonusCash = 0;

  for (const t of TUPO_TIERS) {
    if (
      save.story.dailyTupoPoints >= t.pointsRequired &&
      save.story.dailyTupoClaimedTier < t.tier
    ) {
      save.story.dailyTupoClaimedTier = t.tier;
      save.cash += t.bonusCash;
      totalBonusCash += t.bonusCash;
      if (t.tier === 3) {
        save.rating = Math.min(5.0, Number((save.rating + 0.12).toFixed(2)));
      }
      newlyClaimed.push(t);
    }
  }

  const nextTier = TUPO_TIERS.find((t) => t.tier > save.story.dailyTupoClaimedTier) ?? null;
  return { newlyClaimed, totalBonusCash, nextTier };
}

export function getNextTupoTier(story: StoryProgressState): TupoTier | null {
  return TUPO_TIERS.find((t) => t.tier > story.dailyTupoClaimedTier) ?? null;
}

export function getActiveHotspotForTime(hour: number, dayIndex: number): ActiveHotspotZone {
  const isWeekend = dayIndex >= 5;
  if (hour >= 22.0) {
    const p = gridPos(53.5, 47.5);
    return {
      id: 'hot_lembur',
      label: 'Koridor Malam & Arteri',
      zone: 'pusat',
      x: p.x,
      z: p.z,
      radius: 26,
      bonusMult: 1.25,
      reason: 'Order malam & penumpang lembur ramai',
    };
  }
  if (isWeekend && hour >= 15.0 && hour < 21.0) {
    const p = gridPos(52.0, 59.0);
    return {
      id: 'hot_weekend_kopdar',
      label: 'Basecamp Kopdar & Kopi Senja',
      zone: 'pusat',
      x: p.x,
      z: p.z,
      radius: 24,
      bonusMult: 1.25,
      reason: 'Akhir pekan ramai nongkrong & jajan',
    };
  }
  if (hour < 10.5) {
    const p = gridPos(48.0, 14.0);
    return {
      id: 'hot_pagi_sekolah',
      label: 'Sekolah Negeri & Pasar Pagi',
      zone: 'utara',
      x: p.x,
      z: p.z,
      radius: 26,
      bonusMult: 1.25,
      reason: 'Jam masuk sekolah & belanja pagi',
    };
  }
  if (hour < 14.5) {
    const p = gridPos(26.0, 54.0);
    return {
      id: 'hot_siang_material',
      label: 'TB. Sinar Bangunan & Arteri',
      zone: 'barat',
      x: p.x,
      z: p.z,
      radius: 25,
      bonusMult: 1.25,
      reason: 'Kiriman material proyek & makan siang',
    };
  }
  if (hour < 18.5) {
    const p = gridPos(24.0, 76.0);
    return {
      id: 'hot_sore_terminal',
      label: 'Terminal Bus & Pasar Selatan',
      zone: 'selatan',
      x: p.x,
      z: p.z,
      radius: 26,
      bonusMult: 1.25,
      reason: 'Kedatangan bus AKAP & jam pulang kerja',
    };
  }
  const p = gridPos(44.0, 82.0);
  return {
    id: 'hot_malam_kuliner',
    label: 'Sentra Kuliner Pasar Selatan',
    zone: 'selatan',
    x: p.x,
    z: p.z,
    radius: 25,
    bonusMult: 1.25,
    reason: 'Ramai pesanan kuliner malam & warung',
  };
}

export function isPointInHotspot(
  x: number,
  z: number,
  hotspot: ActiveHotspotZone
): boolean {
  return Math.hypot(x - hotspot.x, z - hotspot.z) <= hotspot.radius;
}

// --- TAHAP 2: ALUR CERITA 5 BAB, TOKOH KOTA & MISI CHAT HP ---

export const STORY_CHARACTER_META: Record<
  StoryCharacterId,
  { name: string; role: string; locationHint: string }
> = {
  ibu_kontrakan: {
    name: 'Ibu Kontrakan',
    role: 'Pemilik Kontrakan RT 04',
    locationHint: 'Gang Tikus RT 04',
  },
  bang_hendra: {
    name: 'Bang Hendra',
    role: 'Senior Ojol Sinarjaya',
    locationHint: 'Pangkalan Ojol Utara',
  },
  kang_ujang: {
    name: 'Kang Ujang',
    role: 'Montir Bengkel Andalan',
    locationHint: 'Bengkel Kang Ujang',
  },
  bu_tati: {
    name: 'Bu Tati',
    role: 'Pemilik Warung Makan',
    locationHint: 'Warung Pasar Selatan',
  },
  mandor_material: {
    name: 'Mandor Darto',
    role: 'Mandor TB. Sinar Bangunan',
    locationHint: 'TB. Sinar Bangunan',
  },
  kernet_terminal: {
    name: 'Mang Yoyo',
    role: 'Kernet Bus AKAP',
    locationHint: 'Terminal Bus Sinarjaya',
  },
  kang_udin: {
    name: 'Kang Udin',
    role: 'Rival Senior GokilJek',
    locationHint: 'Koridor Sinar',
  },
};

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    chapter: 1,
    code: 'BAB 1 / 5',
    title: 'Anak Baru Gang RT 04',
    subtitle: 'Mulai dari nol dengan motor pertama dan pinjaman modal.',
    summary:
      'Kamu baru saja menapak di Kota Sinarjaya. Ibu Kontrakan menanti uang sewa tepat waktu, sementara Bang Hendra mengenalkan ritme jalanan dari pagi sampai malam.',
    goalText: 'Selesaikan 1 misi pesan tokoh atau antar 5 order untuk naik ke Bab 2.',
  },
  {
    chapter: 2,
    code: 'BAB 2 / 5',
    title: 'Kenalan Warga & Langganan VIP',
    subtitle: 'Mulai dipercaya pedagang warung, bengkel, dan pelanggan tetap.',
    summary:
      'Warga RT 04 hingga Pasar Selatan mulai hafal suara knalpotmu. Bu Tati dan Kang Ujang punya titipan khusus yang membuka jaringan pelanggan tetap.',
    goalText: 'Selesaikan total 3 misi tokoh atau 12 order untuk naik ke Bab 3.',
  },
  {
    chapter: 3,
    code: 'BAB 3 / 5',
    title: 'Panas Aspal & Tantangan Rival',
    subtitle: 'Kargo berat, jadwal bus ketat, dan persaingan sehat di jalan.',
    summary:
      'Namamu mulai sering disebut di pangkalan. Mandor TB. Sinar Bangunan, Terminal Bus, hingga rival lama Kang Udin ingin menguji seberapa tangguh kamu di rute tersibuk.',
    goalText: 'Selesaikan total 5 misi tokoh atau 20 order untuk naik ke Bab 4.',
  },
  {
    chapter: 4,
    code: 'BAB 4 / 5',
    title: 'Surat yang Tertunda di Sinarjaya',
    subtitle: 'Benang merah di balik bisik-bisik malam para pengemudi.',
    summary:
      'Obrolan di Warkop Mang Oding mengungkap bahwa kisah penumpang malam Kota Sinarjaya ternyata berawal dari sepucuk titipan lama seorang kurir tua yang belum sempat sampai.',
    goalText: 'Selesaikan misi "Surat yang Tertunda" di HP untuk membuka Bab 5.',
  },
  {
    chapter: 5,
    code: 'BAB 5 / 5',
    title: 'Legenda Aspal Kota Sinarjaya',
    subtitle: 'Dari perantau baru menjadi sosok andalan seluruh kota.',
    summary:
      'Perjalananmu sudah dikenal dari Bukit Utara sampai Pasar Selatan. Kini saatnya memilih langkah besar berikutnya, sambil tetap bebas menelusuri jalanan Kota Sinarjaya.',
    goalText: 'Pilih tujuan akhirmu di tab Kisah & HP (game tetap bisa dilanjutkan bebas).',
  },
];

export const STORY_QUESTS: StoryQuestDef[] = [
  {
    id: 'quest_ibu_obat',
    chapter: 1,
    senderId: 'ibu_kontrakan',
    senderName: 'Ibu Kontrakan',
    senderRole: 'Pemilik Kontrakan RT 04',
    title: 'Titipan Obat Pegal Ibu Kontrakan',
    chatMessage:
      'Nak, lutut Ibu lagi kumat habis ngepel teras. Tolong ambilkan obat gosok di Klinik 24J terus antar ke RT 04 ya, nanti Ibu kasih ongkos lebih plus gorengan hangat.',
    completionReply:
      'Makasih banyak ya Nak! Baru sebentar di sini tapi sudah bisa diandalkan. Jangan lupa makan sebelum sore.',
    orderKind: 'package',
    itemLabel: 'Obat Gosok & Vitamin Ibu Kontrakan',
    pickupSpotId: 'c_barat_klinik',
    dropSpotId: 'c_gang_kosan',
    reward: 22000,
    tupoPoints: 3,
    affinityGain: 2,
    badge: 'Anak Kos Kesayangan',
  },
  {
    id: 'quest_hendra_kopi',
    chapter: 1,
    senderId: 'bang_hendra',
    senderName: 'Bang Hendra',
    senderRole: 'Senior Ojol Sinarjaya',
    title: 'Kopi Panas untuk Pangkalan Utara',
    chatMessage:
      'Bro, saya lagi nunggu penumpang di Pangkalan Cemara tapi mata udah sepet banget. Tolong belikan kopi dari Kafe Kencana dong, sekalian saya ajarin baca Zona Gacor di peta!',
    completionReply:
      'Mantap! Cepat dan masih hangat. Ingat ya, pantau lingkaran emas Zona Gacor di peta biar orderan gak pernah anyep.',
    orderKind: 'package',
    itemLabel: '2 Gelas Kopi Susu Gula Aren',
    pickupSpotId: 'm_kencana_kopi',
    dropSpotId: 'c_cemara_timur',
    reward: 24000,
    tupoPoints: 3,
    affinityGain: 2,
  },
  {
    id: 'quest_tati_rantang',
    chapter: 2,
    senderId: 'bu_tati',
    senderName: 'Bu Tati',
    senderRole: 'Warung Makan Pasar Selatan',
    title: 'Rantang Katering Balai Menara',
    chatMessage:
      'Kang, Ibu dapat pesanan 10 porsi nasi rames untuk rapat di Balai Menara! Antarnya hati-hati ya jangan sampai tumpah, kalau tepat waktu kamu jadi langganan tetap warung Ibu.',
    completionReply:
      'Alhamdulillah rapih semua! Mulai sekarang kalau ada orderan dari Warung Bu Tati, Ibu kasih tip ekstra buat kamu.',
    orderKind: 'package',
    itemLabel: 'Rantang Katering 10 Porsi Bu Tati',
    pickupSpotId: 'm_selatan_warung',
    dropSpotId: 'c_balai',
    reward: 28000,
    tupoPoints: 3,
    affinityGain: 2,
    badge: 'Kurir Andalan Bu Tati',
  },
  {
    id: 'quest_ujang_kunci',
    chapter: 2,
    senderId: 'kang_ujang',
    senderName: 'Kang Ujang',
    senderRole: 'Bengkel Kang Ujang',
    title: 'Kargo Sparepart dari TB. Sinar Bangunan',
    chatMessage:
      'Bro! Kompresor bengkel jebol dan kuncinya ketinggalan di TB. Sinar Bangunan. Tolong angkutin ke bengkel dekat Kopdar ya. Agak berat di motor, hindari lubang jalan!',
    completionReply:
      'Gokil, tepat waktu banget! Besok-besok kalau servis di tempat saya, kamu udah saya anggap saudara sendiri.',
    orderKind: 'heavy_cargo',
    itemLabel: 'Peti Kunci & Kompresor Kang Ujang',
    pickupSpotId: 'm_barat_material',
    dropSpotId: 'c_konter',
    reward: 32000,
    tupoPoints: 3,
    affinityGain: 2,
    badge: 'Penakluk Kargo Berat',
  },
  {
    id: 'quest_terminal_vip',
    chapter: 3,
    senderId: 'kernet_terminal',
    senderName: 'Mang Yoyo',
    senderRole: 'Kernet Bus AKAP Sinarjaya',
    title: 'Kejar Bus AKAP Terakhir!',
    chatMessage:
      'Kang! Ada penumpang ketinggalan tas dokumen penting di Balai Menara padahal Bus AKAP Biru mau berangkat sebentar lagi. Kebut aman ke Terminal Bus, ongkosnya gede!',
    completionReply:
      'PAS BANGET! Busnya baru mau nutup pintu! Penumpangnya nitip uang terima kasih besar buat kamu, Kang!',
    orderKind: 'terminal_express',
    itemLabel: 'Tas Dokumen Penumpang Bus AKAP',
    pickupSpotId: 'c_balai',
    dropSpotId: 'c_barat_terminal',
    reward: 36000,
    tupoPoints: 3,
    affinityGain: 2,
    badge: 'Kilat Terminal Sinarjaya',
  },
  {
    id: 'quest_grosir_batch',
    chapter: 3,
    senderId: 'kang_udin',
    senderName: 'Kang Udin',
    senderRole: 'Rival Senior GokilJek',
    title: 'Tantangan Borongan 2 Tujuan',
    chatMessage:
      'Katanya kamu lagi naik daun ya? Coba buktiin! Ambil order borongan 2 tujuan sekaligus dari Sinarmart Grosir Utara ke Kafe Cemara lalu ke Apotek Sehat. Kalau tembus, saya akuin kamu jago.',
    completionReply:
      'Wah, salut deh! Ternyata bukan cuma hoki, ritme kamu di jalanan emang rapi. Kapan-kapan kita ngopi bareng di Warkop.',
    orderKind: 'batch',
    itemLabel: 'Paket Borongan 2 Kardus Grosir',
    pickupSpotId: 'm_selatan_grosir',
    dropSpotId: 'c_cemara_kafe',
    secondDropSpotId: 'c_apotek',
    reward: 42000,
    tupoPoints: 3,
    affinityGain: 3,
    badge: 'Diakui Para Rival',
  },
  {
    id: 'quest_misteri_surat',
    chapter: 4,
    senderId: 'mandor_material',
    senderName: 'Mandor Darto',
    senderRole: 'Mandor TB. Sinar Bangunan',
    title: 'Surat yang Tertunda di Kota Sinarjaya',
    chatMessage:
      'Kang, waktu bongkar gudang tua dekat Balai kami nemu tas kulit kurir pos tahun 90-an berisi sepucuk surat untuk keluarga di dekat Masjid Agung. Mungkin ini alasan cerita malam di kota kita belum tenang. Mau bantu antar?',
    completionReply:
      'Keluarga penerima sampai berkaca-kaca membacanya. Terima kasih sudah menuntaskan amanah lama itu, Kang. Jalanan malam Sinarjaya terasa lebih damai sekarang.',
    orderKind: 'package',
    itemLabel: 'Surat Tua Bertinta Pudar (Amanah 1994)',
    pickupSpotId: 'c_balai',
    dropSpotId: 'c_gang_mushola',
    reward: 48000,
    tupoPoints: 3,
    affinityGain: 3,
    badge: 'Penjaga Cerita Sinarjaya',
  },
];

// --- TAHAP 3: DILEMA JALANAN & EVENT SLICE-OF-LIFE ---

export const ROAD_DILEMMAS: RoadDilemmaEvent[] = [
  {
    id: 'dil_titip_esteh',
    tag: 'MOMEN JALANAN',
    title: 'Pelanggan Minta Titip Es Teh Manis',
    story:
      'Tepat sebelum kamu sampai di tujuan, masuk chat dari pelanggan: "Mas, sekalian beliin es teh manis dingin di pinggir jalan ya, haus banget. Nanti saya lebihin uangnya!"',
    optionA: {
      label: 'Belikan Es Teh (Modal Rp4.000)',
      hint: '+Rp14.000 tip balik, +0.08 rating, -5% stamina',
      cashDelta: 10000,
      staminaDelta: -5,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0.08,
      tupoPointsDelta: 1,
      affinityTarget: 'bu_tati',
      affinityDelta: 1,
      resultText: 'Pelanggan senang banget! Dapat tip besar dan bintang lima.',
    },
    optionB: {
      label: 'Tolak Halus & Fokus Antar Paket',
      hint: 'Stamina hemat (+4%), tanpa risiko modal',
      cashDelta: 0,
      staminaDelta: 4,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0,
      resultText: 'Pelanggan memaklumi. Kamu bisa langsung fokus ke order berikutnya.',
    },
  },
  {
    id: 'dil_ojol_mogok',
    tag: 'SOLIDARITAS ASPAL',
    title: 'Rekan Ojol Kehabisan Bensin di Tanjakan',
    story:
      'Di pinggir Arteri Barat, seorang rekan ojol muda terlihat mendorong motornya sambil berkeringat. "Bang, boleh bagi bensin sedikit buat sampai SPBU?"',
    optionA: {
      label: 'Bagi Bensin & Bantu Dorong',
      hint: '-12% bensin & -6% stamina -> +Rp12.000 traktiran pangkalan & +0.10 rating',
      cashDelta: 12000,
      staminaDelta: -6,
      fuelDelta: -12,
      durabilityDelta: 0,
      ratingDelta: 0.1,
      tupoPointsDelta: 1,
      affinityTarget: 'bang_hendra',
      affinityDelta: 1,
      resultText: 'Rekan ojol berterima kasih luar biasa! Kabar kebaikanmu langsung ramai di grup pangkalan.',
    },
    optionB: {
      label: 'Tunjukkan Arah Bensin Eceran Terdekat',
      hint: 'Bensin aman, tetap ramah (+0.02 rating)',
      cashDelta: 0,
      staminaDelta: 0,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0.02,
      resultText: 'Kamu bantu arahkan ke kios eceran terdekat sebelum kembali narik.',
    },
  },
  {
    id: 'dil_kejar_bus',
    tag: 'DRAMA TERMINAL',
    title: 'Penumpang Mengejar Bus AKAP',
    story:
      'Seorang ibu membawa dus oleh-oleh buru-buru mendekat: "Bang, bus saya mau keluar terminal 5 menit lagi! Bisa ambil jalan pintas sedikit?"',
    optionA: {
      label: 'Tarik Gas Lewat Jalur Cepat',
      hint: '-8% kondisi motor -> +Rp18.000 ongkos kilat & +2 poin Tupo',
      cashDelta: 18000,
      staminaDelta: -6,
      fuelDelta: -5,
      durabilityDelta: -8,
      ratingDelta: 0.08,
      tupoPointsDelta: 2,
      affinityTarget: 'kernet_terminal',
      affinityDelta: 1,
      resultText: 'Berhasil masuk gerbang terminal sebelum bus berangkat! Ibu tersebut memberi bonus ekstra.',
    },
    optionB: {
      label: 'Antar Lewat Jalan Utama yang Aman',
      hint: 'Motor aman 100%, ongkos normal +Rp8.000',
      cashDelta: 8000,
      staminaDelta: -2,
      fuelDelta: -3,
      durabilityDelta: 0,
      ratingDelta: 0.02,
      resultText: 'Tetap sampai dengan selamat dan busnya kebetulan baru saja memanaskan mesin.',
    },
  },
  {
    id: 'dil_hujan_nenek',
    tag: 'SLICE OF LIFE',
    title: 'Nenek Bawa Belanjaan di Tengah Hujan',
    story:
      'Hujan turun cukup deras di dekat pasar. Seorang nenek terlihat kebingungan menyeberang sambil memeluk kantong belanjaan yang hampir robek.',
    rainPreferred: true,
    optionA: {
      label: 'Berhenti Bantu Seberangkan',
      hint: '-5% stamina -> +25% stamina (diberi kue hangat) & +0.12 rating',
      cashDelta: 5000,
      staminaDelta: 20,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0.12,
      tupoPointsDelta: 1,
      affinityTarget: 'ibu_kontrakan',
      affinityDelta: 1,
      resultText: 'Nenek itu tersenyum hangat dan menyelipkan pisang goreng hangat ke tanganmu. Hati ikut adem.',
    },
    optionB: {
      label: 'Tahan Laju Mobil Lain dengan Lampu & Klakson',
      hint: 'Tetap membantu dari motor (+0.04 rating)',
      cashDelta: 0,
      staminaDelta: 0,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0.04,
      resultText: 'Mobil-mobil ikut berhenti dan nenek bisa menyeberang dengan aman.',
    },
  },
  {
    id: 'dil_kopdar_weekend',
    tag: 'AKHIR PEKAN',
    title: 'Undangan Kopdar Anak Motor di Basecamp',
    story:
      'Kang Ujang dan komunitas motor memanggil dari Basecamp Kopdar: "Mumpung akhir pekan, mampir ngopi sebentar yuk! Sekalian saya setel rem motor kamu gratis."',
    weekendOnly: true,
    optionA: {
      label: 'Ikut Nongkrong & Setel Motor (-Rp6.000)',
      hint: '+40% stamina, +22% kondisi motor, relasi Kang Ujang naik',
      cashDelta: -6000,
      staminaDelta: 40,
      fuelDelta: 0,
      durabilityDelta: 22,
      ratingDelta: 0.05,
      affinityTarget: 'kang_ujang',
      affinityDelta: 2,
      resultText: 'Obrolan hangat dan kopi tubruk bikin tenaga penuh lagi, rem motor juga makin pakem!',
    },
    optionB: {
      label: 'Lanjut Kejar Setoran Akhir Pekan',
      hint: '+Rp15.000 bonus order cepat & +1 poin Tupo',
      cashDelta: 15000,
      staminaDelta: -4,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0.02,
      tupoPointsDelta: 1,
      resultText: 'Kamu langsung tancap gas memanfaatkan tarif akhir pekan yang sedang ramai.',
    },
  },
  {
    id: 'dil_pisang_ibu',
    tag: 'CERITA RT 04',
    title: 'Ibu Kontrakan Bagi Pisang Goreng',
    story:
      'Saat melintas dekat gang, Ibu Kontrakan melambai sambil membawa piring pisang goreng baru diangkat: "Baru mateng nih Nak, mampir dulu sebentar?"',
    optionA: {
      label: 'Mampir Ngobrol Sebentar',
      hint: '+32% stamina & relasi Ibu Kontrakan naik',
      cashDelta: 0,
      staminaDelta: 32,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0.04,
      affinityTarget: 'ibu_kontrakan',
      affinityDelta: 1,
      resultText: 'Ibu Kontrakan bercerita soal warga RT 04 sambil tertawa. Capek di jalan terasa hilang.',
    },
    optionB: {
      label: 'Bungkus Buat Bekal di Jalan',
      hint: '+18% stamina & +1 poin Tupo semangat',
      cashDelta: 0,
      staminaDelta: 18,
      fuelDelta: 0,
      durabilityDelta: 0,
      ratingDelta: 0.02,
      tupoPointsDelta: 1,
      resultText: 'Pisang goreng masuk tas depan, siap lanjut narik lagi dengan semangat baru!',
    },
  },
];

export function createDefaultStoryState(): StoryProgressState {
  return {
    chapter: 1,
    completedQuestIds: [],
    readQuestIds: [],
    affinity: {
      ibu_kontrakan: 1,
      bang_hendra: 1,
      kang_ujang: 0,
      bu_tati: 0,
      mandor_material: 0,
      kernet_terminal: 0,
      kang_udin: 0,
    },
    vipContacts: [],
    seenDilemmaIds: [],
    seenCutsceneIds: [],
    pendingTwist: null,
    solidarityCount: 0,
    endingChoice: null,
    dailyTupoPoints: 0,
    dailyTupoClaimedTier: 0,
    dailyJournal: [],
  };
}

export function getCurrentChapterDef(chapter: number): StoryChapterDef {
  const clamped = Math.max(1, Math.min(STORY_CHAPTERS.length, Math.floor(chapter || 1)));
  return STORY_CHAPTERS[clamped - 1];
}

export function getAvailableStoryQuests(save: SaveData): StoryQuestDef[] {
  return STORY_QUESTS.filter(
    (q) =>
      q.chapter <= save.story.chapter && !save.story.completedQuestIds.includes(q.id)
  );
}

export function getUnreadStoryCount(save: SaveData): number {
  const avail = getAvailableStoryQuests(save);
  const unreadQuests = avail.filter((q) => !save.story.readQuestIds.includes(q.id)).length;
  const finalePending = save.story.chapter >= 5 && !save.story.endingChoice ? 1 : 0;
  return unreadQuests + finalePending;
}

export function evaluateChapterProgression(save: SaveData): StoryChapterDef | null {
  const cur = save.story.chapter;
  const qDone = save.story.completedQuestIds.length;
  const delivered = save.totalDelivered;

  let next = cur;
  if (cur === 1 && (qDone >= 1 || delivered >= 5)) {
    next = 2;
  } else if (cur === 2 && (qDone >= 3 || delivered >= 12)) {
    next = 3;
  } else if (cur === 3 && (qDone >= 5 || delivered >= 20)) {
    next = 4;
  } else if (
    cur === 4 &&
    (save.story.completedQuestIds.includes('quest_misteri_surat') ||
      (save.urbanLegendsFound.length >= 2 && delivered >= 28))
  ) {
    next = 5;
  }

  if (next > cur) {
    save.story.chapter = next;
    save.hustleChapter = Math.max(save.hustleChapter, next);
    const def = getCurrentChapterDef(next);
    appendDailyJournal(save, `Naik ke ${def.code}: ${def.title}`);
    return def;
  }
  return null;
}

export function appendDailyJournal(save: SaveData, entry: string): void {
  const clean = entry.trim();
  if (!clean) return;
  if (!save.story.dailyJournal.includes(clean)) {
    save.story.dailyJournal.push(clean);
    if (save.story.dailyJournal.length > 8) {
      save.story.dailyJournal.shift();
    }
  }
}

export function completeStoryQuest(
  save: SaveData,
  questId: string
): {
  quest: StoryQuestDef | null;
  unlockedVip: StoryCharacterId | null;
  advancedChapter: StoryChapterDef | null;
} {
  const quest = STORY_QUESTS.find((q) => q.id === questId) ?? null;
  if (!quest) {
    return { quest: null, unlockedVip: null, advancedChapter: null };
  }
  if (!save.story.completedQuestIds.includes(quest.id)) {
    save.story.completedQuestIds.push(quest.id);
  }
  if (!save.story.readQuestIds.includes(quest.id)) {
    save.story.readQuestIds.push(quest.id);
  }
  save.story.affinity[quest.senderId] =
    (save.story.affinity[quest.senderId] ?? 0) + quest.affinityGain;

  let unlockedVip: StoryCharacterId | null = null;
  if (
    save.story.affinity[quest.senderId] >= 2 &&
    !save.story.vipContacts.includes(quest.senderId)
  ) {
    save.story.vipContacts.push(quest.senderId);
    unlockedVip = quest.senderId;
  }

  if (quest.badge && !save.badges.includes(quest.badge)) {
    save.badges.push(quest.badge);
  }

  appendDailyJournal(save, `Tuntas misi "${quest.title}" dari ${quest.senderName}.`);
  const advancedChapter = evaluateChapterProgression(save);
  return { quest, unlockedVip, advancedChapter };
}

export function pickRoadDilemma(
  save: SaveData,
  isWeekend: boolean,
  isRaining: boolean,
  rand = Math.random
): RoadDilemmaEvent {
  let pool = ROAD_DILEMMAS.filter(
    (d) =>
      !save.story.seenDilemmaIds.includes(d.id) &&
      (!d.weekendOnly || isWeekend)
  );
  if (pool.length === 0) {
    save.story.seenDilemmaIds = [];
    pool = ROAD_DILEMMAS.filter((d) => !d.weekendOnly || isWeekend);
  }
  if (isRaining) {
    const rainMatch = pool.find((d) => d.rainPreferred);
    if (rainMatch) return rainMatch;
  }
  if (isWeekend) {
    const wkMatch = pool.find((d) => d.weekendOnly);
    if (wkMatch) return wkMatch;
  }
  const idx = Math.min(pool.length - 1, Math.floor(Math.max(0, Math.min(0.9999, rand())) * pool.length));
  return pool[idx];
}

export function applyRoadDilemmaOption(
  save: SaveData,
  dilemma: RoadDilemmaEvent,
  choice: 'A' | 'B'
): {
  option: RoadDilemmaOption;
  tupoClaimed: TupoTier[];
  unlockedVip: StoryCharacterId | null;
} {
  const option = choice === 'A' ? dilemma.optionA : dilemma.optionB;
  if (!save.story.seenDilemmaIds.includes(dilemma.id)) {
    save.story.seenDilemmaIds.push(dilemma.id);
  }

  if (option.cashDelta < 0) {
    save.cash = Math.max(0, save.cash + option.cashDelta);
  } else {
    save.cash += option.cashDelta;
  }
  save.stamina = Math.max(0, Math.min(100, Math.round(save.stamina + option.staminaDelta)));
  save.fuel = Math.max(0, Math.min(100, Math.round(save.fuel + option.fuelDelta)));
  save.durability = Math.max(5, Math.min(100, Math.round(save.durability + option.durabilityDelta)));
  save.rating = Math.max(2.5, Math.min(5.0, Number((save.rating + option.ratingDelta).toFixed(2))));

  if (choice === 'A' && (dilemma.id === 'dil_ojol_mogok' || dilemma.id === 'dil_hujan_nenek')) {
    save.story.solidarityCount += 1;
  }

  let unlockedVip: StoryCharacterId | null = null;
  if (option.affinityTarget && option.affinityDelta) {
    const id = option.affinityTarget;
    save.story.affinity[id] = (save.story.affinity[id] ?? 0) + option.affinityDelta;
    if (save.story.affinity[id] >= 2 && !save.story.vipContacts.includes(id)) {
      save.story.vipContacts.push(id);
      unlockedVip = id;
    }
  }

  let tupoClaimed: TupoTier[] = [];
  if (option.tupoPointsDelta && option.tupoPointsDelta > 0) {
    const res = awardTupoPoints(save, option.tupoPointsDelta);
    tupoClaimed = res.newlyClaimed;
  }

  appendDailyJournal(save, `${dilemma.title}: ${option.label}`);
  return { option, tupoClaimed, unlockedVip };
}

export function chooseEndingPath(save: SaveData, choice: EndingChoiceId): {
  title: string;
  badge: string;
  perkLabel: string;
} {
  save.story.endingChoice = choice;
  if (choice === 'pangkalan_mandiri') {
    const badge = 'Bos Pangkalan RT 04';
    if (!save.badges.includes(badge)) save.badges.push(badge);
    if (!save.unlockedPerks.includes('pangkalan_mandiri')) {
      save.unlockedPerks.push('pangkalan_mandiri');
    }
    appendDailyJournal(save, 'Membuka Pangkalan Kurir Mandiri RT 04 bersama Bang Hendra!');
    return {
      title: 'Pangkalan Kurir Mandiri RT 04',
      badge,
      perkLabel: 'Tarif semua order +15% permanen',
    };
  }
  const badge = 'Legenda Aspal Sinarjaya';
  if (!save.badges.includes(badge)) save.badges.push(badge);
  if (!save.unlockedPerks.includes('legenda_aspal')) {
    save.unlockedPerks.push('legenda_aspal');
  }
  appendDailyJournal(save, 'Memilih bebas menjelajah sebagai Legenda Aspal Sinarjaya!');
  return {
    title: 'Legenda Aspal Sinarjaya',
    badge,
    perkLabel: 'Hemat bensin +15% & bonus tip VIP +20% permanen',
  };
}

export function resetDailyStoryTrackers(save: SaveData): void {
  save.story.dailyTupoPoints = 0;
  save.story.dailyTupoClaimedTier = 0;
  save.story.dailyJournal = [];
}
