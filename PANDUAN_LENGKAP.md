# ☀️ Daybreak — Panduan Lengkap Aplikasi, Setup, Fitur, & Keamanan

> **Ringkasan Singkat:** **Daybreak** adalah asisten kerja pribadi & pusat pengingat (*personal assistant & reminder hub*) berbasis lokal (*local-first*), lintas sistem operasi (**macOS, Windows, Linux, & Docker**), yang menggabungkan daftar tugas dari **Notion, Google Sheets, Kalender iCal (`.ics`), dan Endpoint JSON** menjadi satu **Radar Fokus Harian** lengkap dengan pengingat **WhatsApp, Telegram, Notifikasi Desktop**, tanya jawab AI lokal maupun BYO-API, serta koneksi **MCP** untuk **Antigravity, Claude, Codex, dan Cursor**.

---

## Daftar Isi
1. [Daybreak Itu Aplikasi Apa?](#1-daybreak-itu-aplikasi-apa)
2. [Cara Kerja & Arsitektur Sistem](#2-cara-kerja--arsitektur-sistem)
3. [Persyaratan & Cara Instalasi Lintas OS](#3-persyaratan--cara-instalasi-lintas-os)
4. [Setup Pertama Kali dalam < 5 Menit](#4-setup-pertama-kali-dalam--5-menit)
5. [Panduan Lengkap 5 Sumber Data (Koneksi Link)](#5-panduan-lengkap-5-sumber-data-koneksi-link)
6. [Memahami Radar Fokus, Night-Owl Rollover, & Fast-Track](#6-memahami-radar-fokus-night-owl-rollover--fast-track)
7. [Aksi Cepat 2-Arah Langsung di Kartu Tugas](#7-aksi-cepat-2-arah-langsung-di-kartu-tugas)
8. [Panduan Notifikasi & Bot Chat 2-Arah (WhatsApp, Telegram, Desktop)](#8-panduan-notifikasi--bot-chat-2-arah-whatsapp-telegram-desktop)
9. [Panduan Tanya Daybreak, AI Lokal/BYO-API, & Koneksi MCP](#9-panduan-tanya-daybreak-ai-lokalbyo-api--koneksi-mcp)
10. [Auto-Start Saat Laptop Menyala & Deployment Docker 24/7](#10-auto-start-saat-laptop-menyala--deployment-docker-247)
11. [Referensi CLI, Environment Variables, File Lokal, & REST API](#11-referensi-cli-environment-variables-file-lokal--rest-api)
12. [Arsitektur Keamanan & Privasi](#12-arsitektur-keamanan--privasi)
13. [Troubleshooting & FAQ](#13-troubleshooting--faq)

---

## 1. Daybreak Itu Aplikasi Apa?

Kebanyakan orang menyimpan jadwal dan pekerjaan di tempat yang terpisah-pisah: tugas kuliah atau kerjaan tim ada di **Notion**, antrean pesanan klien atau form masuk lewat **Google Sheets**, jadwal kuliah atau meeting ada di **Google/Apple Calendar (`.ics`)**, dan kadang ada endpoint JSON dari proyek/API pribadi. Akibatnya:
- Sering lupa pekerjaan hari kemarin yang belum beres (*overdue backlog*).
- Deadline mepet (misalnya orderan masuk hari ini untuk 2 hari lagi) sering tidak ketahuan sampai terlambat.
- Skrip pengingat biasa susah dipakai orang awam karena harus mengedit kode, mencari ID 32 karakter secara manual, atau mengelola dua bahasa pemrograman sekaligus.

**Daybreak hadir untuk menyelesaikan itu semua:**
- **Cukup Tempel Link (No-Code Setup):** Tidak perlu edit source code atau cari UUID database secara manual. Tempel link Notion/Sheet/iCal/JSON di Web Wizard, dan Daybreak mendeteksi kolom serta contoh datanya secara otomatis.
- **Belum Punya Database Notion?** Tempel link halaman Notion kosong lalu klik **Buatkan DB Notion Otomatis** — Daybreak membuatkan struktur tabel tugas siap pakai untukmu dalam 1 klik.
- **Ingin Coba Dulu Tanpa Setup Akun?** Klik **Coba Data Demo (1 Klik)** di halaman awal untuk langsung menjajal seluruh fitur dengan data simulasi.
- **100% Lokal & Privat:** Semua token, sesi WhatsApp Web, konfigurasi, dan snapshot tugas disimpan di komputermu sendiri (`~/.daybreak`). Tidak ada server cloud Daybreak, tidak ada telemetri, dan tidak ada pengiriman data ke pihak ketiga tanpa izinmu.
- **Dua Bahasa (`ID` & `EN`):** Bisa diganti kapan saja lewat tombol bahasa di pojok kanan/kiri atas dashboard.

---

## 2. Cara Kerja & Arsitektur Sistem

Secara internal, Daybreak bekerja dalam alur pipa (*pipeline*) yang ringan menggunakan Node.js (`>= 20`):

```text
[Notion / Google Sheet / iCal / JSON / Demo]
                    │
                    ▼  (src/connectors/*)
      Normalisasi Data -> NormalizedItem
  (judul, deadline, tanggal masuk, status, URL)
                    │
                    ▼  (src/core/dates.ts & bucketing.ts)
  Night-Owl Workday Bucketing & Fast-Track Detector
  ├── Overdue Backlog (H+X)
  ├── Fokus Hari Ini (Hari Ini)
  ├── Radar Mendatang (H-1 .. H-N)
  ├── Sedang Dikerjakan & Selesai Hari Ini
  └── Alert Urgent / Fast-Track (<= X hari)
                    │
        ┌───────────┼───────────────────┬───────────────────┐
        ▼           ▼                   ▼                   ▼
   File Snapshot   Web UI + PWA     Bot & Notifier       AI & MCP Server
 (daily_focus.*)  (http://127...)  (WA / TG / Desktop)  (daybreak --mcp/--ask)
```

### Struktur Direktori Source Code
- `src/index.ts` — Entrypoint CLI (`daybreak`) untuk Web UI, `--audit`, `--ask`, `--mcp`, `--autostart`, `--send`, `--daemon`.
- `src/core/config.ts` — Penyimpanan konfigurasi atomik & perizinan file aman di `~/.daybreak/`.
- `src/core/dates.ts` — Parser tanggal multi-format + perhitungan **Workday Rollover**.
- `src/core/bucketing.ts` — Pengelompokan prioritas, *Fast-Track* detector, dan pemformat pesan ringkas.
- `src/core/scheduler.ts` — Penjadwal otomatis tiap menit + *catch-up* saat laptop baru bangun tidur (*sleep*).
- `src/core/qa.ts` & `src/core/ai.ts` — Mesin tanya jawab lokal offline, prompt builder, dan konektor OpenAI/Claude/Gemini/Ollama.
- `src/core/autostart.ts` — Generator service login otomatis untuk macOS, Windows, dan Linux.
- `src/core/security.ts` — Perlindungan SSRF, sanitasi URL, masking rahasia, cookie auth HMAC, pembatas laju (*rate limiter*), dan redaksi error.
- `src/connectors/` — Konektor `notion.ts`, `google-sheet.ts`, `ical.ts`, `json-link.ts`, `demo.ts`.
- `src/notifiers/` — Kanal `whatsapp.ts`, `telegram.ts`, `desktop.ts`, dan `bot-handler.ts`.
- `src/mcp/` — Server MCP stdio (`server.ts`) dan 1-click auto-installer (`installer.ts`).
- `src/web/` — Server HTTP + SSE (`server.ts`) dan frontend vanilla ringan + PWA (`public/`).

---

## 3. Persyaratan & Cara Instalasi Lintas OS

### Persyaratan Minimum
- **Node.js v20 atau lebih baru** ([nodejs.org](https://nodejs.org/)).
- Sistem operasi: **macOS**, **Windows 10/11**, atau **Linux** (Ubuntu/Debian/Arch/Fedora, atau Docker).
- Opsional untuk Linux Desktop Notification: paket `libnotify-bin` (Ubuntu/Debian) atau `libnotify` agar perintah `notify-send` tersedia.

### Cara A — Menjalankan dari Source Code GitHub (Direkomendasikan)
Cocok untuk pemakaian langsung maupun kontribusi kode:
```bash
git clone https://github.com/ihsanelfikrie/Daybreak.git
cd Daybreak
npm install
npm run build
npm start
```
Jika ingin perintah `daybreak` bisa dipanggil dari folder mana saja di terminal:
```bash
npm link
daybreak
```

### Cara B — Install Global via npm
```bash
npm install -g daybreak-pa
daybreak
```

Begitu dijalankan, Daybreak akan menyalakan server lokal di **`http://localhost:3456`** (otomatis pindah port ke `3457..3461` bila `3456` sedang terpakai) dan membuka browser secara otomatis. Jika sudah pernah dikonfigurasi sebagai aplikasi Web (PWA) lewat Chrome/Edge/Safari, kamu juga bisa menginstalnya lewat ikon **Install App** di address bar browser.

---

## 4. Setup Pertama Kali dalam < 5 Menit

Saat pertama kali membuka `http://localhost:3456`, kamu akan disambut **Kartu Onboarding** di bagian atas:
1. **Jalankan Uji Coba Instan (Opsional):** Klik **Coba Data Demo (1 Klik)** jika ingin melihat seluruh dashboard bekerja dulu dengan 5 tugas contoh (selesai, hari ini, sedang dikerjakan, tertinggal, dan Fast-Track). Kamu bisa menghapusnya kapan saja di tab **Koneksi Link**.
2. **Hubungkan Sumber Tugas Nyatamu:** Klik **Tambahkan Link Pertama** (tab **Koneksi Link**), pilih tipe (`Notion`, `Google Sheet`, `Kalender iCal`, atau `JSON Endpoint`), tempel link, klik **Periksa & Baca Link**, cek pemetaan kolom yang terdeteksi otomatis, lalu klik **Simpan Koneksi & Sync**.
3. **Hubungkan Notifikasi (Opsional):** Buka tab **Notifikasi**, scan QR **WhatsApp**, atau masukkan Token **Telegram Bot**, dan/atau centang **Notifikasi Desktop OS**.
4. **Atur Jam Kerja & Jadwal (Opsional):** Buka tab **Jadwal & Aturan**, pilih preset cepat (*Creator Night-Owl 06:00*, *Student Deadlines 06:00*, atau *Standard 9-to-5 00:00*), lalu klik **Simpan Aturan & Jadwal**.

---

## 5. Panduan Lengkap 5 Sumber Data (Koneksi Link)

### A. Demo Workspace (1-Klik)
- Mengisi `~/.daybreak/demo_items.json` dengan 5 tugas simulasi dinamis relatif terhadap tanggal hari ini.
- Mendukung tombol **✓ Selesai** dan **+1h** secara lokal serta muncul di seluruh shortcut **Tanya Daybreak** dan bot 2-arah.
- Menghapus konektor demo lewat tombol **Hapus** di tab **Koneksi Link** otomatis menghapus file `demo_items.json`.

### B. Notion Database (atau Halaman Induk Notion)
**Persiapan 1 Menit di Notion:**
1. Buka [notion.so/my-integrations](https://www.notion.so/my-integrations) -> **New Integration** -> beri nama (misalnya `Daybreak`) -> pastikan izin *Read content* & *Update content* aktif -> salin **Internal Integration Secret** (`ntn_...` atau `secret_...`).
2. Di halaman atau database Notion milikmu, klik tombol **`...`** (kanan atas) -> **Connections** -> **Connect to** -> pilih integration `Daybreak`.

**Tiga Cara Menghubungkan ke Daybreak:**
1. **Menempel Link Database Langsung:** Tempel URL database Notion (`https://www.notion.so/...`) -> Daybreak otomatis mengekstrak UUID database dan mengabaikan parameter tampilan seperti `?v=...`. Juga mendukung URL modal `?p=...`.
2. **Auto-Discover dari Halaman Notion:** Jika kamu menempel link **Halaman (Page)** yang di dalamnya terdapat *inline database* atau *child database*, Daybreak otomatis mencari dan menampilkan dropdown pemilih database yang ada di dalam halaman tersebut.
3. **Buatkan DB Notion Otomatis (Belum Punya Database):** Buat halaman kosong di Notion, hubungkan ke integration-mu (`...` -> Connections), tempel link halaman kosong itu di form Notion Daybreak, lalu klik **Buatkan DB Notion Otomatis**. Daybreak otomatis membuat database lengkap dengan kolom **Tugas/Task**, **Jadwal/Due Date**, **Status**, **Prioritas/Priority**, **Catatan/Notes**, serta 2 contoh tugas.

**Catatan Kemampuan Notion di Daybreak:**
- Mendukung berbagai tipe properti Notion: `title`, `rich_text`, `date`, `select`, `status`, `multi_select`, `checkbox`, `number`, `url`, `email`, `phone_number`, `created_time`, `last_edited_time`, `formula`, `people`, `rollup`, dan `unique_id`.
- Memuat hingga 10 halaman paginasi (`1000` baris terbaru) secara otomatis serta melakukan *retry* cerdas bila Notion merespons `429`, `502`, atau `503`.

### C. Google Sheets
1. Di Google Sheets, klik **Share** -> ubah *General access* menjadi **Anyone with the link (Viewer)**.
2. Salin URL sheet dari browser (baik link edit `/spreadsheets/d/<ID>/edit#gid=...` maupun link *Publish to the web* `/spreadsheets/d/e/2PACX-.../pub`).
3. Tempel ke form **Google Sheet** di Daybreak -> atur centang **Format tanggal Indonesia/DMY (`DD/MM/YYYY`)** sesuai isi sheet-mu -> klik **Periksa & Baca Link**.
4. Pilih kolom untuk **Judul**, **Deadline/Tanggal**, **Status (opsional)**, **Nilai Status Selesai** (pisah koma, contoh: `Done, Selesai, Lunas`), **Tanggal Masuk / Submit (opsional untuk deteksi Fast-Track)**, dan **Cutoff Tanggal Mulai (`Start Date Filter`, opsional)** jika kamu hanya ingin mengaudit tugas mulai tanggal tertentu ke atas (misal `2026-12-01`).
5. Batas ukuran CSV per file adalah **10 MB**.

### D. Kalender iCal (`.ics` / `webcal://`)
- Cocok untuk **Google Calendar (Secret address in iCal format)**, **Apple Calendar**, **Outlook**, atau feed jadwal kuliah.
- Protokol `webcal://` otomatis dikonversi ke `https://`.
- Mendukung lipatan baris iCal (*line unfolding*), pembacaan nama kalender (`X-WR-CALNAME`), event UTC (`...Z`) maupun tanggal lokal sesuai timezone kamu, pengecualian `EXDATE`, event berstatus `CANCELLED` (otomatis diabaikan), serta ekspansi **`RRULE`** (`DAILY`, `WEEKLY`, `MONTHLY` lengkap dengan `INTERVAL`, `COUNT`, dan `UNTIL` untuk rentang 7 hari ke belakang s.d. 35 hari ke depan).
- Event kalender yang tanggalnya sudah lewat dari hari kalender aktif otomatis ditandai selesai (*Past Event*) supaya tidak menumpuk sebagai utang tugas.

### E. JSON Endpoint (`REST API` / Webhook / Custom Feed)
- Cocok untuk menghubungkan API backend buatan sendiri, GitHub Issues API, daftar tugas custom, dll.
- Tempel URL `http://` atau `https://`. Jika struktur JSON membungkus daftar tugas di dalam properti tertentu (misalnya `response.data.tasks`), isi **Array Path** (misal `data.tasks`); jika kosong, Daybreak otomatis mencari di root array atau kunci `data`, `items`, `results`, `records`, `rows`, `tasks`, `events`.
- Mendukung field bersarang hingga kedalaman 2 menggunakan *dot-path* (misal `meta.dueDate`).

---

## 6. Memahami Radar Fokus, Night-Owl Rollover, & Fast-Track

### A. Night-Owl Workday Rollover
Aturan standar sistem komputer menganggap hari berganti tepat pukul **00:00**. Padahal bagi mahasiswa, kreator, maupun pekerja malam, jam `00:00 – 05:59` subuh masih merupakan sesi lembur dari "hari kerja kemarin".
- Jika kamu menyetel **Jam Pergantian Hari Kerja** ke **`06:00`**, maka saat kamu mengecek tugas pada hari Selasa pukul `02:00` dini hari, Daybreak tetap membaca **Hari Kerja = Senin** (ditandai badge `(Sesi Dini Hari)`). Tugas hari Senin tidak langsung dianggap terlambat sebelum pukul `06:00` pagi!
- Pilihan rollover yang tersedia di UI meliputi `00:00` hingga `09:00` (di-clamp aman antara `0..11`).

### B. Kategori Pengelompokan (Bucketing)
Berdasarkan tanggal tenggat (`dueDate`) dibanding tanggal hari kerja aktif (`diff = dueDate - workdayDate`):
1. **Tugas Tertinggal / Overdue Backlog (`diff < 0` dan belum selesai):** Ditandai badge `H+1`, `H+2`, dst.
2. **Fokus Hari Ini (`diff === 0` dan belum selesai):** Tugas yang jatuh tempo tepat pada hari kerja aktif.
3. **Sedang Dikerjakan (`inProgress`):** Tugas aktif yang statusnya mengandung kata kerja proses (`progress`, `doing`, `working`, `dikerjakan`, `proses`, `wip`, `review`, `revisi`, `jalan`).
4. **Selesai Hari Ini (`completedToday`):** Tugas yang selesai pada hari kerja aktif atau baru diselesaikan dengan status selesai.
5. **Radar Mendatang (`1 <= diff <= radarDaysAhead` dan belum selesai):** Agenda yang akan datang dalam `N` hari ke depan (`H-1`, `H-2`, dst.).

### C. Deteksi Urgent / Fast-Track
Sebuah tugas otomatis diberi label **Urgent / Fast-Track** bila memenuhi salah satu kondisi:
- Memiliki **Tanggal Masuk / Submit (`submittedDate`)** dengan jarak `dueDate - submittedDate <= urgentThresholdDays` (default `3` hari -> `Fast-Track H-2`, `Fast-Track Hari-H`, dll.) — sangat berguna untuk mendeteksi antrean desain/klien mendadak yang perlu biaya atau prioritas khusus!
- Atau jatuh tempo mepet (`0 <= diffWorkday <= Math.min(1, urgentThresholdDays)`) dan belum selesai (`H-1` / `Hari Ini`).
- Jika `urgentThresholdDays` diset ke `0`, deteksi mepet berbasis rentang hari dimatikan (kecuali tanggal sama).

---

## 7. Aksi Cepat 2-Arah Langsung di Kartu Tugas

Untuk konektor yang mendukung penulisan balik (**Notion** dan **Demo Workspace**), setiap kartu tugas di dashboard memiliki dua tombol cepat:
1. **`✓ Selesai` / `✓ Done`:**
   - Pada **Notion**: Otomatis memeriksa tipe kolom Status di database-mu (`status`, `select`, atau `checkbox`), lalu mengirim `PATCH /v1/pages/:id` menggunakan nilai selesai pertamamu (atau `checkbox: true`).
   - Pada **Demo**: Memperbarui `demo_items.json`.
   - Langsung menjalankan sinkronisasi ulang dan memperbarui angka KPI + daftar tugas tanpa perlu membuka tab Notion.
2. **`+1h` / `+1d` (Geser ke Besok):**
   - Pada **Notion**: Menggeser kolom tanggal deadline (`date.start`) +1 hari ke depan.
   - Pada **Demo**: Menambahkan +1 hari ke `dueDate` item tersebut.

---

## 8. Panduan Notifikasi & Bot Chat 2-Arah (WhatsApp, Telegram, Desktop)

### A. WhatsApp (Lokal via WhatsApp Web / Baileys)
1. Buka tab **Notifikasi** -> klik **Hubungkan / Scan QR**.
2. Scan QR code yang muncul langsung di browser melalui aplikasi **WhatsApp di HP -> Perangkat Tertaut (Linked Devices)**.
3. Kosongkan **Nomor Tujuan** jika ingin menerima pesan di chat WhatsApp dirimu sendiri (*Note to Self*), atau isi nomor tujuan (beserta **Kode Negara Default**, misal `62` untuk nomor Indonesia berawalan `08...`).
4. Klik **Simpan Pengaturan Notifikasi**, lalu uji dengan **Kirim Tes WA**.
5. **Keamanan & Batasan:** Sesi tersimpan lokal di `~/.daybreak/wa_auth/`. Jika memakai mode VPS/Docker 24/7 yang jarang dipantau, **Telegram** jauh lebih disarankan karena tidak pernah meminta scan ulang QR Web.

### B. Telegram Bot (Stabil untuk 24/7 & Server/Docker)
1. Chat **`@BotFather`** di Telegram -> kirim `/newbot` -> ikuti instruksi sampai mendapatkan Token (`123456789:ABC...`).
2. Tempel token di kolom Telegram pada tab **Notifikasi** -> klik **Cek Bot**.
3. Buka bot barumu di Telegram lalu kirim pesan **`/start`**.
4. Kembali ke Daybreak, klik **Deteksi Chat ID** -> pilih nama akun/chat kamu dari daftar yang muncul -> centang **Aktifkan pengingat Telegram** -> klik **Simpan Pengaturan Notifikasi**.
5. Pesan panjang (> 3800 karakter) otomatis dipecah menjadi beberapa pesan agar tidak ditolak oleh batas panjang Telegram.

### C. Perintah Bot Chat Interaktif 2-Arah (WhatsApp & Telegram)
Selama opsi **Aktifkan balas perintah WA 2-arah** / **Aktifkan bot Telegram 2-arah** dicentang, kamu bisa menanya Daybreak langsung lewat chat:

| Perintah (`ID`) | Perintah (`EN`) | Fungsi |
| :--- | :--- | :--- |
| `/sudah` | `/done` | Tugas apa yang sudah selesai hari ini |
| `/belum` | `/todo` | Tugas hari ini yang belum selesai |
| `/kerja` | `/working` | Tugas yang sedang dikerjakan saat ini |
| `/tertinggal` | `/overdue` | Daftar pekerjaan tertinggal dari hari sebelumnya |
| `/prioritas` | `/priorities` | Urutan tugas paling mendesak / Fast-Track |
| `/sync` | `/sync` | Memaksa sinkronisasi terbaru saat itu juga |
| `/tanya <pertanyaan>` | `/ask <question>` | Bertanya bebas tentang daftar tugasmu |
| `/help` / `/menu` | `/start` / `/help` | Menampilkan daftar perintah |

**Perlindungan Bot 2-Arah:**
- **Telegram:** Hanya membalas `chatId` yang terdaftar dan aktif melakukan *long-polling* dengan pembatalan `AbortController` saat dimatikan. Ketika polling aktif, **Deteksi Chat ID** membaca cache chat terbaru supaya tidak terjadi HTTP `409 Conflict`.
- **WhatsApp:** Hanya menerima perintah dari chat dirimu sendiri (*self-chat*) atau `targetPhone` individual yang dikonfigurasi, mengabaikan grup (`@g.us`) serta newsletter (`@newsletter`), melacak ID pesan keluar (`sentMessageIds`), dan mewajibkan awalan `/` atau `!` agar catatan biasa di *Note to Self* tidak memicu balasan bot.

### D. Notifikasi Desktop OS (Native)
- **macOS:** Menggunakan `osascript` (`display notification`).
- **Windows:** Menggunakan PowerShell `System.Windows.Forms.NotifyIcon` (judul dan isi dilewatkan lewat variabel environment sehingga aman dari shell injection).
- **Linux:** Menggunakan `notify-send` (`libnotify`). Otomatis memberi pesan ramah jika dijalankan di lingkungan headless/Docker tanpa display server.

---

## 9. Panduan Tanya Daybreak, AI Lokal/BYO-API, & Koneksi MCP

### A. Panel Tanya Daybreak di Dashboard
Di bagian atas tab **Radar Fokus**, tersedia 5 tombol shortcut sekali klik:
- **Hari ini apa yang sudah?**
- **Hari ini apa yang belum?**
- **Hari ini apa yang kukerjakan?**
- **Apa pekerjaan yang tertinggal?**
- **Apa yang paling mendesak?**

Kamu juga bisa mengetik pertanyaan bebas di kotak teks lalu menekan **Tanya**, atau klik **Salin ke AI Chat** untuk menyalin konteks pekerjaan nyatamu (dalam Markdown terstruktur) + pertanyaan agar siap ditempel ke ChatGPT Web, Claude Web, atau Antigravity tanpa API key sama sekali!

### B. Pilihan Mesin AI di Tab `AI & MCP`
1. **Built-in Local (Gratis · Tanpa API Key):** Berjalan 100% offline berbasis aturan pintar (*deterministic intent matching*) terhadap hasil audit real-time — cepat, bebas biaya, dan anti-halusinasi.
2. **OpenAI / ChatGPT / OpenRouter / Groq / Compatible:** Mendukung custom `Base URL` + model (default `gpt-4o-mini`).
3. **Anthropic Claude:** Menggunakan endpoint resmi `/v1/messages` (default `claude-3-5-sonnet-latest`).
4. **Google Gemini:** Mengirim API key secara aman melalui HTTP header `x-goog-api-key` (bukan lewat URL query string, default `gemini-2.5-flash`).
5. **Ollama Lokal:** Berjalan 100% lokal via `http://127.0.0.1:11434/v1` tanpa API key (default `llama3.2`).

Jika provider AI eksternal gagal dihubungi saat menanyakan shortcut di dashboard atau bot chat, Daybreak otomatis melakukan *fallback* aman ke **Built-in Local** (khusus mode tes **Tes Tanya AI** memakai mode ketat tanpa fallback agar kamu bisa tahu langsung apakah API key sudah valid).

### C. Menyambungkan ke AI Client via MCP (`daybreak --mcp`)
Tab **AI & MCP** menyediakan dua cara menyambungkan AI assistant favoritmu agar dapat memanggil tool **`daybreak_daily_brief`**, **`daybreak_ask`**, dan **`daybreak_sync`** secara langsung lewat standar **Model Context Protocol (MCP)** stdio:
1. **Install Otomatis 1-Klik:** Klik **Install 1-Klik** di sebelah client yang terdeteksi:
   - **Claude Desktop** (`claude_desktop_config.json`)
   - **Cursor** (`~/.cursor/mcp.json`)
   - **Claude Code** (`~/.claude.json`)
   - **Codex CLI** (`~/.codex/config.toml`)
   *Sebelum menulis, Daybreak selalu membuat file cadangan `.daybreak.bak` terlebih dahulu dan menjaga entri MCP lain milikmu tetap utuh.*
2. **Salin Config Manual (termasuk Antigravity):** Pilih tab snippet (`Antigravity / Claude / Cursor`, `Codex CLI (TOML)`, `Claude Code CLI`, atau `Context Markdown URL`) lalu klik **Salin Config MCP** atau buka `/api/export/context.md`.

---

## 10. Auto-Start Saat Laptop Menyala & Deployment Docker 24/7

### A. Auto-Start Lokal (Mac, Windows, Linux)
Kamu dapat mengaktifkan mode daemon otomatis setiap kali login ke komputer tanpa harus membuka terminal manual:
- **Lewat Web UI:** Buka tab **Jadwal & Aturan** -> bagian **Auto-Start saat Laptop Menyala** -> klik **Aktifkan Autostart**.
- **Lewat CLI:**
  ```bash
  daybreak --autostart on       # Aktifkan & daftarkan service
  daybreak --autostart status   # Cek status & lokasi file service
  daybreak --autostart off      # Nonaktifkan & hapus file service
  ```
- **Mekanisme Per OS:**
  - **macOS:** Membuat `~/Library/LaunchAgents/com.daybreak.assistant.plist` dan memuatnya via `launchctl load -w`.
  - **Windows:** Membuat skrip silent `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\daybreak.vbs` yang menjalankan `node dist/index.js --daemon` tanpa jendela CMD berkedip.
  - **Linux:** Membuat `~/.config/systemd/user/daybreak.service` dan mengaktifkannya via `systemctl --user enable --now daybreak.service`.

### B. Deployment Docker 24/7
Di repositori tersedia [Dockerfile](file:///Users/macbook/Daybreak/Dockerfile) yang memakai `node:20-alpine`, menyimpan data di `/data` (`DAYBREAK_HOME=/data`), dan menyediakan *healthcheck* di `/api/health`:

```bash
docker build -t daybreak .
docker run -d \
  --name daybreak \
  --restart unless-stopped \
  -p 3456:3456 \
  -e DAYBREAK_ACCESS_TOKEN="ganti-dengan-token-panjang-dan-acak" \
  -v daybreak_data:/data \
  daybreak
```
> **Penting:** Jika membuka port ke jaringan LAN / VPS (`DAYBREAK_HOST=0.0.0.0`), **selalu** set `DAYBREAK_ACCESS_TOKEN` agar dashboard dan API tidak terbuka bebas di jaringan.

---

## 11. Referensi CLI, Environment Variables, File Lokal, & REST API

### A. Perintah CLI Lengkap (`daybreak`)
| Perintah / Flag | Fungsi |
| :--- | :--- |
| `daybreak` | Menyalakan Web UI (`http://localhost:3456`), scheduler, bot Telegram/WA, dan membuka browser |
| `daybreak --daemon` | Menjalankan scheduler & Web UI di latar belakang tanpa membuka tab browser |
| `daybreak --no-open` | Sama seperti normal, tetapi tidak membuka browser secara otomatis |
| `daybreak --port <angka>` | Memilih port Web UI khusus (misalnya `--port 4000`) |
| `daybreak --token <rahasia>` | Mengunci Web UI & seluruh endpoint `/api/*` dengan Access Token |
| `daybreak --audit` (atau `--no-wa`) | Sinkronisasi satu kali, menyimpan `daily_focus.json` & `.txt`, mencetak ringkasan, lalu keluar |
| `daybreak --send` | Sinkronisasi lalu langsung mengirim notifikasi ke semua kanal aktif, lalu keluar |
| `daybreak --ask "<pertanyaan>"` | Tanya Daybreak langsung dari terminal (tambah `--cached` untuk memakai snapshot terakhir) |
| `daybreak --mcp` | Menjalankan server MCP stdio untuk Antigravity, Claude, Codex, dan Cursor |
| `daybreak --autostart <on\|off\|status>` | Mengatur atau melihat status autostart OS |
| `daybreak --version` (`-v`) | Menampilkan versi paket (`daybreak-pa v0.1.0`) |
| `daybreak --help` (`-h`) | Menampilkan bantuan CLI |

### B. Environment Variables
| Variabel | Default | Fungsi |
| :--- | :--- | :--- |
| `DAYBREAK_HOME` | `~/.daybreak` (`/data` di Docker) | Folder penyimpanan `config.json`, `state.json`, `daily_focus.*`, `wa_auth/`, dan `demo_items.json` |
| `DAYBREAK_PORT` | `3456` | Port HTTP server |
| `DAYBREAK_HOST` | `127.0.0.1` | Alamat bind HTTP (`127.0.0.1` hanya komputer sendiri; `0.0.0.0` di Docker) |
| `DAYBREAK_ACCESS_TOKEN` | *(kosong)* | Token akses opsional untuk mengunci Web UI & `/api/*` |
| `DAYBREAK_BLOCK_PRIVATE_FETCH` | `0` | Set ke `1` jika ingin memblokir konektor remote mengakses IP privat/LAN/localhost |
| `DAYBREAK_LANG` | Deteksi OS (`id`/`en`) | Bahasa default konfigurasi awal (`id` atau `en`) |

### C. File Lokal di `~/.daybreak/`
- `config.json` (`0600`) — Seluruh pengaturan, token Notion/Telegram/AI, daftar konektor, jadwal.
- `state.json` (`0600`) — Catatan slot notifikasi yang sudah terkirim (`lastSentBySlot`, dibersihkan otomatis > 30 hari).
- `daily_focus.json` (`0600`) & `daily_focus.txt` (`0600`) — Snapshot hasil audit terakhir dalam format JSON terstruktur dan teks siap baca AI/skrip.
- `demo_items.json` (`0600`) — Penyimpanan sementara saat Mode Demo aktif.
- `wa_auth/` (`0700`) — Kunci sesi terenkripsi WhatsApp Web lokal (`@whiskeysockets/baileys`).

### D. Ringkasan Endpoint HTTP API
- **Auth & Health:** `GET /api/health`, `GET /api/auth/status`, `POST /api/auth/login`, `POST /api/auth/logout`
- **Dashboard & Config:** `GET /api/status`, `PUT /api/config`, `GET /api/events` (SSE), `POST /api/sync`, `POST /api/items/action`
- **Connectors & Demo:** `POST /api/demo`, `POST /api/connectors/inspect`, `POST /api/connectors`, `PATCH /api/connectors/:id`, `DELETE /api/connectors/:id`, `POST /api/connectors/notion/create-template`
- **Notifiers:** `POST /api/notifiers/whatsapp/{connect,disconnect,test}`, `POST /api/notifiers/telegram/{verify,detect-chat,test}`, `POST /api/notifiers/desktop/test`
- **AI, MCP, Autostart & Export:** `POST /api/ask`, `POST /api/ask/prompt`, `GET /api/mcp/config`, `GET /api/mcp/clients`, `POST /api/mcp/install`, `GET /api/autostart`, `POST /api/autostart`, `GET /api/export/{focus.json,focus.txt,context.md}`

---

## 12. Arsitektur Keamanan & Privasi

Daybreak menerapkan lapisan pertahanan berlapis (*defense in depth*) untuk pemakaian lokal maupun self-host:

1. **Binding Loopback & Anti-DNS Rebinding:**
   - Secara default hanya mendengar pada `127.0.0.1:3456`. Jika diikat ke loopback, header `Host` non-lokal otomatis ditolak (`HTTP 403`).
2. **Proteksi CSRF Ketat (Origin, `Origin: null`, & Referer):**
   - Seluruh metode mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) memblokir `Origin` atau `Referer` lintas situs (`https://evil.example`) maupun `Origin: null`.
3. **Secret Masking & Pelindungan Kebocoran Error:**
   - Endpoint `GET /api/status`, `PUT /api/config`, dan endpoint konektor **tidak pernah mengembalikan token Notion, Bot Token Telegram, API Key AI, atau header JSON rahasia dalam bentuk teks polos** ke browser — seluruhnya dimasking (`••••abcd`) sambil tetap menjaga nilai aslinya saat pengaturan lain disimpan ulang.
   - Gemini API Key dikirim melalui header `x-goog-api-key` (tidak ditaruh di URL query).
   - Pesan error HTTP & log secara otomatis menyensor pola token (`bot...`, `ntn_...`, `secret_...`, `sk-...`, `AIza...`, query token) melalui `redactSensitiveText()`.
4. **Access Token Opsional & Cookie HMAC `HttpOnly` (`DAYBREAK_ACCESS_TOKEN`):**
   - Perbandingan token memakai `crypto.timingSafeEqual` berbasis SHA-256 (tahan serangan *timing attack*).
   - Cookie sesi (`daybreak_auth`) berisi tanda tangan **HMAC-SHA256** dengan flag `HttpOnly; SameSite=Strict` — token asli tidak pernah disimpan di cookie dan JavaScript browser tidak dapat membaca cookie auth tersebut.
5. **Content Security Policy (CSP) Ketat & Anti-XSS:**
   - Respons HTML mengirimkan header:
     - `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'`
     - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`
   - Tidak ada inline `<script>` maupun inline `onclick=` HTML di antarmuka web.
   - URL tugas dari Notion, Google Sheet, iCal, dan JSON disanitasi ketat (`sanitizeTaskUrl` di backend dan frontend) agar tautan berbahaya seperti `javascript:` atau `data:` tidak pernah dirender sebagai link aktif, dan tautan eksternal memakai `rel="noopener noreferrer"`.
6. **Anti-SSRF, Path Traversal, & Prototype Pollution:**
   - Pengambilan URL konektor dan AI Base URL hanya mengizinkan `http://` dan `https://`, memblokir endpoint metadata cloud (`169.254.169.254`, `169.254.170.2`, `metadata.google.internal`, `fd00:ec2::254`, `0.0.0.0`, rentang link-local `169.254.x.x`), serta memvalidasi ulang setiap hop redirect secara manual (`safeFetch`, maks 5 redirect) sambil melucuti header sensitif pada redirect lintas origin.
   - Set `DAYBREAK_BLOCK_PRIVATE_FETCH=1` untuk memblokir konektor mengakses jaringan privat/lokal (`10.x`, `172.16-31.x`, `192.168.x`, `127.x`, `localhost`) jika Daybreak dipakai sebagai layanan bersama.
   - Static server memvalidasi containment direktori dengan `fs.realpathSync` (tahan *path traversal* & *symlink escape*) serta menolak null-byte (`\0`).
   - Parser JSON HTTP (`readJsonBody`), loader config (`loadConfig`), dan dot-path JSON konektor (`getByPath`) memblokir properti berbahaya (`__proto__`, `constructor`, `prototype`).
7. **Perizinan File POSIX & Pembatasan Laju (*Rate Limiting*):**
   - Direktori `~/.daybreak` dan `wa_auth` diset `0700`; file `config.json`, `state.json`, `daily_focus.json`, `daily_focus.txt`, dan `demo_items.json` diset `0600` (hanya pemilik akun OS yang dapat membaca/menulis).
   - Batas body request JSON dibatasi maksimal `2 MB`, ukuran CSV/iCal/JSON remote dibatasi `10 MB`, dan percobaan login `/api/auth/login` (15x/menit) serta endpoint berat (`/api/ask`, `/api/sync`, `/api/connectors/inspect`, `/api/connectors/notion/create-template`: 60x/menit) dijaga oleh *sliding-window rate limiter*.

---

## 13. Troubleshooting & FAQ

- **Port `3456` sedang terpakai?**  
  Jalankan `daybreak --port 4000` (atau biarkan Daybreak otomatis memilih port berikutnya `3457..3461`).
- **Database Notion tidak ditemukan (404)?**  
  Pastikan halaman/database Notion sudah diundang ke Integration milikmu lewat menu **`...` -> Connections** di Notion, bukan hanya membuat integration-nya.
- **Google Sheet error "bersifat privat"?**  
  Ubah izin *Share* sheet menjadi **Anyone with the link -> Viewer**. Data hanya dibaca secara lokal di komputermu.
- **WhatsApp gagal kirim ke nomor `08...`?**  
  Pastikan **Kode Negara Default** diisi `62` di tab **Notifikasi** (atau gunakan format internasional `628...`), lalu klik **Simpan Pengaturan Notifikasi**.
- **Notifikasi Linux tidak muncul?**  
  Install paket `libnotify-bin` (`sudo apt install libnotify-bin` di Ubuntu/Debian) dan pastikan berjalan di sesi desktop dengan `DISPLAY`/`WAYLAND_DISPLAY` aktif.
- **Lupa mematikan `DAYBREAK_ACCESS_TOKEN` atau ingin mengganti token?**  
  Ubah env var `DAYBREAK_ACCESS_TOKEN` atau flag `--token`, lalu restart Daybreak. Sesi cookie lama otomatis tidak valid lagi.
- **Cara reset total konfigurasi?**  
  Matikan Daybreak, lalu hapus atau pindahkan folder `~/.daybreak` (atau lokasi `DAYBREAK_HOME` yang kamu pakai).
