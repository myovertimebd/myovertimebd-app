# My Overtime BD — 100% Login-Free, Server-Free PWA

Bangla + English (`BN/EN`) RMG Overtime & Salary Tracker in **Dark Neon Glass** theme using **Next.js 16.4.6** and **React 19.2.4**.

- **Zero Login / Zero Supabase / Zero Backend Server:** All records stay strictly on the user's own device (`localStorage` + `navigator.storage.persist()`).
- **Save to Phone / Gallery:**
  - **History → SAVE PNG:** downloads the monthly summary card directly to the device/gallery.
  - **Info Center → PAY SLIP:** printable A4 PDF pay slip with Amount in Words (EN + BN).
  - **Settings → Save Backup JSON / Restore JSON:** full offline backup & restore.
- **RMG 2026 Gazette (final; notified Dec 29, 2026, effective Dec 1, 2026):** Medical `৳1,000`, Transport `৳730`, Food `৳1,500` (`৳3,230`), Apprentice `৳13,505` (basic `৳6,850`), staff grades 1–4, minimum `+৳2,000` raise checker, `5%` annual increment projector, and effective-month salary history.
- **Official 2026–2027 BD Holidays (MoPA Nov 5, 2026)** + Bangla Calendar + Offline QR (`qrcode`) + DIFE `16357` Helpline.

## Run Locally (VS Code)
```bash
npm install
npm test
npm run lint
npm run build
npm run start
```
Open `http://localhost:3000`. No `.env` file or database is required.
