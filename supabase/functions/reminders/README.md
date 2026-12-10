# Supabase phone reminders

This service sends bill, debt, and expected-income reminders to a subscribed phone when the app is closed. It stores only the phone's push subscription and reminder names, amounts, purposes, and dates. It does not upload other finance records.

## One-time setup

Use the Supabase project at `https://supabase.com/dashboard/project/pxbsdkxypwjrygxdquce`.

1. Create an Edge Function named `reminders` in **Edge Functions**. Paste the contents of `index.ts` and deploy it. The function has a dependency on `@supabase/supabase-js` and `@block65/webcrypto-web-push), which Supabase resolves from the npm imports.
2. In **Edge Function Secrets**, add:
   - `VAPID_SERVER_PUBLIC_KEY`
   - `VAPID_SERVER_PRIVATE_KEY`
   - `REMINDER_CRON_SECRET`
   - `VAPID_SUBJECT` set to `https://45p9f657cn-dot.github.io/mackary-finance/`
   
   Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to deployed functions. If your project does not provide `SUPABASE_SERVICE_ROLE_KEY), add it as a secret from **Project Settings → API Keys**. Never put this key in GitHub or in the app.
3. Generate a VAPID key pair on your computer with Node.js installed:
   
   ```sh
   npx --yes web-push generate-vapid-keys
   ```
   
   Put the public key in `VAPID_SERVER_PUBLIC_KEY` and the private key in `VAPID_SERVER_PRIVATE_KEY`. Keep the private key only in Supabase Edge Function Secrets.
4. Run `phone-reminders.sql` in **SQL Editor**. It creates the two private tables, enables the daily scheduler, and creates a random cron secret in Supabase Vault.
5. Copy the secret into Edge Function Secrets:
   
   ```sql
   select decrypted_secret
   from vault.decrypted_secrets
   where name = 'mackary_reminder_cron_secret';
   ```
   
   Copy the result into the `REMINDER_CRON_SECRET` value, then save. Do not put it in GitHub or send it in chat.
6. Schedule the daily sender in SQL Editor. Replace `YOUR_PUBLISHABLE_KEY` with the public key already present in `supabase-config.json`:
   
   ```sql
   select cron.schedule(
     'mackary-finance-phone-reminders',
     '0 6 * * *',
     $$
     select net.http_post(
       url := 'https://pxbsdkxypwjrygxdquce.supabase.co/functions/v1/reminders/send-due',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'apikey', 'YOUR_PUBLISHABLE_KEY',
         'x-reminder-cron-secret',
           (select decrypted_secret from vault.decrypted_secrets
            where name = 'mackary_reminder_cron_secret')
       ),
       body := '{}'::jsonb
     );
     $$
   );
   ```
   
   The schedule is 06:00 UTC, which is 08:00 in Zambia.
7. After the function is deployed and secrets are saved, set `apiUrl` in the repository's root `push-config.json` to:
   
   ```
   https://pxbsdkxypwjrygxdquce.supabase.co/functions/v1/reminders
   ```
   
   Commit the file so GitHub Pages publishes it. The app will then show **Enable phone reminders** in **Settings**.
8. On iPhone, add the app to the Home Screen, open the installed icon, then open **Settings → Background phone reminders → Enable phone reminders** and allow notifications. Press **Send test notification** to confirm.

## Delivery schedule

The daily sender checks at 8:00 a.m. Zambia time. Bills use the chosen lead time and due date, debts remind three days before and on the due date, and expected income reminders arrive on the first day of the month. An internet connection and granted phone notification permission are required. On iPhone, web push requires iOS/iPadOS 16.4 or newer and the app installed to the Home Screen.

To stop a phone, choose **Turn off phone reminders** in app Settings. This deletes that device's reminder schedule and push subscription from the database.
