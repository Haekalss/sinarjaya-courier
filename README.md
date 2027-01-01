# Sinarjaya Courier HD-2D `v1.2.0`

Simulasi kehidupan kurir paket dan ojek harian berlatar kota fiksi **Kota Sinarjaya** dengan gaya visual **HD-2D voxel diorama** berbasis Three.js dan TypeScript. Dibangun agar ringan berjalan langsung di browser desktop, HP, tablet, hingga controller Gamepad dengan audio prosedural Web Audio, navigasi GPS Heading-Up ala Google Maps, kamera Isometrik dan First-Person (FPP), serta siklus cuaca acak dan waktu dinamis.

## Fitur Utama

### 1. Dunia Kota Sinarjaya yang Hidup

- **Kawasan Mega 1 Blok & Pinggiran Kota Ramai (Isometric-First Layout)**:
  - **Terminal Bus Sinarjaya (`18.4m x 18.4m`)**: kawasan drive-in penuh 1 blok dengan kanopi lengkung biru-kuning, menara jam/kontrol tinggi, Loket Tiket AKAP, Kios Terminal interaktif (`G` untuk ngetem order/beli kopi), 3 bus AKAP + 1 angkot, Pos Retribusi, dan **15 NPC aktif** (petugas, kernet, pedagang asongan, penumpang duduk & berjalan, sopir bus, rekan ojol).
  - **TB. Sinar Bangunan (`18.4m x 15.2m`)**: toko & gudang material besar berhalaman beton berlumpur, Los Semen & Besi terbuka, gunungan pasir cor 4 tingkat + batu split + bata merah, 3 truk angkutan besar (Colt Diesel, Engkel, Pickup L300), **12 NPC pekerja/kuli/pembeli aktif**, plus interaksi kasir (`G`) untuk beli kunci/tambal darurat motor (`+40%` kondisi) dan orderan kurir material.
  - **Pinggiran Utara & Barat Terbuka ke Kamera**: **Sinarmart Grosir 24J** lengkap dengan `ATM 24J` dan lahan parkir luas (Utara), **Pasar Pagi & Parkir Utara**, **GOR Sinarjaya**, **Pasar Induk Sinar** (Barat), **Rest Area & Kuliner Barat** (interaktif `G`), serta **Lahan Parkir & Pool Terminal Barat**, sementara deretan gudang industri & logistik tertata rapi di sisi Selatan dan Timur.
  - **Jalur Akses Paving & Pohon Voxel Multi-Spesies**: jalur paving conblock hangat menyambung dari trotoar langsung ke pintu depan tiap toko/klinik/landmark, dilengkapi pohon kota kotak-kotak voxel 3 spesies (Angsana, Tabebuya, Ketapang Kencana) dalam bak pohon batu.
- **Angkutan Umum, SPBU Satu Arah, Perbaikan Jalan, & Lalu Lintas Organik**: 4 persimpangan Lampu Merah 4-arah, **4 Halte Angkot aktif** tempat angkot menaikkan/menurunkan penumpang, **antrean SPBU satu arah lintas jalan** (masuk dari Jl. Arteri Melati, isi bensin realistis, keluar ke Jl. Balai Utara), **perbaikan jalan dinamis berpindah lokasi** (`digging -> paving dengan Stoom Wals -> marking -> aspal baru`) dengan sistem buka-tutup dan penanda `!` di peta, serta gelombang kemacetan akordeon organik.
- **Hujan Acak Semua Jam & Banjir Organik**: Hujan (`cerah`, `gerimis`, `deras`) kini turun acak di pagi, siang, senja, maupun malam hari tanpa terpaku jam sore. Cekungan Kaliwangi menggunakan shader air organik dengan riak tetesan hujan yang naik perlahan hanya saat hujan deras berkepanjangan dan surut kembali ketika reda.
- **70+ NPC Toko/Kompleks + 31 Pedagang Kaki Lima Bergantian Shift**: Staf kasir, satpam, apoteker Klinik 24J (`G` beli Vitamin `+55%` stamina), kuli, penumpang, dan pengunjung aktif di tiap tempat ramai, ditambah lapak jajan pagi-siang-malam dan auto-save lokasi/jam terakhir pemain.

