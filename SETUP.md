# Dose Investment: putting the website online

This guide is for someone who doesn't write code. Do the steps in order. It takes about 45 minutes, and everything you sign up for is free.

You'll create three free accounts:

| Service | What it does for us |
|---|---|
| **GitHub** | Keeps the website's files and makes a backup of the database every day |
| **Supabase** | Holds the database, the logins and the uploaded photos |
| **Cloudflare** | Puts the website on the internet |

> Keep a private note open while you work, such as a password manager or a locked note. You'll copy a few keys into it. **Never** post these keys in a chat, an email or a public file.

---

## Step 1: Create a GitHub account and upload the website files

1. Go to **github.com** and sign up with the company email address.
2. Click **+** at the top right, then **New repository**.
   - Repository name: `dose-investment`
   - Choose **Private**.
   - Click **Create repository**.
3. On the new page, click the link **uploading an existing file**.
4. Unzip `dose-investment.zip` on your computer. Open the unzipped folder and select **everything inside it**, including the hidden `.github` folder. On a Mac, press Cmd + Shift + . (period) in Finder to show hidden files. Drag it all onto the GitHub page.
5. Wait until the upload finishes, then click **Commit changes**.

✅ You should now see the folders `src`, `supabase` and `.github`, plus a file called `package.json`.

---

## Step 2: Create the database (Supabase)

1. Go to **supabase.com**, click **Start your project**, and choose **Continue with GitHub**.
2. Click **New project**.
   - Name: `dose-investment`
   - Database password: click **Generate a password**, then **copy it into your private note**. You'll need it in step 7.
   - Region: pick the one closest to Egypt, for example *Central EU (Frankfurt)*.
   - Click **Create new project** and wait about 2 minutes.
3. In the left menu, open **SQL Editor** and click **New query**.
4. Open the file `supabase/01-setup.sql` from the unzipped folder in any text editor. Copy **all** of it, paste it into Supabase, and click **Run**.
   ✅ The bottom panel says **Dose database setup complete.**
5. Click **New query** again. Paste all of `supabase/02-sample-data.sql` and click **Run**.
   This adds clearly marked **[Sample]** projects so the site isn't empty. You'll delete them later.

---

## Step 3: Lock down sign-ups and create the first admin

1. In Supabase, open **Authentication**, then **Sign In / Providers** (on some versions: *Settings*).
   - Turn **OFF** the switch **Allow new users to sign up**, then click **Save**.
   - From now on, accounts can only be created from the admin portal.
2. Open **Authentication**, then **Users**. Click **Add user**, then **Create new user**.
   - Enter your email and a strong password.
   - Tick **Auto Confirm User**.
   - Click **Create user**.
3. Open **SQL Editor**, then **New query**. Paste the line below with **your** email in it, and click **Run**:

   ```sql
   select make_admin('you@yourcompany.com');
   ```

   ✅ The result says **… is now an admin.**

---

## Step 4: Copy the three keys

In Supabase, open **Project Settings** (the gear icon at the bottom left), then **API Keys**. Copy these into your private note:

| Name in this guide | Where to find it |
|---|---|
| `SUPABASE_URL` | The **Project URL**, which looks like `https://abcdefgh.supabase.co`. If it isn't on this page, click **Connect** at the top of the project. |
| `SUPABASE_ANON_KEY` | The **Publishable key** (starts with `sb_publishable_`). On older screens it's the **anon public** key. |
| `SUPABASE_SERVICE_ROLE_KEY` | A **Secret key** (starts with `sb_secret_`; click the eye icon to reveal it). On older screens it's the **service_role** key. ⚠️ This key can do anything in the database. Keep it secret. |

---

## Step 5: Put the site online (Cloudflare)

1. Go to **dash.cloudflare.com/sign-up** and create an account with the company email.
2. In the left menu, open **Compute (Workers)**, then **Workers & Pages**. Click **Create application**, then **Import a repository** (click **Get started**).
3. Click **Connect GitHub**, allow access to the `dose-investment` repository, and select it.
4. On the settings screen:
   - Project name: `dose-investment`
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - Click **Save and Deploy**.
   The first build takes 3–5 minutes.
