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

## Profiles, records, and backups

The app has **no password login and no online user accounts**. The name and workspace type selected at setup identify the local profile only. Your records are stored in the browser on that device; Individual and Business records are kept separate. They do not sync to another phone or browser, and the records are not encrypted. Anyone who can use that browser on the device may be able to open the app.

Use **Monthly reports → Download backup** to save a copy of both workspaces. Store the file somewhere private. **Restore backup** replaces the records currently stored on that device. Do not clear the browser's site data if you need records that have not been backed up. To move records to another device, download a backup on the original device and restore it on the other device.

## Background phone reminders

The app contains an optional reminder service for bills, debts, and expected income. **Background phone notifications are not active yet**: the Cloudflare Worker and database need to be deployed, and the Worker address must be added to `push-config.json`. See [the setup guide](push-worker/README.md). This service sends reminder details only; it does not synchronize finance records.

## Publishing updates

The public app is served from this repository's `main` branch with GitHub Pages. Changes to `index.html`, `sw.js`, the manifest, or icons become visible after Pages publishes the latest commit. The service worker may keep an older app shell until it updates; refresh or reopen the app if a change does not appear.
