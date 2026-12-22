# Dose Investment · design handoff for Claude Code

This package is the approved redesign of the Dose Investment website, partner portal and admin (December 2026). **It changes the look and layout only.** The data, Supabase tables, security rules, Excel import, maps and every existing feature stay as they are. Where this file asks for something new (a column, a table, a field), it says so in **§6 Data changes**.

---

## 1. What's in the package

| Path | What it is |
|---|---|
| `design-tokens.css` | Every colour, font, size, radius, shadow and motion value, plus the shared component classes (buttons, chips, tags, fields, switches, selection bar, phone action bar). Replace the `:root` block in `src/app/site.css` with this one. |
| `screens/website/` | Every public page, English, desktop 1440 and phone 390, full-page pictures. |
| `screens/website-arabic/` | The Arabic (RTL) versions of the same pages. |
| `screens/portal/` | Partner portal: desktop and phone, plus the A4 PDF offer. |
| `screens/admin/` | Admin screens, desktop. |
| `assets/dose-logo-gold.svg` | The gold logo used on every screen (the designs reference it as `/_blob/e8166e70…`; use this file). |
| `source/` | The design source of every screen (`*.dc.html`). Open one in a text editor to copy exact markup, spacing, copy and behaviour. Each file has the HTML in `<x-dc>` with `{{holes}}`, and its behaviour in a `class Component` script at the bottom (`renderVals()` = what the screen shows for a given state). |

The live, clickable canvas is the reference if anything here is unclear: https://claude.ai/artifact/WeK8SeJc29imtHjhSxgbEB

### How to work with this in Claude Code

1. Copy this folder into the project as `design/`.
2. Work one page at a time, e.g.:
   > Read `design/HANDOFF.md` and `design/design-tokens.css`. Restyle the Home page in `src/app/(site)/[locale]/page.tsx` to match `design/screens/website/Home-desktop.jpg` and `Home-phone.jpg`, using `design/source/Home.dc.html` for exact markup, copy and behaviour. Keep all data loading and server actions as they are. Then do the Arabic version against `design/screens/website-arabic/HomeAr-*.jpg`.
3. Check each page at 1440 and 390 wide, in English and Arabic, against the pictures.

---

## 2. Ground rules