5. When it finishes, open the Worker, then **Settings**, then **Variables and Secrets**, and click **+ Add**. Add three entries, one per key:

   | Type | Name | Value |
   |---|---|---|
   | **Secret** | `SUPABASE_URL` | the Project URL |
   | **Secret** | `SUPABASE_ANON_KEY` | the Publishable / anon key |
   | **Secret** | `SUPABASE_SERVICE_ROLE_KEY` | the Secret / service_role key |

   Click **Deploy** to save.

   > Use **Secret** for all three. Secrets stay in place when the site redeploys; "Text" variables can be wiped by a deploy, and the site then shows "The database is not connected yet".

✅ Your site is live at the address shown on the Worker page. It looks like `https://dose-investment.YOUR-NAME.workers.dev`.

---

## Step 6: First login

1. Open `https://YOUR-SITE-ADDRESS/login` and sign in with the account from step 3.
2. You're now in the **Admin portal**. Start with:
   - **Site settings:** enter the WhatsApp number and the phone number for the floating buttons, your email and address, and the home page texts and photo.
   - **News ticker:** replace the sample lines.
   - **Areas**, **Developers**, **Projects:** add real content, then delete everything marked **[Sample]**.
   - **User accounts:** create accounts for partners. Choose **Partner** for dashboard-only access, or **Admin** for full access.
3. Partners sign in at the same `/login` address and land on the **Market map** dashboard.

---

## Step 7: Turn on daily database backups

The free Supabase plan doesn't back up your data, so GitHub does it every night.

1. In Supabase, click **Connect** at the top of the project, then open the **Connection string** tab.
   - Choose **Session pooler** and copy the address. It starts with `postgresql://`.
   - Replace `[YOUR-PASSWORD]` in it with the database password from step 2.
2. On GitHub, open the repository, then **Settings**, then **Secrets and variables**, then **Actions**. Click **New repository secret**.
   - Name: `SUPABASE_DB_URL`
   - Secret: paste the address from step 1.
3. Open the **Actions** tab, then **Database backup**, then **Run workflow** to test it.
   ✅ A green tick appears. The backup file is listed under **Artifacts**.

Backups are kept for 14 days. The nightly backup also counts as database activity, which stops Supabase from pausing the free project after a quiet week.

> Uploaded **photos** are not inside this backup. Keep the original photos in a company drive too.

---

## Step 7b (optional): Email me when someone sends an enquiry

Every new lead can also be emailed to you. It uses **Resend**, which is free for up to 100 emails a day.

1. Go to **resend.com**, sign up with the email address that should receive the alerts, and open **API Keys**. Click **Create API Key** (permission: *Sending access*) and copy it into your private note.
2. In Cloudflare, open the Worker, then **Settings**, then **Variables and Secrets**. Add two **Secrets**:

   | Type | Name | Value |
   |---|---|---|
   | **Secret** | `RESEND_API_KEY` | the key from step 1 |
   | **Secret** | `LEAD_ALERT_TO` | the email that receives alerts (several: separate with commas) |

3. Send a test enquiry from any project page. The email arrives within a minute.

> Until you add your own domain in Resend (**Domains**, then follow the steps), Resend only delivers to the email you signed up with, and the sender shows as `onboarding@resend.dev`. After adding a domain, add a third Secret `LEAD_ALERT_FROM`, for example `Dose Investment <alerts@yourdomain.com>`.
>
> If the email ever fails, the enquiry is still saved in **Leads**. Alerts never block a lead.

## Step 7c: Password-reset emails for partners ("Forgot your password?")

The sign-in page has a **Forgot your password?** link. Supabase sends the reset email. Two settings make it work.

**1. Tell Supabase the website's address** (needed now, takes one minute):

1. In Supabase, open **Authentication**, then **URL Configuration**.
2. Set **Site URL** to `https://does-website.islam-rashad2799.workers.dev`.
3. Under **Redirect URLs**, click **Add URL** and add both:
   - `https://does-website.islam-rashad2799.workers.dev/auth/confirm`
   - `http://localhost:3000/auth/confirm` (for testing on a computer)
