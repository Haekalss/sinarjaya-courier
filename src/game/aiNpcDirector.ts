import { GoogleGenAI } from '@google/genai';

export interface AiNpcPersonaSeed {
  name: string;
  goalHub: string;
  banter: string;
  dodgeLine: string;
  warkopRumor: string;
}

const VALID_HUBS = [
  'alun_alun',
  'kencana_tengah',
  'sekolah',
  'warung_selatan',
  'pasar_malam',
  'warkop_oding',
  'warkop_cemara',
  'kontrakan',
  'spbu',
  'bengkel',
  'cemara_utara',
  'arteri_barat',
] as const;

const FALLBACK_SEEDS: AiNpcPersonaSeed[] = [
  {
    name: 'Pak Dani',
    goalHub: 'warkop_oding',
    banter: 'Pagi-pagi paling enak ngopi dulu sebelum macet!',
    dodgeLine: 'Waduh Bang, pelan-pelan dikit dong!',
    warkopRumor: 'Katanya pagi ini depan Sekolah Negeri lagi rame pelajar jajan!',
  },
  {
    name: 'Teh Nisa',
    goalHub: 'alun_alun',
    banter: 'Mau jalan santai ke Alun-Alun Balai Menara nih.',
    dodgeLine: 'Aduh kaget! Lihat kiri kanan dong Kang!',
    warkopRumor: 'Di Koridor Kencana lagi banyak ruko buka promo, orderan rame!',
  },
  {
    name: 'Mang Asep',
    goalHub: 'warung_selatan',
    banter: 'Perut keroncongan, mau makan nasi hangat di Warung Selatan.',
    dodgeLine: 'Heh! Hampir keserempet tuh!',
    warkopRumor: 'Warung Makan Sinarjaya baru matang lauknya, cocok buat isi stamina.',
  },
  {
    name: 'Sari',
    goalHub: 'sekolah',
    banter: 'Lagi buru-buru antar buku ke dekat Sekolah Negeri.',
    dodgeLine: 'Astaga Bang! Untung sempat minggir!',
    warkopRumor: 'Jam pulang sekolah nanti orderan ojek biasanya langsung gacor!',
  },
  {
    name: 'Kang Budi',
    goalHub: 'bengkel',
    banter: 'Mau cek angin ban di Bengkel Kang Ujang dulu.',
    dodgeLine: 'Woy! Remnya dipakai atuh Kang!',
    warkopRumor: 'Kalau motor mulai brebet, langsung servis ke Kang Ujang biar irit.',
  },
  {
    name: 'Bu Ratna',
    goalHub: 'pasar_malam',
    banter: 'Sore begini enaknya jajan batagor sama cilok di Pasar Selatan.',
    dodgeLine: 'Eeh pelan-pelan Nak, ini dekat trotoar!',
    warkopRumor: 'Sentra PKL Pasar Malam sudah mulai nyalain lampu tenda tuh.',
  },
  {
    name: 'Dimas',
    goalHub: 'spbu',
    banter: 'Lagi lihat antrean SPBU Barat, semoga lengang deh.',
    dodgeLine: 'Busyet mepet banget Bang!',
    warkopRumor: 'SPBU Arteri Barat paling sepi pas jam 10 sampai 11 siang.',
  },
  {
    name: 'Rina',
    goalHub: 'cemara_utara',
    banter: 'Udara Bukit Cemara adem banget buat jalan kaki sore.',
    dodgeLine: 'Ih bikin kaget aja motornya!',
    warkopRumor: 'Di Bukit Cemara atas sepi kalau sudah malam, hati-hati ya Kang.',
  },
];

// Asynchronous non-blocking Gemini AI City Life Director (model: gemini-helium via @google/genai).
// Generates living Indonesian NPC goals, banter, dodge reactions, & Warkop rumors with instant local fallback.
export class AiNpcDirector {
  private readonly client: GoogleGenAI | null;
  private seeds: AiNpcPersonaSeed[] = [...FALLBACK_SEEDS];
  private isFetching = false;
  private lastFetchTs = 0;
  private cursor = 0;
  public isAiActive = false;