### 2. Gameplay Kurir, Ojek, dan Ekonomi Harian

- **Beragam Jenis Order**: Antar paket reguler, makanan hangat, barang pecah belah (butuh kehati-hatian ekstra), ojek warga, ojek pelajar depan Sekolah Negeri, hingga order penumpang gaib di larut malam.
- **Alur Pickup dan Pengantaran Nyata**: Terima atau lewati tawaran order, jemput terlebih dahulu di titik kuning/biru, lalu antar ke alamat tujuan.
- **Reputasi dan Ekonomi**: Rating akun (`Gacor`, `Normal`, `Anyep`), pengali tarif akhir pekan, sewa kontrakan mingguan, Buku Catatan Hidup (`C` / `H`) untuk rincian hutang dan cicilan, fitur kasbon darurat, serta kejadian plot twist dengan perk permanen.
- **Jam Kerja dan Risiko Lembur**: Siklus jam harian mulai 08:00 hingga anjuran istirahat pukul 22:00. Pemain bisa lanjut lembur hingga 24:00 dengan tarif lebih tinggi namun rawan bertemu Begal dan hantu urban legend di ruas sepi.

### 3. Motor, Survival, dan Bengkel Sparepart

- **3 Pilihan Motor**: Vespa Klasik, Matic Harian, dan Bebek Sport (dapat diganti atau dicat ulang di Bengkel Kang Ujang).
- **Mekanik Survival**: Kelola **Bensin**, **Stamina**, dan **Kondisi Motor**. Jika bensin habis (`0%`) atau kondisi motor kritis (`<= 10%`), mesin mati dan pemain otomatis masuk ke **mode Dorong Motor** pelan menuju SPBU atau Bengkel.
- **Kerusakan Motor Dibedakan Per Objek**: Benturan dengan kendaraan lain, tembok gedung, properti jalan, pejalan kaki, dan lubang jalan memberikan tingkat kerusakan berbeda agar biaya perawatan lebih masuk akal.
- **6 Upgrade Sparepart (Lv.0 sampai Lv.3)**:
  - **Knalpot**: 4 karakter suara mesin berbeda (`Standar`, `Bobokan Halus`, `Racing Bass`, `Brong Sport` dengan letupan deselerasi) plus tombol **Tes Suara** dan perubahan visual 3D.
  - **Helm Pelindung**: Visual visor kaca, chin-guard full-face, dan spoiler touring; mempercepat bangun saat jatuh dan mengurangi penalti rating.
  - **Mesin & CVT**: Meningkatkan kecepatan puncak, akselerasi, dan efisiensi bensin.
  - **Ban Tubeless**: Menambah daya cengkeram saat hujan dan batas aman benturan.
  - **Suspensi & Rem**: Memperkuat pengereman dan mengurangi kerusakan motor dari tabrakan maupun lubang jalan.
  - **Box & Rak Kurir**: Menambah kapasitas dan perlindungan paket.

### 4. Navigasi GPS, Kamera ISO / FPP, dan Responsif Mobile

- **Minimap Heading-Up ala Google Maps**: Peta kecil berputar mengikuti arah hadap motor sehingga panah selalu menghadap atas (kiri di peta = `A`, kanan = `D`), dilengkapi kompas Utara (`U`), titik lampu merah aktif, dan panduan belok + nama tujuan.
- **Peta Penuh & Legenda 10 Ikon (`M`)**: Klik minimap atau tekan `M` untuk membuka peta kota penuh dengan label distrik, jalur macet, rute aktif, dan legenda 10 ikon fasilitas.
- **Mode Kamera ISO dan FPP (`V`)**: Mode First-Person menampilkan stang dan spion motor, tangan pengendara, kabut cakrawala halus, serta 28 lapisan awan halus yang bergerak mengikuti angin bersama matahari, bulan, dan bintang.
- **Animasi Karakter Halus**: Turunkan kaki kiri otomatis saat motor berhenti, kemiringan badan saat menikung, suspensi pegas, ayunan tangan-kaki terintegrasi jarak tempuh, serta gestur ngobrol dan lambaian NPC.
- **Auto-Landscape Mobile & Tablet + 2 Mode Kontrol Sentuh + Gamepad**: HP dan tablet otomatis tampil dalam mode panorama **Landscape** (native orientation lock + auto-rotated shell dengan pemetaan koordinat sentuh & safe-area notch), menyediakan 2 mode kontrol bersih: **Joystick 360°** (floating thumb-zone mengikuti arah jalan) dan **Pedal Balap** (slider setir kiri + pedal GAS/REM kanan), serta dukungan plug-and-play **Gamepad / Bluetooth Controller** (Xbox, PlayStation, Backbone, Razer Kishi).