4. Click **Save**.

**2. Send the emails through Resend** (needed before partners use it):

Supabase's own email sender only delivers to the people in your Supabase team, about 2 emails an hour. Partners won't get reset emails until you connect your own sender. This needs a domain (step 8) added in Resend.

1. In Resend, open **Domains**, add your domain, and follow the steps until it shows **Verified**.
2. In Supabase, open **Authentication**, then **Emails**, then **SMTP Settings**, and turn on **Enable custom SMTP**:

   | Field | Value |
   |---|---|
   | Sender email | e.g. `no-reply@yourdomain.com` (must be on the verified domain) |
   | Sender name | `Dose Investment` |
   | Host | `smtp.resend.com` |
   | Port | `465` |
   | Username | `resend` |
   | Password | your Resend API key (from step 7b) |

3. Click **Save**. Then, under **Authentication**, then **Rate Limits**, set **emails per hour** to something like `30`.
4. Test: sign out, click **Forgot your password?**, enter your own email, and follow the link. The link opens a page to choose a new password. It works once, for one hour, and must be opened in the same browser where you asked for it.

> Partners can also change their password while signed in, under **My account** in the partner dashboard. That needs no email.

---

## Step 8 (later): Connect your own domain

When you buy a domain such as `doseinvestment.com`:

1. In Cloudflare, open **Domains**, then **Add a domain**, and follow the steps. You'll change two "nameserver" values at the shop where you bought the domain.
2. Open the Worker, then **Settings**, then **Domains & Routes**, then **+ Add**, then **Custom domain**. Enter `doseinvestment.com`.
3. In Supabase, open **Authentication**, then **URL Configuration**. Set **Site URL** to `https://doseinvestment.com` and add `https://doseinvestment.com/auth/confirm` to **Redirect URLs** (see step 7c).
4. Let Google list the site: in the Worker, open **Settings**, then **Variables and secrets**, then **+ Add**. Name it `SITE_URL`, type **Text**, value `https://doseinvestment.com` (no slash at the end). Until this is set, every page tells search engines not to list it, so the temporary workers.dev address never competes with the real one.
5. Let the enquiry forms' bot check work on the new address: in Cloudflare, open **Turnstile**, then the widget **Dose Investment enquiry forms**, then **Settings**, and add `doseinvestment.com` to its hostnames.
6. Check `https://doseinvestment.com/robots.txt` (it should say `Allow: /` and give the sitemap address), then add the site in **Google Search Console** and submit `https://doseinvestment.com/sitemap.xml`.

---

## How updates work from now on

- **Content:** texts, photos, projects, numbers and accounts are always edited in the **admin portal**. No technical work is needed.
- **New page designs:** a developer (or Claude) turns each approved design into code and uploads the changed files to GitHub. Cloudflare rebuilds the site automatically within a few minutes.

## If something goes wrong

| What you see | What to do |
|---|---|
| Red bar: "The database is not connected yet" | Step 5.5: the three variables are missing or misspelled. |
| Can't create users in the admin portal | `SUPABASE_SERVICE_ROLE_KEY` is missing or wrong (step 5.5). |
| "This account is not active" when signing in | Another admin must tick **Active** for that account under **User accounts**. For the very first admin, run step 3.3 again. |
| No email for new enquiries | Step 7b: check `RESEND_API_KEY` and `LEAD_ALERT_TO` are Secrets, and that `LEAD_ALERT_TO` is the email you signed up to Resend with (until you add a domain). |
| "Forgot your password?" email never arrives | Step 7c: custom SMTP must be on (Supabase's own sender only emails your Supabase team). Check the spam folder, and **Authentication → Logs** in Supabase. |
| The reset link says it has expired | Step 7c.1: the Redirect URLs must include `/auth/confirm` for this exact address. Links work once, for one hour, and only in the browser where the reset was asked for. |
| Cloudflare build failed | Open the failed build and send the last 30 lines of the log to your developer. |
| Pages show **Error 1102** under heavy traffic | The free plan's processing limit was reached. Upgrading the Worker to the *Workers Paid* plan ($5/month) fixes this with no code changes. |
