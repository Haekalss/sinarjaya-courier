import type {
  CourierProfile,
  CutsceneEmotion,
  CutsceneSceneDef,
  CutsceneSpeakerId,
  PendingTwistSchedule,
  PlotTwistEvent,
  SaveData,
} from '../types';
import { PLOT_TWIST_DECK } from './constants';

// --- PROCEDURAL 16x16 PIXEL-ART PORTRAITS (A Space for the Unbound HD-2D charm) ---

interface PortraitPalette {
  bgTop: string;
  bgBottom: string;
  skin: string;
  skinShade: string;
  hair: string;
  shirt: string;
  accent: string;
  hat?: string;
  hijab?: string;
  glasses?: boolean;
  mustache?: boolean;
}

function getPortraitPalette(
  speakerId: CutsceneSpeakerId,
  profile: CourierProfile
): PortraitPalette {
  switch (speakerId) {
    case 'player':
      return {
        bgTop: '#1f324d',
        bgBottom: '#142033',
        skin: '#eab990',
        skinShade: '#cf956b',
        hair: profile.gender === 'cewe' ? '#2c2321' : '#1f1c1b',
        shirt: profile.jacketColor || '#23694b',
        accent: profile.helmetColor || '#f2b149',
        hat: profile.gender === 'cowo' ? profile.helmetColor || '#1f4f3c' : undefined,
        hijab: profile.gender === 'cewe' ? '#2a4d69' : undefined,
      };
    case 'ibu_kontrakan':
      return {
        bgTop: '#3e2c42',
        bgBottom: '#231829',
        skin: '#e2ae84',
        skinShade: '#c68d65',
        hair: '#3a343b',
        shirt: '#8f3f58',
        accent: '#f4d38c',
      };
    case 'bang_hendra':
      return {
        bgTop: '#1d3c3b',
        bgBottom: '#122426',
        skin: '#d89d72',
        skinShade: '#b87d56',
        hair: '#222126',
        shirt: '#23694b',
        accent: '#f2b149',
        hat: '#1a283b',
        mustache: true,
      };
    case 'bu_tati':
      return {
        bgTop: '#473026',
        bgBottom: '#261813',
        skin: '#e5b38a',
        skinShade: '#c9936a',
        hair: '#2b2220',
        shirt: '#b8532a',
        accent: '#f5d79b',
        hijab: '#c97834',
      };
    case 'kang_ujang':
      return {
        bgTop: '#24344c',
        bgBottom: '#141e2e',
        skin: '#d49a6e',
        skinShade: '#b37b53',
        hair: '#1e1d20',
        shirt: '#2d578a',
        accent: '#e89b3c',
        hat: '#b94132',
      };
    case 'mandor_material':
      return {
        bgTop: '#42331f',
        bgBottom: '#241b11',
        skin: '#cfa078',
        skinShade: '#ae7f58',
        hair: '#363331',
        shirt: '#c76422',
        accent: '#f5c242',
        hat: '#eab308',
        mustache: true,
      };
    case 'kernet_terminal':
      return {
        bgTop: '#1c3452',
        bgBottom: '#101f33',
        skin: '#dba47a',
        skinShade: '#bc855d',
        hair: '#202124',
        shirt: '#255c99',
        accent: '#e2e8f0',
        hat: '#1e3a5f',
      };
    case 'kang_udin':
      return {
        bgTop: '#3e2230',
        bgBottom: '#1e111a',
        skin: '#e3b086',
        skinShade: '#c28d64',
        hair: '#1b1a1f',
        shirt: '#a8323e',
        accent: '#38bdf8',
        glasses: true,
      };
    case 'pengendara':
      return {
        bgTop: '#471d24',
        bgBottom: '#210d12',
        skin: '#c48f68',
        skinShade: '#9e6c48',
        hair: '#171717',
        shirt: '#2b313f',
        accent: '#ef4444',
        hat: '#181c24',
        glasses: true,
      };
    default:
      return {
        bgTop: '#263452',
        bgBottom: '#141c2e',
        skin: '#f2c179',
        skinShade: '#d99a4e',
        hair: '#1b263b',
        shirt: '#2b4570',
        accent: '#facc15',
      };
  }
}