### 5. Audio Prosedural & Integrasi AI Opsional

- **Web Audio Engine**: Soundtrack 5-layer adaptif (tema cutscene pagi, groove siang, lo-fi hujan, dan cruise malam) melalui limiter dinamis, ditambah efek suara knalpot, klakson macet, hujan, langkah kaki, dan notifikasi order tanpa ketergantungan file audio eksternal.
- **AI City Life Director (Opsional)**: Menggunakan `@google/genai` bila `VITE_GEMINI_API_KEY` diisi untuk memperkaya dialog dan rumor warkop warga secara asinkron, dengan fallback lokal instan bila kunci tidak diisi.

## Kontrol Permainan

| Aksi                            | Keyboard (Desktop)       | Mobile / Tablet (Auto-Landscape)                                                | Gamepad / Controller        |
| ------------------------------- | ------------------------ | ------------------------------------------------------------------------------- | --------------------------- |
| Gas / Mundur & Rem              | `W` / `S` atau `↑` / `↓` | `Joystick`: geser joystick ke arah jalan + `REM`; `Pedal`: tombol `GAS` & `REM` | Stick Kiri atau `RT` / `LT` |
| Belok Kiri / Kanan              | `A` / `D` atau `←` / `→` | `Joystick`: area joystick mengambang 360°; `Pedal`: slider `◄ BELOK ►`          | Stick Kiri / D-Pad          |
| Ganti Gaya Kontrol Sentuh       | Pengaturan               | Tombol cepat `Mode: Joystick / Pedal` di HUD                                    | Otomatis adaptif            |
| Drift                           | `Space`                  | Tombol `DRIFT`                                                                  | `B` / Lingkaran             |
| Turun / Naik Motor / Penumpang  | `F`                      | Tombol `TURUN` / `NAIK`                                                         | `X` / Kotak                 |
| Klakson                         | `E` atau `Shift`         | Tombol `TIN!`                                                                   | `Y` / Segitiga              |
| Interaksi Lapak / SPBU / Warung | `G`                      | Tap tombol prompt 3D di atas lapak                                              | `A` / Silang                |
| Masuk Bengkel Kang Ujang        | `B`                      | Tap tombol prompt di depan bengkel                                              | `A` / Silang                |
| Buka / Tutup Peta Penuh         | `M` atau klik minimap    | Tap minimap pojok kanan atas                                                    | `RB` / `Back`               |
| Buka Buku Catatan Hidup         | `C` atau `H`             | Ikon Buku di kanan atas                                                         | Menu / HUD                  |
| Ganti Kamera ISO / FPP          | `V`                      | Ikon Kamera di kanan atas                                                       | `LB` / `L1`                 |
| Terima / Lewati Order           | `Y` / `N`                | Tombol `Terima` / `Lewati`                                                      | `A` / Silang                |
| Jeda & Pengaturan               | `P` atau `Esc`           | Ikon Jeda di kanan atas                                                         | `Start` / `Options`         |

## Tech Stack