- **Design only.** Don't change Supabase queries, server actions, row-level security, the Excel import logic or the auth flow, unless §6 asks for a column or table.
- **Who can do what stays exactly as today** (it's enforced in the database, keep it there):
  - **Visitor:** reads published content, creates leads.
  - **Partner** (`profiles.role = 'member'`, active): the whole sales team. Sees **and downloads** everything: all projects, every unit and price, `project_private`, the private `documents` bucket, brochures, floor plans and master plans. **Can't add or change anything** on the website.
  - **Admin** (`role = 'admin'`, active, 4–5 people): everything a partner can do, plus all editing, leads, accounts and settings.
  - In the portal sidebar, the **Admin** section and its links render **only for admins**. Partners never see it. Admin routes stay protected by `requireAdmin` and RLS as today.
- **No sign-up anywhere.** Accounts are created by an admin (Team accounts screen) and get an invite email.
- **Plain CSS**, no Tailwind or UI kit (same as now). Use logical properties (`inline-start/end`) so Arabic mirrors itself.
- **Accessibility:** 4.5:1 text contrast (the tokens already pass), tap targets ≥ 44px, visible focus ring, real `<button>`/`<a>`, a `<label>` on every field, `prefers-reduced-motion` turns animations off.

---

## 3. Visual system (summary of `design-tokens.css`)

- **Fonts:** Cormorant Garamond (300 headlines, 400 names; *italic* for the accent phrase) + Outfit (300–600). Arabic: Amiri for headlines and names, IBM Plex Sans Arabic for text. Load from Google Fonts.
  - Note: the old `site.css` used Manrope and Josefin Sans. The new design uses **Outfit** everywhere instead.
- **Signature:** a large light serif headline ending in an accent phrase. On dark it's champagne `#F2D19A`; on light it's copper text `#8E5328`. In Arabic the accent is coloured but **not** italic.
- **Colours:** mixed dark (`#0E0D0B`) and cream (`#F6F1E8`) sections. Copper `#D28C59` for primary buttons and active marks. Copper **text** on light is always `#8E5328`, never `#D28C59` (contrast).
- **Corners:** 2px tags, 4px buttons/fields/options, 8px cards/tiles/panels/map, 12px pop-ups (20px top corners for the phone bottom sheet), pills for chips, round icon buttons and the header CTA.
- **Labels:** 11px UPPERCASE, `.18em` tracking. **Minimum 12px on phone.**
- **Headings:** `text-wrap: balance` on h1–h3 so a single word never sits alone on the last line.
- **Motion:** reveal on scroll (`rise`, 1.1s ease-out), copper "sweep" fill on website button hover, wipes for panels. Everything off with reduced motion.

---

## 4. Screen map

Routes are from the code version dated 10 Dec 2026 (`dose-investment.zip`). If your current code has moved or added routes (market map, import, master plans), keep its routes and logic and apply the design.

### Website (English + Arabic, every page at 1440 and 390)

| Screen | Pictures | Source | Route |
|---|---|---|---|
| Home | `Home-*`, `HomeAr-*` | `Home.dc.html`, `HomeAr.dc.html` (phone: `Phone`, `PhoneAr`) | `(site)/[locale]/page.tsx` |
| Project page | `Project-*`, `ProjectAr-*` | `Project.dc.html`, `ProjectAr.dc.html` | `(site)/[locale]/projects/[slug]` |
| Projects list (grid + map) | `Projects-*`, `ProjectsAr-*` | `Projects.dc.html`, `ProjectsAr.dc.html` | `(site)/[locale]/projects` |
| Developers list | `Developers-*` | `Developers.dc.html`, `DevelopersAr.dc.html` | `(site)/[locale]/developers` |
| Developer page | `Developer-*` | `Developer.dc.html`, `DeveloperAr.dc.html` | **new:** `(site)/[locale]/developers/[slug]` |
| About | `About-*` | `About.dc.html`, `AboutAr.dc.html` | `(site)/[locale]/about` |
| Contact | `Contact-*` | `Contact.dc.html`, `ContactAr.dc.html` | `(site)/[locale]/contact` |
| 404 | `NotFound-*` | `NotFound.dc.html`, `NotFoundAr.dc.html` | `not-found.tsx` |
| Something went wrong (500) | `ServerError-*` | `ServerError.dc.html` | `error.tsx` / `global-error.tsx` |
| Privacy policy | `Privacy-*` | `Privacy.dc.html` | **new:** `(site)/[locale]/privacy` |
| Thank you | `ThankYou-*` | `ThankYou.dc.html` | after any form (can be the pop-up's last step or a page) |
| Loading | `Loader-*`, `Skeleton-*` | `Loader.dc.html`, `Skeleton.dc.html` | `loading.tsx` + card skeletons |
| Form states | `FormStates-*` | `FormStates.dc.html` | applies to every form (see §5) |
| Phone menu (open) | `Menu-open-phone` | `MenuPhone.dc.html` | shared header component |

### Partner portal (English, desktop + phone)

| Screen | Source | Route |
|---|---|---|
| Sign in · forgot password · choose a new password | `PortalLogin.dc.html` (`screen="newpass"` shows the new-password state) | `(app)/login` (+ reset routes) |
| Find a project (list + map, save ★, tick to send) | `PortalFind.dc.html` | `(app)/dashboard` |
| Saved | same screen, "Saved" tab | `(app)/dashboard?saved` |
| Project, partner view | `PortalProject.dc.html` | `(app)/dashboard/projects/[slug]` |
| Send to client (WhatsApp or PDF) | `PortalSend.dc.html` | **new:** `(app)/dashboard/send` |
| The A4 PDF offer | `PortalOffer.dc.html` (794 × 1123 px = A4) | print route / PDF render |
| Offers sent | `PortalOffers.dc.html` | **new:** `(app)/dashboard/offers` |
| Compare | `PortalCompare.dc.html` | `(app)/dashboard/compare` |
| My account | `PortalAccount.dc.html` | `(app)/dashboard/account` |

Portal layout: dark sidebar 248px (partner links, then the **Admin** links for admins only), cream content. On phone the sidebar becomes a dark top bar and a bottom tab bar (Find · Saved · Offers · Account).

### Admin (desktop)

| Screen | Source | Route |
|---|---|---|
| Overview | `AdminOverview.dc.html` | `(app)/admin` |
| Projects list | `AdminProjects.dc.html` | `(app)/admin/projects` |
| Edit project (tabs) | `AdminProjectEdit.dc.html` | `(app)/admin/projects/[id]` (replaces the generic form for projects; units, plans and partner-only details move into tabs) |
| Price import | `AdminImport.dc.html` | your existing market-data import |
| Developers (list + editor) | `AdminDevelopers.dc.html` | `(app)/admin/developers` |
| Master plan editor | `AdminPlans.dc.html` | your existing master-plan alignment tool |
| Leads inbox | `AdminLeads.dc.html` | `(app)/admin/leads` |
| Team accounts | `AdminTeam.dc.html` | `(app)/admin/users` |
| Site settings | `AdminSettings.dc.html` | `(app)/admin/settings` |

Areas, News ticker and Activity log keep the generic list/edit screens, restyled with the same table, switch and button styles as `AdminProjects`.

---

## 5. Behaviour to keep exactly

**Booking pop-up** (opens from every "Book a call" button on every page; source: the `bookVals()` method in any website page):
1. *How would you like to talk?* Phone call · Meeting at our office · Video call · Site visit · Just send me the price list (on WhatsApp, today).
2. *So your advisor comes prepared:* budget chips (EGP) **3M–5M · 5M–10M · 10M–25M · 25M–50M · 50M–124M+**, timing (Ready now · Within 3 months · Later this year), paying by (Instalments · Cash).
3. *Pick a time:* the next 6 days **excluding Fridays**, times 11:00 · 13:00 · 15:00 · 17:00 · 19:00 · 21:00, note "Cairo time (GMT+2). Abroad? We call you at your local time." **Skipped when "Just send me the price list" is chosen.**
4. *Where should we reach you?* Summary with CHANGE, full name, mobile with country code (+20, +966, +971, +965, +974, +44, +1). "We never share your number."
5. Confirmation ("You're booked" / "On its way").
- Closing and reopening **always starts again at step 1** with nothing selected.
- Desktop: centred dialog. Phone: bottom sheet.

**Form states** (every form: pop-up, project enquiry, price list, contact). See `FormStates`:
1. *Details missing:* red border, message under the field ("Please write your name." / "Please enter a mobile number we can WhatsApp."). No alert pop-ups.
2. *Security check:* Cloudflare Turnstile under the fields; the button waits ("Waiting for the security check").
3. *Sending:* spinner, button disabled, can't be pressed twice.
4. *Couldn't send:* banner, details stay filled in, **Try again** + WhatsApp + Call buttons.

**Contact buttons**
- Desktop: floating round WhatsApp + Call (bottom corner). Hide them while the footer is in view so they don't cover the copyright line.
- Phone (≤ 760px): the bottom bar **WhatsApp · Call · Book a call · free** on every page. The header shows only the logo and ☰ (the header "Book a call" is hidden on phone). Footers get extra bottom padding (~104px) so the bar never covers them.
- Both can be switched off in Site settings.

**Phone menu:** ☰ on every page opens a full-screen dark menu: Home · Projects · Developers · About · Contact (current page in champagne), language switch, currencies, "Talk to an advisor" (closes the menu and opens the booking pop-up).

**Home:** destination panels (New Cairo, New Capital, North Coast, Ain Sokhna, **West Cairo** = Sheikh Zayed + 6th of October) expand on hover/tap; "Answer three questions" assistant (goal → area → budget → contact). The area list everywhere is these five.

**Project page:** shows 1–2 real units, then blurred rows and "Get the full price list" (lead gate). Prices with no value show **"Price on request"** (card label "PRICE · On request"), never "EGP [price]".

**Partner portal:**
- Find: filters apply instantly. ★ saves (per user). Ticking projects shows the dark selection bar with **Send to client**.
- Project: ticking units shows the same bar. Quick calculator = down payment and quarterly instalment for the first ticked unit (before maintenance and club fees). Every document has its own download plus **Download all · ZIP**. Master plan section with **Open on the map** and **Download plan**.
- Send to client: three steps. The WhatsApp message is written live from the units, client name, plan, language (English or Egyptian Arabic) and personal line. Sending saves the offer to **Offers sent**.
- Compare: highlights the lowest price, lowest down payment, longest plan, lightest quarterly payment and ready-now delivery. **Commission is never shown on anything the client receives** (WhatsApp text, PDF, compare sent to client).

**Admin:**
- Edit screens show a dark "You have unsaved changes · Discard · Save" bar when anything changes.
- Price import is three steps (upload, check what changes, apply), with nothing applied before **Apply**. Units missing from a new sheet are marked **sold**, not deleted.
- Switching a team account off signs that person out at once (keep the current ban-in-Auth behaviour).

**Arabic:** full mirror. Arabic-Indic digits in content (٦٬٦٧٢٬٨٠٠ ج.م), no letter-spacing, no italics, Amiri headlines with line-height ~1.3, body ~1.85. The Arabic Home destination panels hide the info line when collapsed so the vertical names show cleanly.

---

## 6. Data changes needed

Add these in a new `supabase/03-redesign.sql` (and the matching fields in `lib/admin/resources.ts` where they're edited). Check your current schema first. Skip anything your newer code already has.

**`leads`**: add `method` (call / meeting / video / site / pricelist / form), `budget`, `timeline`, `pay_by`, `slot_at timestamptz`, `assigned_to uuid → profiles`, `notes text`. Widen `status` to `new · booked · contacted · sale · not_now`.

**`offers`** (new): `id`, `created_by → profiles`, `client_name`, `client_phone`, `language` (en/ar), `channel` (whatsapp/pdf), `project_id`, `units jsonb`, `plan`, `note`, `status` (follow_up / waiting / visit / sold), `created_at`. RLS: a partner reads and writes **their own** offers, admins read all.

**`saved_projects`** (new, if not already there): `user_id`, `project_id` (the ★ on Find).

**`profiles`**: add `phone` (shown on offers and the PDF) and `display_name`.

**`developers`**: add `logo_on_dark boolean` (dark tile for white logos), `founded_year`, `chairman`, `is_reviewed boolean` ("Dose reviewed").

**`projects`**: add `cash_discount_pct`, `delivery_text` (e.g. "Ready now", "2030").

**`site_settings`**: add `tiktok_url`, `opening_hours_en/ar`, `commercial_reg_no`, `brokerage_licence_no`, a 4th stat, and `privacy_en/ar` (or a separate page record).

**`areas`**: one area **West Cairo** covering Sheikh Zayed and 6th of October.

---

## 7. Content still to fill (placeholders in [brackets])

Phone and WhatsApp numbers, email, office address, opening hours, the [00] stats, developer descriptions, founded years and chairmen, nearby landmarks and minutes, the FAQ fee answer, About intro paragraph, privacy policy blanks, registration and licence numbers, real photos and renders, the hero video, developer logos. Most of these are entered in **Admin → Site settings** and the edit screens once built.

**Sample data in the design:** unit rows (except Oro's first unit at EGP 6,672,800), commission %, units-left counts, the price-import changes, leads, offers and team members are **samples for the design**. Always use real data from the database.

---

## 8. Not designed: build from the existing styles

- Arabic versions of Thank you, Loader and Skeleton: mirror the English ones with the Arabic rules in §5.
- Full-screen photo gallery on the project page: dark overlay, next/previous, arrow keys mirrored in Arabic, close button.
- Admin preview bar on unpublished projects ("Preview: this project is not published"): dark bar at the top using `--ink` and `.btn--primary`.
- Admin editors for Areas, News ticker and Activity log: same table, switches and buttons as the Projects list.
