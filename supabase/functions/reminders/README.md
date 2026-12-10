# Supabase phone reminders

This service sends bill, debt, and expected-income reminders to a subscribed phone when the app is closed. It stores only the phone's push subscription and reminder names, amounts, purposes, and dates. Other finance records stay on the phone.

Project: [Supabase Dashboard](https://supabase.com/dashboard/project/pxbsdkxypwjrygxdquce)

## Deploy the function

1. In Supabase Dashboard, open **Edge Functions** and create a function named `reminders`.
2. Copy all of `index.ts` into the function editor and deploy it. Keep the function's public JWT verification turned **off**; the code checks a per-device token and a separate private cron token itself.
3. Generate a VAPID key pair on a computer with Node.js installed:
   
   ```sh
   npx --yes web-push generate-vapid-keys
   ```
   
   Copy the **public** key and **private** key. In **Edge Function Secrets**, save:
   
   | Secret name | Value |
   | --- | --- |
   | `VAPID_SERVER_PUBLIC_KEY` | Generated public key |
   | `VAPID_SERVER_PRIVATE_KEY` | Generated private key |
   | `VAPID_SUBJECT` | `https://45p9f657cn-dot.github.io/mackary-finance/` |
   | `REMINDER_CRON_SECRET` | Generated in the next section |
   
   Keep the private VAPID key and cron secret in Supabase only. Never put them in GitHub or the app. Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the function automatically.
4. Open [SQL Editor](https://supabase.com/dashboard/project/pxbsdkxypwjrygxdquce/sql/new), run `phone-reminders.sql` from this folder, and wait for success.
5. Copy the generated cron secret into Edge Function Secrets. In SQL Editor run:
   
   ```sql
   select decrypted_secret
   from vault.decrypted_secrets
   where name = 'mackary_reminder_cron_secret';
   ```
   
   Paste the result as the value for `REMINDER_CRON_SECRET`, then save the secret.
6. Schedule the daily check in SQL Editor. This uses the already-shared public key and sends no finance records:
   
   ```sql
   select cron.schedule(
     'mackary-finance-phone-reminders',
     '0 6 * * *',
     $$
     select net.http_post(
       url := 'https://pxbsdkxypwjrygxdquce.supabase.co/functions/v1/reminders/send-due',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'apikey', 'sb_publishable_L0bj50xZuChiAiffYhDung_IQFXyOxn',
         'x-reminder-cron-secret',
           (select decrypted_secret from vault.decrypted_secrets
            where name = 'mackary_reminder_cron_secret')
       ),
       body := '{}'::jsonb
     );
     $$
   );
   ```
   
   This runs at 06:00 UTC, or 08:00 in Zambia. Schedule it once.
7. After deployment, set `apiUrl` in the repository's root `push-config.json` to:
   
   ```
   https://pxbsdkxypwjrygxdquce.supabase.co/functions/v1/reminders
   ```
   
   Save the change to GitHub. Once GitHub Pages updates, the app will show **Enable phone reminders** in **Settings**.

## Enable on the phone

On iPhone, add MACKARY FINANCE to the Home Screen and open it from that icon. Open **Settings → Background phone reminders → Enable phone reminders** and allow notifications. Use **Send test notification** to confirm delivery. iPhone web push requires iOS/iPadOS 16.4 or later.

The daily sender checks at 8:00 a.m. Zambia time. Bills follow the chosen lead time and due date, debts remind three days before and on the due date, and expected income reminds on the first day of the expected month. Internet access and notification permission are required.

To stop reminders on a device, choose **Turn off phone reminders** in the app. This removes that phone's push subscription and reminder schedule from Supabase.