- **Runtime & UI**: TypeScript 5.7, Vite 6, HTML5, CSS3 responsif
- **3D Graphics**: Three.js 0.172 (instanced/merged voxel geometry, frustum culling, procedural textures, custom rim/SSS shaders)
- **Audio**: Web Audio API prosedural (5-layer adaptive music + dynamic exhaust synthesis)
- **AI Opsional**: `@google/genai` (Gemini API untuk dialog warga dinamis dengan fallback lokal)
- **Penyimpanan Progres**: `localStorage`, `IndexedDB`, dan cookie sesi otomatis

## Struktur Proyek

```text
.
├── index.html                 # Struktur layar menu, cutscene, HUD, dan modal
├── package.json               # Skrip build/dev dan dependensi
├── vite.config.ts             # Konfigurasi bundler Vite
├── .env.example               # Contoh variabel lingkungan opsional
└── src/
    ├── main.ts                # Bootstrap aplikasi, binding keyboard, & sinkronisasi HUD
    ├── styles.css             # Styling HUD, modal, dan layout responsif desktop/mobile
    ├── types.ts               # Definisi tipe data game, save, peta, dan UI
    ├── game/
    │   ├── engine.ts          # Loop utama, fisika motor/jalan kaki, order, & kamera ISO/FPP
    │   ├── worldMap.ts        # Generator peta Kota Sinarjaya, Bunderan, Lampu Merah, & lapak shift
    │   ├── models.ts          # Rig 3D motor, kurir, NPC, bangunan, tugu, & proyek gedung
    │   ├── npcs.ts            # AI lalu lintas, kemacetan merayap, warga, ojol rival, begal, & hantu
    │   ├── weather.ts         # Siklus waktu, hujan, banjir, kabut FPP, & awan langit halus
    │   ├── minimap.ts         # Renderer minimap Heading-Up GPS & peta kota penuh
    │   ├── audio.ts           # Synthesizer BGM 5-layer & efek suara 4 karakter knalpot
    │   ├── textures.ts        # Generator tekstur prosedural papan nama, jalan, bangunan, & wajah
    │   ├── shaders.ts         # Uniform pencahayaan rim & subsurface scattering
    │   ├── constants.ts       # Katalog motor, 6 sparepart, tarif, intro cutscene, & plot twist
    │   ├── save.ts            # Persistensi progres (localStorage + IndexedDB) & migrasi versi
    │   ├── gamepad.ts         # Dukungan plug-and-play HTML5 Gamepad / Bluetooth Controller
    │   └── aiNpcDirector.ts   # Integrasi opsional Gemini API untuk dialog warga
    └── ui/
        ├── hud.ts             # Controller HUD, Bengkel, Buku Catatan, Fasilitas, & Peta Penuh
        └── icons.ts           # Ikon SVG fungsional antarmuka
```

## Menjalankan di Lokal

Pastikan **Node.js 20+** dan **pnpm** sudah terpasang.

```bash
# 1. Clone repository
git clone https://github.com/Haekalss/sinarjaya-courier.git
cd sinarjaya-courier

# 2. Pasang dependensi
pnpm install

# 3. (Opsional) Aktifkan AI City Life Director
cp .env.example .env.local
# Lalu isi VITE_GEMINI_API_KEY di .env.local (game tetap berjalan penuh tanpa API key)

# 4. Jalankan server pengembangan
pnpm run dev
```

Buka `http://127.0.0.1:5173/` di browser.

### Perintah Tersedia

```bash
pnpm run dev        # Menjalankan Vite dev server (port 5173)
pnpm run typecheck  # Memeriksa tipe TypeScript tanpa output build
pnpm run build      # Typecheck + build produksi ke folder dist/
pnpm run preview    # Menjalankan preview hasil build produksi (port 4173)
```

## Deploy ke Vercel

Proyek ini menggunakan aplikasi statis Vite standar sehingga siap langsung dideploy ke Vercel:

- **Framework Preset**: `Vite`
- **Install Command**: `pnpm install`
- **Build Command**: `pnpm run build`
- **Output Directory**: `dist`
- **Environment Variable (Opsional)**: `VITE_GEMINI_API_KEY` (tidak wajib; jika kosong, dialog warga memakai katalog lokal bawaan)
