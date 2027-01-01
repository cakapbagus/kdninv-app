# PRD v1 — KDNINV (Sistem Pengajuan Nota)

> Status: Draft v1, disusun dari kode yang ada (reverse-engineered). Bagian bertanda **TBD** perlu konfirmasi pemilik produk.
> Tanggal: 2026-12-09

---

## 1. Executive Summary

**Problem Statement**
Pengajuan bukti kas/bank keluar di KDNINV dilakukan manual. Persetujuan lambat, nomor nota tidak konsisten, dan jejak siapa yang mengajukan, menyetujui, dan membayar sulit dilacak.

**Proposed Solution**
Aplikasi web PWA internal untuk mengajukan nota, disetujui manager, lalu ditandai selesai (dibayar) oleh admin. Setiap langkah memiliki nomor nota otomatis, tanda tangan QR, lampiran, dan notifikasi push.

**Success Criteria** (target angka **TBD**, usulan awal)
- Waktu rata-rata dari `pending` ke `approved` ≤ 24 jam.
- 100% nota memiliki nomor unik format `NNN/KDNINV/YYYY` tanpa duplikat.
- 100% nota `finished` memiliki bukti bayar (`finish_files`) dan tanda tangan admin.
- ≥ 80% pengguna aktif mengaktifkan notifikasi push.
- 0 temuan keamanan tingkat tinggi terbuka (lihat §4.3) sebelum rilis v1.1.

---

## 2. User Experience & Functionality

### 2.1 User Personas
| Persona | Role sistem | Kebutuhan utama |
|---|---|---|
| Staf pengaju | `user` | Mengajukan nota cepat, memantau status, revisi bila ditolak |
| Admin keuangan | `admin` | Melihat semua nota, membayar dan mengunggah bukti, mengelola user dan rekening |
| Manager | `manager` | Menyetujui/menolak nota, mengelola admin |

### 2.2 Akses halaman
| Halaman | Role |
|---|---|
| `/login` | publik |
| `/dashboard` | semua role |
| `/pengajuan` | user, admin |
| `/history` | user, admin |
| `/admin` | admin, manager |

### 2.3 Alur status
```mermaid
stateDiagram-v2
  [*] --> pending: user/admin submit
  pending --> approved: manager approve
  pending --> rejected: manager reject (wajib alasan)
  rejected --> pending: pengaju edit
  pending --> pending: pengaju edit
  approved --> finished: admin upload bukti bayar
  finished --> [*]
```

### 2.4 User Stories & Acceptance Criteria

**US-1 Login**
As a pengguna, I want to login dengan password atau passkey so that saya bisa masuk dengan aman.
- Login username/password menerbitkan cookie httpOnly `kdninv_session` (JWT HS256), masa berlaku 8 jam, atau 30 hari jika "remember me".
- reCAPTCHA v3 skor minimal 0.5 bila `RECAPTCHA_SECRET_KEY` diset.
- Passkey (WebAuthn) dengan user verification wajib; challenge kedaluwarsa 5 menit.
- Pengguna dapat mendaftarkan passkey dari Sidebar.

**US-2 Mengajukan nota**
As a staf, I want to mengisi form pengajuan so that pembayaran saya diproses.
- Form berisi tanggal, divisi, rekening sumber dan penerima, daftar item (nama, jumlah, satuan, harga), keterangan, maksimal 3 lampiran.
- Lampiran: maks 2 MB per file, tipe jpeg/png/webp/gif/pdf; gambar dikompres ke WebP di browser.
- Server menghitung ulang total per item, grand total, dan terbilang (Bahasa Indonesia).
- Nomor nota dibuat server via `generate_no_nota(year)`, retry hingga 5 kali jika bentrok.
- Rekening baru otomatis tersimpan ke buku rekening.
- Manager menerima notifikasi push.

**US-3 Menyetujui atau menolak**
As a manager, I want to approve/reject nota so that hanya pengeluaran sah yang dibayar.
- Approve menyimpan `signature_manager` = `"username | dd/MM/yyyy HH:mm:ss"` dan `approved_at`.
- Reject wajib mengisi `rejection_reason`.
- Pengaju menerima push; saat approve, admin juga menerima push.
- **v1.1:** aksi hanya diizinkan saat status `pending`.