export function renderPixelPortraitSvg(
  speakerId: CutsceneSpeakerId,
  profile: CourierProfile,
  emotion: CutsceneEmotion = 'neutral'
): string {
  const p = getPortraitPalette(speakerId, profile);

  if (speakerId === 'narrator') {
    return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect width="16" height="9" fill="#2c3e66"/>
      <rect y="9" width="16" height="7" fill="#182238"/>
      <rect x="11" y="2" width="3" height="3" fill="#fde68a"/>
      <rect x="2" y="8" width="3" height="6" fill="#22314f"/>
      <rect x="6" y="6" width="4" height="8" fill="#1d2a45"/>
      <rect x="11" y="9" width="4" height="5" fill="#263859"/>
      <rect x="7" y="8" width="1" height="1" fill="#f5c147"/>
      <rect x="9" y="8" width="1" height="1" fill="#f5c147"/>
      <rect x="7" y="10" width="1" height="1" fill="#f5c147"/>
      <rect x="3" y="10" width="1" height="1" fill="#f5c147"/>
      <rect x="12" y="11" width="1" height="1" fill="#f5c147"/>
      <rect y="14" width="16" height="2" fill="#101726"/>
    </svg>`;
  }

  const eyeY = emotion === 'shock' ? 6 : 7;
  const eyeH = emotion === 'shock' ? 2 : 1;
  const mouthSvg =
    emotion === 'shock'
      ? `<rect x="7" y="10" width="2" height="2" fill="#4a1d1f"/>`
      : emotion === 'warm'
        ? `<rect x="6" y="10" width="1" height="1" fill="#7c4230"/><rect x="7" y="11" width="2" height="1" fill="#7c4230"/><rect x="9" y="10" width="1" height="1" fill="#7c4230"/>`
        : emotion === 'sad'
          ? `<rect x="7" y="10" width="2" height="1" fill="#7c4230"/><rect x="6" y="11" width="1" height="1" fill="#7c4230"/><rect x="9" y="11" width="1" height="1" fill="#7c4230"/>`
          : `<rect x="7" y="10" width="2" height="1" fill="#7c4230"/>`;

  const browSvg =
    emotion === 'determined'
      ? `<rect x="5" y="6" width="2" height="1" fill="${p.hair}"/><rect x="9" y="6" width="2" height="1" fill="${p.hair}"/>`
      : emotion === 'shock'
        ? `<rect x="13" y="2" width="1" height="3" fill="#facc15"/><rect x="13" y="6" width="1" height="1" fill="#facc15"/>`
        : '';

  const headTopSvg = p.hijab
    ? `<rect x="4" y="2" width="8" height="3" fill="${p.hijab}"/><rect x="3" y="4" width="2" height="8" fill="${p.hijab}"/><rect x="11" y="4" width="2" height="8" fill="${p.hijab}"/>`
    : p.hat
      ? `<rect x="4" y="2" width="8" height="3" fill="${p.hat}"/><rect x="3" y="4" width="10" height="1" fill="${p.accent}"/>`
      : `<rect x="4" y="2" width="8" height="3" fill="${p.hair}"/><rect x="4" y="5" width="1" height="3" fill="${p.hair}"/><rect x="11" y="5" width="1" height="3" fill="${p.hair}"/>`;

  const eyesSvg = p.glasses
    ? `<rect x="5" y="7" width="3" height="2" fill="#111827"/><rect x="8" y="7" width="3" height="2" fill="#111827"/><rect x="5" y="7" width="1" height="1" fill="#7dd3fc"/><rect x="9" y="7" width="1" height="1" fill="#7dd3fc"/>`
    : `<rect x="6" y="${eyeY}" width="1" height="${eyeH}" fill="#18181b"/><rect x="9" y="${eyeY}" width="1" height="${eyeH}" fill="#18181b"/>`;

  const mustacheSvg = p.mustache
    ? `<rect x="6" y="9" width="4" height="1" fill="${p.hair}"/>`
    : '';

  return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect width="16" height="9" fill="${p.bgTop}"/>
    <rect y="9" width="16" height="7" fill="${p.bgBottom}"/>
    <rect x="2" y="12" width="12" height="4" fill="${p.shirt}"/>
    <rect x="6" y="12" width="4" height="4" fill="${p.accent}"/>
    <rect x="7" y="11" width="2" height="2" fill="${p.skinShade}"/>
    <rect x="5" y="5" width="6" height="7" fill="${p.skin}"/>
    <rect x="5" y="10" width="1" height="2" fill="${p.skinShade}"/>
    <rect x="10" y="10" width="1" height="2" fill="${p.skinShade}"/>
    ${headTopSvg}
    ${browSvg}
    ${eyesSvg}
    ${mustacheSvg}
    ${mouthSvg}
  </svg>`;
}

// --- SLICE-OF-LIFE CHAPTER & STORY MOMENT CUTSCENES ---

export function buildChapterCutscene(chapter: number, playerName: string): CutsceneSceneDef | null {
  if (chapter === 2) {
    return {
      id: 'cs_chapter_2_warung',
      kicker: 'BAB 2 / 5',
      title: 'Sore Gerimis di Warung Bu Tati',
      locationLabel: 'Warung Makan Pasar Selatan',
      mood: 'rain',
      cameraAnchor: { gx: 39.0, gz: 84.4, lookGx: 39.0, lookGz: 82.0 },
      beats: [
        {
          speakerId: 'narrator',
          speakerName: 'Catatan Sore',
          text: 'Hujan tipis mulai turun di Pasar Selatan. Aroma gorengan dan teh hangat dari Warung Bu Tati menyapa siapa saja yang meneduh.',
          sfx: 'chime',
        },
        {
          speakerId: 'bu_tati',
          speakerName: 'Bu Tati',
          speakerRole: 'Pemilik Warung Makan',
          emotion: 'warm',
          text: `Duduk dulu, ${playerName}. Ini teh tawar hangat gratis dari Ibu. Kemarin pelanggan di gang bilang kamu antar paketnya rapi dan ramah banget.`,
        },
        {
          speakerId: 'bang_hendra',
          speakerName: 'Bang Hendra',
          speakerRole: 'Senior Ojol Sinarjaya',
          emotion: 'warm',
          text: 'Tuh kan, dibilangin juga apa! Kalau warga sudah hafal nama kamu, pesan langganan bakal mulai masuk lewat HP. Cek tab Pesan Warga ya.',
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'determined',
          text: 'Makasih banyak Bu Tati, Bang Hendra. Rasanya kota ini pelan-pelan mulai terasa seperti rumah sendiri.',
        },
      ],
    };
  }

  if (chapter === 3) {
    return {
      id: 'cs_chapter_3_bengkel',
      kicker: 'BAB 3 / 5',
      title: 'Bau Oli dan Tantangan Aspal',
      locationLabel: 'Bengkel Kang Ujang',
      mood: 'warm',
      cameraAnchor: { gx: 55.0, gz: 62.2, lookGx: 53.0, lookGz: 59.0 },
      beats: [
        {
          speakerId: 'kang_ujang',
          speakerName: 'Kang Ujang',
          speakerRole: 'Montir Bengkel Andalan',
          emotion: 'warm',
          text: `Wah, rantai motor kamu masih sehat nih, ${playerName}. Kelihatan kamu sudah hafal mana jalanan mulus dan mana lubang di Arteri Barat.`,
          sfx: 'chime',
        },
        {
          speakerId: 'kang_udin',
          speakerName: 'Kang Udin',
          speakerRole: 'Rival Senior GokilJek',
          emotion: 'determined',
          text: 'Hehe, jangan kegeeran dulu. Orderan kargo material dan kejar bus di Terminal baru ujian sebenarnya. Saya kirim tantangan di HP kamu, berani ambil?',
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'warm',
          text: 'Siap, Kang Udin! Biar sama-sama kita lihat siapa yang paling rapi rutenya di Kota Sinarjaya.',
        },
      ],
    };
  }

  if (chapter === 4) {
    return {
      id: 'cs_chapter_4_surat',
      kicker: 'BAB 4 / 5',
      title: 'Tas Kulit dari Tahun 1994',
      locationLabel: 'Tepi Alun-Alun & Balai Menara',
      mood: 'night',
      cameraAnchor: { gx: 42.5, gz: 27.2, lookGx: 42.5, lookGz: 31.5 },
      beats: [
        {
          speakerId: 'narrator',
          speakerName: 'Malam Kota Sinarjaya',
          text: 'Lampu jalan memantul lembut di aspal basah. Di pangkalan, suara obrolan para ojol malam terdengar lebih pelan dari biasanya.',
          sfx: 'whisper',
        },
        {
          speakerId: 'mandor_material',
          speakerName: 'Mandor Darto',
          speakerRole: 'Mandor TB. Sinar Bangunan',
          emotion: 'sad',
          text: `${playerName}, kamu pernah dengar cerita penumpang misterius tengah malam di kota ini? Tadi sore kru kami membongkar gudang tua dekat Balai Menara.`,
        },
        {
          speakerId: 'mandor_material',
          speakerName: 'Mandor Darto',
          speakerRole: 'Mandor TB. Sinar Bangunan',
          emotion: 'neutral',
          text: 'Di balik rak kayu, kami menemukan tas kulit kurir tahun 1994 berisi sepucuk surat yang belum sempat sampai. Saya kirim detailnya ke HP kamu.',
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'determined',
          text: 'Tiga puluh tahun tertunda... Kalau masih ada keluarganya di dekat Masjid Agung, saya yang akan antar sampai tuntas.',
        },
      ],
    };
  }

  if (chapter === 5) {
    return {
      id: 'cs_chapter_5_senja',
      kicker: 'BAB 5 / 5',
      title: 'Langit Jingga di Bukit Sinar',
      locationLabel: 'Bukit Sinar Utara',
      mood: 'sunset',
      cameraAnchor: { gx: 40.5, gz: 12.0, lookGx: 42.0, lookGz: 30.0 },
      beats: [
        {
          speakerId: 'narrator',
          speakerName: 'Senja di Sinarjaya',
          text: 'Dari jalanan Bukit Sinar Utara, lampu-lampu kota menyala satu per satu seperti bintang kecil yang turun ke aspal.',
          sfx: 'chord',
        },
        {
          speakerId: 'bang_hendra',
          speakerName: 'Bang Hendra',
          speakerRole: 'Senior Ojol Sinarjaya',
          emotion: 'warm',
          text: `Ingat hari pertamamu di Gang RT 04, ${playerName}? Masih bingung baca peta, takut nyasar, dan deg-degan nunggu order pertama masuk.`,
        },
        {
          speakerId: 'bang_hendra',
          speakerName: 'Bang Hendra',
          speakerRole: 'Senior Ojol Sinarjaya',
          emotion: 'warm',
          text: 'Sekarang dari Ibu Kontrakan sampai orang Terminal semua percaya padamu. Buka HP kamu kapan pun siap, dan pilih langkah besarmu berikutnya.',
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'warm',
          text: 'Terima kasih, Bang. Apa pun pilihanku nanti, jalanan Kota Sinarjaya ini akan selalu jadi cerita terbaikku.',
        },
      ],
    };
  }

  return null;
}

export function buildSuratClimaxCutscene(playerName: string): CutsceneSceneDef {
  return {
    id: 'cs_quest_surat_climax',
    kicker: 'AMANAH TUNTAS',
    title: 'Surat yang Akhirnya Sampai',
    locationLabel: 'Masjid Agung Sinarjaya',
    mood: 'sunset',
    cameraAnchor: 'player',
    beats: [
      {
        speakerId: 'narrator',
        speakerName: 'Halaman Masjid Agung',
        text: 'Amplop kecokelatan bertahun 1994 itu berpindah tangan. Seorang ibu paruh baya membacanya pelan sambil mengusap sudut mata.',
        sfx: 'chord',
      },
      {
        speakerId: 'ibu_kontrakan',
        speakerName: 'Keluarga Penerima',
        speakerRole: 'Warga Lama Sinarjaya',
        emotion: 'warm',
        text: `Ini tulisan almarhum Bapak waktu merantau dulu... Kami kira suratnya hilang selamanya. Terima kasih banyak ya, Nak ${playerName}.`,
      },
      {
        speakerId: 'narrator',
        speakerName: 'Angin Malam Sinarjaya',
        text: 'Semilir angin melewati pepohonan di sepanjang jalan. Entah kenapa, malam di Kota Sinarjaya terasa jauh lebih ringan dan damai.',
      },
    ],
  };
}

// --- DELAYED ROAD TWIST SCHEDULER & IN-WORLD ACCIDENT / SLICE-OF-LIFE CUTSCENES ---

export function createPendingTwistSchedule(
  twistId: string,
  rand = Math.random,
  fastRecovery = false
): PendingTwistSchedule {
  const r = Math.max(0, Math.min(0.999, rand()));
  if (fastRecovery) {
    return {
      twistId,
      remainingSec: 10 + Math.round(r * 10), // 10-20s for players who already paid debt earlier
      remainingDeliveries: 0,
    };
  }
  const sec = 16 + Math.round(r * 16); // 16-32s natural road breathing room
  const deliv = rand() < 0.45 ? 1 : 0;
  return {
    twistId,
    remainingSec: sec,
    remainingDeliveries: deliv,
  };
}

export function selectDelayedRoadTwist(save: SaveData, rand = Math.random): PlotTwistEvent {
  // Prioritize the dramatic road-sideswipe twist on the first debt payoff if not yet seen!
  if (!save.usedTwistIds.includes('twist_nabrak_tikungan')) {
    const roadTwist = PLOT_TWIST_DECK.find((t) => t.id === 'twist_nabrak_tikungan');
    if (roadTwist) return roadTwist;
  }
  let available = PLOT_TWIST_DECK.filter((t) => !save.usedTwistIds.includes(t.id));
  if (available.length === 0) {
    save.usedTwistIds = [];
    available = [...PLOT_TWIST_DECK];
  }
  const idx = Math.min(
    available.length - 1,
    Math.floor(Math.max(0, Math.min(0.9999, rand())) * available.length)
  );
  return available[idx];
}

export function buildTwistCutscene(
  twist: PlotTwistEvent,
  playerName: string,
  zoneLabel: string
): CutsceneSceneDef {
  if (twist.id === 'twist_nabrak_tikungan') {
    return {
      id: `cs_twist_${twist.id}`,
      kicker: 'INSIDEN JALAN RAYA',
      title: 'Terserempet di Tikungan!',
      locationLabel: zoneLabel,
      mood: 'accident',
      cameraAnchor: 'player',
      beats: [
        {
          speakerId: 'narrator',
          speakerName: 'Di Tengah Jalan',
          text: 'Baru saja hati terasa lega karena tagihan hampir beres, sebuah mobil gelap melaju kencang memotong jalur dari arah samping!',
          sfx: 'horn',
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'shock',
          text: 'Waduh! Rem!! Awas!!',
          sfx: 'crash',
          cameraImpact: true,
          bikeTilted: true,
          smokeBurst: true,
        },
        {
          speakerId: 'pengendara',
          speakerName: 'Pengendara Ugal-ugalan',
          speakerRole: 'Langsung Tancap Gas',
          emotion: 'determined',
          text: 'Woi, minggir! Lagi buru-buru nih!',
          bikeTilted: true,
          smokeBurst: true,
        },
        {
          speakerId: 'bang_hendra',
          speakerName: 'Bang Hendra',
          speakerRole: 'Senior Ojol Sinarjaya',
          emotion: 'shock',
          text: `${playerName}, kamu gak apa-apa?! Kacau banget tuh orang malah kabur! Untung badanmu cuma lecet, tapi rangka & mesin motormu berasap parah...`,
          bikeTilted: true,
        },
        {
          speakerId: 'kang_ujang',
          speakerName: 'Kang Ujang',
          speakerRole: 'Montir Bengkel Andalan',
          emotion: 'warm',
          text: 'Tenang bro, kita evakuasi dulu. Biar saya bereskan turun mesin dan perkuat rangkanya biar makin tahan banting, biayanya bisa dicicil santai sambil narik.',
        },
      ],
    };
  }

  if (twist.id === 'twist_hp_hujan') {
    return {
      id: `cs_twist_${twist.id}`,
      kicker: 'INSIDEN DI JALAN',
      title: 'HP Terlempar ke Aspal!',
      locationLabel: zoneLabel,
      mood: 'accident',
      cameraAnchor: 'player',
      beats: [
        {
          speakerId: 'narrator',
          speakerName: 'Di Tengah Jalan',
          text: 'Sebuah kendaraan berhenti mendadak di depanmu! Kamu membanting setang untuk menghindar hingga ban belakang selip tajam.',
          sfx: 'horn',
          cameraImpact: true,
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'shock',
          text: 'Hampir aja! Eh... holder HP di stang patah! HP-ku jatuh ke genangan aspal!!',
          sfx: 'crash',
          bikeTilted: true,
        },
        {
          speakerId: 'bang_hendra',
          speakerName: 'Bang Hendra',
          speakerRole: 'Senior Ojol Sinarjaya',
          emotion: 'sad',
          text: 'Aduh, layarnya retak seribu terus mati total ya... Tanpa HP gak bisa terima orderan. Yuk ke Konter Sinarjaya, ada cicilan HP 5G tanpa ribet.',
        },
      ],
    };
  }

  if (twist.id === 'twist_kampung') {
    return {
      id: `cs_twist_${twist.id}`,
      kicker: 'TELEPON DARI KAMPUNG',
      title: 'Kabar Mendadak dari Rumah',
      locationLabel: zoneLabel,
      mood: 'rain',
      cameraAnchor: 'player',
      beats: [
        {
          speakerId: 'narrator',
          speakerName: 'Tepi Jalan',
          text: 'HP di stang berdering pelan. Nama "Ibu di Kampung" muncul di layar. Kamu menepikan motor sebentar di bawah pohon.',
          sfx: 'chime',
        },
        {
          speakerId: 'ibu_kontrakan',
          speakerName: 'Ibu (Telepon)',
          speakerRole: 'Kampung Halaman',
          emotion: 'sad',
          text: `Nak ${playerName}, maaf ganggu lagi narik... Hujan semalam bikin atap dapur bocor parah, sama adikmu minggu ini butuh beli buku sekolah.`,
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'determined',
          text: 'Jangan dipikirin berat-berat ya Bu. Aku pakai dana talangan koperasi ojol dulu buat kirim hari ini, nanti aku cicil dari tarikan di kota.',
        },
      ],
    };
  }

  if (twist.id === 'twist_racun_modif') {
    return {
      id: `cs_twist_${twist.id}`,
      kicker: 'OBROLAN PINGGIR JALAN',
      title: 'Racun Modif dari Kang Ujang',
      locationLabel: zoneLabel,
      mood: 'warm',
      cameraAnchor: 'player',
      beats: [
        {
          speakerId: 'kang_ujang',
          speakerName: 'Kang Ujang',
          speakerRole: 'Montir Bengkel Andalan',
          emotion: 'warm',
          text: `Eh ${playerName}, berhenti sebentar! Dengar-dengar cicilanmu udah mau lunas nih? Pas banget, bengkel baru kedatangan shockbreaker empuk dan velg racing!`,
          sfx: 'chime',
        },
        {
          speakerId: 'player',
          speakerName: playerName,
          speakerRole: 'Kurir Sinarjaya',
          emotion: 'shock',
          text: 'Waduh Kang, baru juga mau napas lega... Tapi jujur, suspensi empuk di jalanan berlubang sini memang menggoda banget sih.',
        },
      ],
    };
  }

  return {
    id: `cs_twist_${twist.id}`,
    kicker: twist.category === 'musibah' ? 'KEJADIAN TAK TERDUGA' : 'GODAAN DI JALAN',
    title: twist.title,
    locationLabel: zoneLabel,
    mood: twist.category === 'musibah' ? 'accident' : 'warm',
    cameraAnchor: 'player',
    beats: [
      {
        speakerId: 'narrator',
        speakerName: 'Momen di Jalanan',
        text: `Baru saja napas terasa lega di ${zoneLabel}, kabar tak terduga datang menghampiri perjalananmu.`,
        sfx: twist.category === 'musibah' ? 'chord' : 'chime',
      },
      {
        speakerId: 'bang_hendra',
        speakerName: 'Bang Hendra',
        speakerRole: 'Senior Ojol Sinarjaya',
        emotion: twist.category === 'musibah' ? 'shock' : 'warm',
        text: twist.story,
      },
      {
        speakerId: 'player',
        speakerName: playerName,
        speakerRole: 'Kurir Sinarjaya',
        emotion: 'determined',
        text: 'Namanya juga hidup di jalanan, selalu ada saja ceritanya. Yang penting tetap tenang dan terus jalan.',
      },
    ],
  };
}
