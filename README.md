# FinPilot V1 — local-first personal finance PWA

## Features
- Mobile-first dashboard with monthly income, expenses and net cash flow
- Add income and expense transactions
- Local IndexedDB storage
- Search and filter transactions
- Spending breakdown by category
- JSON backup export and restore
- Optional browser speech recognition for voice-assisted entry
- PWA manifest and service worker for install/offline shell

## Run locally
A PWA service worker requires HTTPS or localhost. Do not open `index.html` directly as a `file://` URL.

For local testing with a development server:
1. Unzip the project.
2. Serve this folder using any static web server on `localhost`.
3. Open the served URL in Chrome.

For phone installation:
1. Deploy the contents of this folder to an HTTPS static host (for example GitHub Pages).
2. Open the HTTPS URL in Chrome on Android.
3. Use Chrome menu → Add to Home screen / Install app.

## Privacy
Transaction records are stored in IndexedDB in the browser profile on the device. No AI API or remote database is used. The deployed app shell is served from the hosting provider and cached for offline use. Browser storage is not a substitute for encrypted backup. Export backups and store them securely. Do not use on shared devices.

## Backup
Settings → Download backup creates a JSON backup. Restore replaces all existing local transactions after confirmation.

## Known V1 limits
- Voice recognition depends on browser support and may use the browser/device speech service; it is not guaranteed to be fully offline.
- No account sync, bank connectivity, investment valuation or cloud AI.
- No encryption of the live IndexedDB database in this version.
- Backup JSON is not encrypted. Keep it private.


## Supabase authentication update (V1)

This version adds email/password sign-in using Supabase. It does **not** sync transaction data to Supabase. Existing IndexedDB transaction records remain local to the browser.

### Configure before deploying

1. Open `auth.js`.
2. Replace `PASTE_YOUR_PROJECT_URL_HERE` with your Supabase Project URL.
3. Replace `PASTE_YOUR_PUBLISHABLE_KEY_HERE` with your Supabase Publishable Key (or legacy anon public key).
4. Never use a `service_role` key or a `sb_secret_...` key in this browser app.
5. In Supabase Authentication → URL Configuration, set the Site URL and allowed redirect URL to your GitHub Pages URL: `https://vinothumapathi.github.io/FinBitz/`.
6. Commit and push all updated files to GitHub Pages.
7. Open the website, sign in using the user created in Supabase, and test sign-out/sign-in.

The Supabase JS library is loaded from jsDelivr, so the first authentication attempt requires internet access. Existing local transaction functionality remains in `app.js`.


## Password recovery update

This version adds a password recovery form. When a Supabase recovery link is opened, FinPilot displays a Set a new password screen and calls `auth.updateUser({ password })`.

Before deploying:
- Preserve your actual Project URL and Publishable Key in `auth.js` (the downloaded file contains placeholders).
- Upload `index.html`, `auth.js`, and `styles.css` to the repository root.
- Ensure the Supabase Authentication URL Configuration allows `https://vinothumapathi.github.io/FinBitz/` as a redirect URL.