**US-4 Menyelesaikan pembayaran**
As an admin, I want to menandai nota selesai dengan bukti bayar so that ada jejak audit pembayaran.
- Wajib unggah bukti (`finish_files`), menyimpan `signature_admin_finish` dan `finished_at`.
- Pengaju menerima push.
- **v1.1:** hanya diizinkan saat status `approved`.

**US-5 Revisi nota**
As a pengaju, I want to mengedit nota pending/ditolak so that bisa diajukan ulang.
- Hanya pengaju asli, hanya saat status `pending` atau `rejected`.
- Edit mengembalikan status ke `pending`, mengosongkan data approval/penolakan, dan memberi notifikasi ke manager.
- **v1.1:** server menghitung ulang total seperti saat submit.

**US-6 Riwayat dan dashboard**
As a pengguna, I want to melihat daftar dan detail nota so that saya tahu statusnya.
- User hanya melihat nota sendiri; admin dan manager melihat semua.
- Detail menampilkan QR tanda tangan tiap tahap dan unduhan ZIP dokumen beserta lampiran.
- Admin dapat memfilter berdasarkan status dan tanggal.

**US-7 Manajemen user**
As an admin/manager, I want to mengelola akun so that akses terkontrol.
- Manager membuat admin; admin membuat user.
- Manager dapat menghapus/reset password admin dan user; admin hanya user.
- Pengguna dapat mengubah nama lengkap dan password (wajib password lama, minimal 6 karakter).

**US-8 Rekening**
As an admin/manager, I want to mengelola buku rekening so that data bank konsisten.
- Rekening unik per `(no_rekening, bank)`.
- Edit dan hapus: admin, manager.

**US-9 Notifikasi & PWA**
As a pengguna, I want to menerima notifikasi dan memasang aplikasi so that saya tidak melewatkan update.
- Toggle subscribe/unsubscribe push; langganan yang mengembalikan 410 dihapus otomatis.
- Aplikasi dapat dipasang (manifest + service worker `public/sw.js`, cache network-first).

### 2.5 Non-Goals (v1)
- Integrasi langsung ke bank atau eksekusi transfer otomatis.
- Approval bertingkat (lebih dari satu manager) atau batas nominal per role.
- Hapus nota, multi-tenant/multi-perusahaan, aplikasi native mobile.
- Laporan akuntansi atau ekspor ke software akuntansi (**TBD** untuk v2.0).

---

## 3. AI System Requirements
Tidak berlaku. Aplikasi tidak memakai komponen AI.

---

## 4. Technical Specifications

### 4.1 Architecture Overview
```mermaid
flowchart LR
  B[Browser / PWA] -->|cookie JWT| MW[middleware.ts<br/>cek role per halaman]
  MW --> P[Next.js App Router pages]
  B --> API[Route Handlers /app/api]
  API --> DB[(Neon Postgres)]
  API --> CL[Cloudinary<br/>kdninv/userId]
  API --> WP[Web Push VAPID]
  WP --> SW[public/sw.js]
  CRON[Cron eksternal] -->|x-cron-secret| KA[/api/cron/keep-alive/]
  KA --> DB
```

**Stack:** Next.js 15 (App Router, Turbopack), React 19, TypeScript 5.8, Tailwind 3.4, Neon serverless Postgres, `jose`, `bcryptjs` (cost 12), `@simplewebauthn` v13, `cloudinary`, `web-push`, `qrcode`, `jszip`. Deploy ke Vercel.

### 4.2 Integration Points

**API**
| Endpoint | Method | Fungsi |
|---|---|---|
| `/api/auth/login`, `/logout`, `/me` | POST/POST/GET | Sesi |
| `/api/auth/update-profile`, `/change-password` | POST | Profil |
| `/api/webauthn/register`, `/login?step=start\|finish` | POST | Passkey |
| `/api/pengajuan` | GET/POST | List & submit |
| `/api/pengajuan/[id]` | GET/PATCH | Detail, approve/reject/finish/edit |
| `/api/nota-counter` | GET | Preview nomor berikutnya |
| `/api/rekening` | GET/POST/PUT/DELETE | Buku rekening |
| `/api/upload` | POST | Upload ke Cloudinary |
| `/api/users`, `/api/users/[id]` | GET/POST/PATCH/DELETE | Manajemen user |
| `/api/push` | GET/POST/DELETE | Langganan push |
| `/api/cron/keep-alive` | GET | Menjaga Neon tetap aktif |

