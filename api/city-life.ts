// Optional Vercel Serverless Function for dynamic NPC dialogue without exposing GEMINI_API_KEY to clients.

interface CityLifeRequest {
  hour?: number;
  weatherLabel?: string;
  activeJam?: string | null;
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
];

export default async function handler(
  req: { method?: string; body?: CityLifeRequest | string },
  res: { status: (code: number) => { json: (body: unknown) => void }; setHeader: (k: string, v: string) => void }
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({ error: 'AI City Life Director not configured' });
    return;
  }

  let body: CityLifeRequest = {};
  try {
    body = typeof req.body === 'string' ? (JSON.parse(req.body) as CityLifeRequest) : (req.body ?? {});
  } catch {
    body = {};
  }

  const hour = Number.isFinite(body.hour) ? Math.max(0, Math.min(24, Math.floor(body.hour!))) : 10;
  const weatherLabel = typeof body.weatherLabel === 'string' ? body.weatherLabel.slice(0, 32) : 'Cerah';
  const activeJam = typeof body.activeJam === 'string' ? body.activeJam.slice(0, 40) : 'lancar';
  const hourStr = `${String(hour).padStart(2, '0')}:00`;

  const prompt = [
    'Kamu adalah sutradara kehidupan warga di game kota fiksi "Kota Sinarjaya".',
    `Kondisi sekarang: jam ${hourStr}, cuaca ${weatherLabel}, macet: ${activeJam}.`,
    'Hasilkan tepat 8 persona warga acak dalam JSON array valid.',
    `Field wajib: name (nama singkat), goalHub (pilih salah satu dari: ${VALID_HUBS.join(', ')}), banter (celoteh singkat <= 65 huruf), dodgeLine (teriakan kaget <= 48 huruf), warkopRumor (kabar jalanan <= 75 huruf).`,
    'Jangan pakai em dash dan jangan pakai emoji.',
  ].join('\n');

  try {
    const upstream = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!upstream.ok) {
      res.status(502).json({ error: 'Upstream AI unavailable' });
      return;
    }

    const payload = (await upstream.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      res.status(502).json({ error: 'Empty AI response' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
    res.status(200).json(Array.isArray(parsed) ? parsed : []);
  } catch {
    res.status(502).json({ error: 'Failed to generate city life' });
  }
}
