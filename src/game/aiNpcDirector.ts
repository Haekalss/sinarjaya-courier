export interface AiNpcPersonaSeed {
  name: string;
  goalHub: string;
  banter: string;
  dodgeLine: string;
  warkopRumor: string;
}

const VALID_HUBS = [
  'alun_alun',
  'sinar_tengah',
  'sekolah',
  'warung_selatan',
  'pasar_malam',
  'warkop_oding',
  'warkop_utara',
  'kontrakan',
  'spbu',
  'bengkel',
  'bukit_sinar',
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
    warkopRumor: 'Di Koridor Sinar lagi banyak ruko buka promo, orderan rame!',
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
    goalHub: 'bukit_sinar',
    banter: 'Udara Bukit Sinar adem banget buat jalan kaki sore.',
    dodgeLine: 'Ih bikin kaget aja motornya!',
    warkopRumor: 'Di Bukit Sinar atas sepi kalau sudah malam, hati-hati ya Kang.',
  },
];

// Queries optional server-side /api/city-life proxy so no API key or heavy SDK ships to the browser.
export class AiNpcDirector {
  private seeds: AiNpcPersonaSeed[] = [...FALLBACK_SEEDS];
  private isFetching = false;
  private lastFetchTs = 0;
  private serverUnavailable =
    (import.meta.env.VITE_ENABLE_AI_DIRECTOR as string | undefined)?.trim().toLowerCase() !== 'true';
  private cursor = 0;
  public isAiActive = false;

  public maybeRefreshCityLife(context: {
    hour: number;
    weatherLabel: string;
    activeJam: string | null;
  }): void {
    if (this.serverUnavailable || this.isFetching || typeof fetch !== 'function') return;
    const now = Date.now();
    if (this.lastFetchTs > 0 && now - this.lastFetchTs < 95000) return;

    this.isFetching = true;
    this.lastFetchTs = now;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    void fetch('/api/city-life', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(context),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.status === 404 || res.status === 501 || res.status === 503) {
          this.serverUnavailable = true;
          return;
        }
        if (!res.ok) return;
        const parsed = (await res.json()) as Partial<AiNpcPersonaSeed>[];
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
        // Back off when offline or running local static preview without serverless API.
        this.serverUnavailable = true;
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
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