**Database** (`database/schema.sql`): `users`, `pengajuan`, `nota_counter`, `rekening`, `push_subscriptions`, `webauthn_challenges`, `webauthn_credentials`.

**Environment variables:** `DATABASE_URL`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_EMAIL`, `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`, `WEBAUTHN_RP_NAME`, `CRON_SECRET`.

### 4.3 Security & Privacy
Data yang diproses: nama, nomor rekening bank, nominal, bukti transaksi. Semua dianggap rahasia internal.

**Wajib diperbaiki sebelum v1.1 (prioritas tinggi):**
1. Hapus fallback JWT secret di `lib/auth.ts`; aplikasi gagal start bila `JWT_SECRET` kosong.
2. Validasi transisi status di `PATCH /api/pengajuan/[id]` (approve/reject hanya dari `pending`, finish hanya dari `approved`); kembalikan 404 untuk id tidak ada.
3. Hitung ulang `items`, `grand_total`, `grand_total_terbilang` di server saat edit.
4. Validasi input submit: tanggal valid, `jumlah` dan `harga` > 0, tidak NaN. `signature_user` dibuat di server.
5. Upload: jangan `overwrite: true` dengan nama file klien; gunakan `public_id` acak. Validasi URL lampiran harus milik Cloudinary dan folder user.
6. Wajibkan `CRON_SECRET`.

**Prioritas sedang:**
7. Rate limiting login dan pesan error generik ("username atau password salah").
8. Re-cek role/keberadaan user ke DB (atau versi token) agar user terhapus atau diturunkan role langsung kehilangan akses.
9. Batasi `POST /api/rekening` untuk admin/manager, atau jangan menimpa `nama` yang sudah ada.
10. Pagination pada `GET /api/pengajuan`; jangan kirim pesan error DB mentah ke klien.
11. Password minimal 8 karakter.
12. Tambahkan foreign key (atau soft delete user) agar tidak ada data yatim.

---

## 5. Risks & Roadmap

### 5.1 Phased Rollout
| Fase | Cakupan |
|---|---|
| **MVP (v1.0, sudah berjalan)** | Semua fitur US-1 s.d. US-9 |
| **v1.1 (hardening)** | Perbaikan keamanan §4.3 butir 1–12; sinkronkan `schema.sql` (kolom `aaguid`, `device_name`); hapus kolom lampiran lama (`file_url`, `file_public_id`, `file_name`); hapus dependency `@ducanh2912/next-pwa` yang tidak dipakai; pembersihan file Cloudinary via `deleteFromCloudinary` |
| **v2.0 (TBD)** | Kelola/hapus passkey, pembatalan nota, laporan & ekspor, audit log terpisah, approval bertingkat |

### 5.2 Technical Risks
| Risiko | Dampak | Mitigasi |
|---|---|---|
| Cold start Neon | Request pertama lambat | Cron keep-alive (sudah ada) |
| Schema drift `webauthn_credentials` | Registrasi passkey gagal di DB baru | Migrasi kolom + versikan skema |
| Preview nomor nota berbeda dari nomor final | Kebingungan pengguna | Label "perkiraan" di UI |
| Kuota Cloudinary | Upload gagal | Bersihkan file yatim, monitor kuota |
| Push tidak didukung (iOS non-PWA) | Notifikasi tidak sampai | Status juga terlihat di dashboard |
| JWT tidak bisa dicabut (hingga 30 hari) | Akses tetap ada setelah user dihapus | Butir 8 §4.3 |

---

## 6. Pertanyaan Terbuka
1. Berapa target angka KPI (waktu approval, jumlah nota per bulan)?
2. Apakah perlu batas nominal yang butuh approval tambahan?
3. Apakah nota boleh dibatalkan/dihapus, dan oleh siapa?
4. Berapa lama data dan lampiran harus disimpan (retensi)?
5. Apakah manager juga boleh mengajukan nota?
