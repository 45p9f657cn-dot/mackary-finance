# MACKARY FINANCE

MACKARY FINANCE is a mobile-friendly Zambian Kwacha (ZMW) money tracker and installable Progressive Web App.

**Open the app:** https://45p9f657cn-dot.github.io/mackary-finance/

## What it includes

- Individual and Business workspaces with separate records
- Income, expenses, budgets, category plans, cash/bank/mobile balances, savings and investments
- Debt tracking with borrowed, paid, and outstanding amounts recalculated from payment records
- Monthly expected-income plans by individual and purpose
- Business sales, operating costs, reserves, inventory, and low-stock alerts
- Inventory barcode scanning from the menu search area; recognized item numbers locate stock, and new codes create an item setup row
- Expense history search and filters, monthly reports, recurring records, and a built-in calculator
- Font-size, theme, and dark-mode settings
- JSON backup and restore, CSV exports, automatic on-device recovery copies, and an installable offline app shell

## Opening the app on a phone

The app is hosted over HTTPS and can be installed from its **Install app** instructions.

- **iPhone:** Open the link in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** Open the link in Chrome, tap **More (⋮)**, then **Install app** or **Add to Home screen**.

For inventory barcode scanning, open the Business workspace and tap **Scan** beside the menu search. Allow camera access when asked. You can also take a barcode photo if live camera scanning is unavailable. The scanning library is loaded on demand, so an internet connection is needed the first time it is used. If the camera is blocked, enter the barcode manually.

## Profiles, encrypted sync, and backups

The app keeps an offline local profile for quick access. In **Monthly reports → Backup & restore**, you can also create a Supabase sync account and move an encrypted copy between devices. Cloud upload is manual: sign in, enter the same encryption passphrase on each device, unlock the vault, then choose **Upload this device** or **Restore from cloud**. The passphrase is separate from your account password and cannot be reset. If lost, the cloud copy cannot be decrypted.

Before sync can be used, open the Supabase project's SQL Editor and run [supabase/schema.sql](supabase/schema.sql) once. The app encrypts the full backup in the browser with AES-GCM and a PBKDF2-derived key before upload; the database holds only ciphertext, salt, and nonce. Row-level policies restrict vault reads to the signed-in account. A restore replaces both workspaces on that device after confirmation. If two devices have changed the vault, restore the latest version before uploading again.

Records remain on this device until you explicitly upload them. Downloaded JSON backups are also available; keep them private. Do not clear the browser's site data unless you have a backup. Supabase project configuration uses the public publishable key; never put a Supabase secret or service-role key in this repository.

## Background phone reminders

The app contains an optional reminder service for bills, debts, and expected income. **Background phone notifications are not active yet**: the Cloudflare Worker and database need to be deployed, and the Worker address must be added to `push-config.json`. See [the setup guide](push-worker/README.md). This service sends reminder details only; it does not synchronize finance records.

## Publishing updates

The public app is served from this repository's `main` branch with GitHub Pages. Changes to `index.html`, `sw.js`, the manifest, or icons become visible after Pages publishes the latest commit. The service worker may keep an older app shell until it updates; refresh or reopen the app if a change does not appear.