  constructor() {
    const rawKey =
      (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
    if (rawKey.length > 10) {
      this.client = new GoogleGenAI({ apiKey: rawKey });
    } else {
      this.client = null;
    }
  }

  public maybeRefreshCityLife(context: {
    hour: number;
    weatherLabel: string;
    activeJam: string | null;
  }): void {
    if (!this.client || this.isFetching) return;
    const now = Date.now();
    // Gentle throttle: at most once every 95 seconds so gameplay stays 60 FPS and quota-light.
    if (this.lastFetchTs > 0 && now - this.lastFetchTs < 95000) return;

    this.isFetching = true;
    this.lastFetchTs = now;

    const hourStr = `${String(Math.floor(context.hour)).padStart(2, '0')}:00`;
    const prompt = [
      'Kamu adalah sutradara kehidupan warga di game kota fiksi Indonesia "Kota Sinarjaya".',
      `Kondisi sekarang: jam ${hourStr}, cuaca ${context.weatherLabel}, macet: ${context.activeJam ?? 'lancar'}.`,
      `Hasilkan tepat 8 persona warga acak dalam JSON array.`,
      `Setiap objek wajib punya field: name (nama Indonesia singkat), goalHub (pilih salah satu dari: ${VALID_HUBS.join(', ')}), banter (celoteh singkat <= 65 huruf alami bahasa Indonesia sehari-hari tentang tujuan/cuaca), dodgeLine (teriakan kaget singkat <= 48 huruf saat hampir keserempet motor), warkopRumor (kabar jalanan singkat <= 75 huruf buat obrolan warkop).`,
      'Jangan pakai em dash dan jangan pakai emoji.',
    ].join('\n');

    void this.client.interactions
      .create({
        model: 'gemini-helium',
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                goalHub: { type: 'string' },
                banter: { type: 'string' },
                dodgeLine: { type: 'string' },
                warkopRumor: { type: 'string' },
              },
              required: ['name', 'goalHub', 'banter', 'dodgeLine', 'warkopRumor'],
            },
          },
        },
      })
      .then((res) => {
        const text = res.output_text;
        if (!text) return;
        const parsed = JSON.parse(text) as Partial<AiNpcPersonaSeed>[];
        if (!Array.isArray(parsed) || parsed.length === 0) return;

        const clean: AiNpcPersonaSeed[] = [];
        for (const row of parsed) {
          if (!row || typeof row.banter !== 'string' || typeof row.dodgeLine !== 'string') continue;
          const hub =
            typeof row.goalHub === 'string' &&
            (VALID_HUBS as readonly string[]).includes(row.goalHub)
              ? row.goalHub
              : VALID_HUBS[clean.length % VALID_HUBS.length];
          clean.push({
            name: (row.name || 'Warga').replace(/\u2014/g, '-').slice(0, 22),
            goalHub: hub,
            banter: row.banter.replace(/\u2014/g, '-').slice(0, 72),
            dodgeLine: row.dodgeLine.replace(/\u2014/g, '-').slice(0, 56),
            warkopRumor: (row.warkopRumor || row.banter).replace(/\u2014/g, '-').slice(0, 86),
          });
        }
        if (clean.length > 0) {
          this.seeds = clean;
          this.isAiActive = true;
        }
      })
      .catch(() => {
        // Back off for 10 minutes on quota/network errors and rely cleanly on curated Indonesian fallback pool.
        this.lastFetchTs = Date.now() + 600000;
      })
      .finally(() => {
        this.isFetching = false;
      });
  }

  public nextSeed(): AiNpcPersonaSeed {
    const item = this.seeds[this.cursor % this.seeds.length];
    this.cursor = (this.cursor + 1) % Math.max(1, this.seeds.length);
    return item;
  }

  public getRandomWarkopRumor(): string | null {
    if (!this.isAiActive || this.seeds.length === 0) return null;
    const item = this.seeds[Math.floor(Math.random() * this.seeds.length)];
    return item.warkopRumor || null;
  }
}
