# Dose Investment: design brief for a full redesign

This brief is for designing every screen of the Dose Investment website and portal from scratch. The data, features and behaviour stay exactly as they are; only the look and layout change. A developer will convert each approved screen into the live Next.js site, so design real, buildable screens rather than concept art.

---

## 1. The business

**Dose Investment** is a real estate investment advisory in Egypt. It helps buyers and investors choose new-launch and under-construction projects in New Capital (R7, R8…), New Cairo, Mostakbal City, Sheikh Zayed, 6th of October, the North Coast and Ain Sokhna. It earns by connecting serious buyers with developers, so **every public screen exists to turn a visitor into an enquiry (a lead)**.

There are three kinds of users:

| User | What they do | Where |
|---|---|---|
| **Visitors** (buyers, investors, Egyptians at home and in the Gulf) | Browse projects, compare prices and payment plans, ask for the full price list | Public website, English and Arabic |
| **Partners** (brokers and sales agents with an account) | Search the full market database, see every unit and price, shortlist, compare, make a PDF proposal for a client | Partner dashboard (English) |
| **Admins** (the Dose team) | Edit all website content, read leads, upload market Excel files, place master plans on the map, manage accounts | Admin panel (English) |

## 2. Brand and feel

- **Feeling:** rich, calm, trustworthy, old-money luxury. A private bank or a five-star hotel, not a property portal full of banners. Generous space, few colours, large confident type, real photography.
- **Avoid:** busy listing-portal layouts, bright colours, gradients, emoji, stock "3D house" icons, rounded bubbly UI, and anything copied from another company (especially Nawy, Property Finder or Aqarmap: no copying their layout, branding, images or wording).
- **Logo:** there is no logo file yet. Set "DOSE INVESTMENT" as a wordmark in the heading font, capitals with wide letter-spacing.

### Fonts (chosen by the owner, all free Google Fonts)

| Use | English | Arabic |
|---|---|---|
| Headings, wordmark, project names | **Noto Serif Display** (Light 300 for large headlines, 400 for names; *italic* for an accent phrase) | **Amiri** (Bold 700) |
| Text, labels, buttons, numbers | **Manrope** (400 / 500 / 600) | **IBM Plex Sans Arabic** (400 / 500 / 600) |

A signature detail the owner liked: a large light serif headline that ends in a **gold italic phrase**, e.g. "Real estate investment in Egypt, *advised properly.*" In Arabic the same phrase is gold (no italic).

### Colours (current palette, keep the spirit; refine if needed)

| Token | Hex | Use |
|---|---|---|
| Black | `#0b0b0a` | Page background (public site is dark) |
| Panel | `#121110` | Alternate sections, cards |
| Photo | `#1a1813` | Image placeholders |
| Line | `#2a2720` | Hairline borders |
| Gold | `#d4af5f` | Primary accent, primary buttons, small caps labels |
| Gold light | `#f0d79a` | Prices, italic accents, hover |
| Gold dark | `#8a6a1f` | Outline-button borders |
| Text strong | `#f5f0e6` | Headings |
| Text | `#e9e3d6` / `#d6cfc0` | Body |
| Text muted | `#bdb5a5` | Secondary |
| Text faint | `#8c8473` | Captions (only at 4.5:1 or better) |

The partner dashboard and admin panel currently use a **light** theme (`#faf8f3` background, ink `#141412`, darker gold `#b8913a`) with a dark sidebar, because people work in them for hours. Keep them light and calm but in the same brand family.

## 3. Rules every screen must follow

1. **Two languages, fully mirrored.** Every public screen exists in English (left-to-right) and Arabic (right-to-left). Arabic is a mirror, not a translation pasted into the English layout: navigation, arrows, alignment, number placement and the progress bar all flip. Arabic pages show Arabic numerals (٢٬٧٩٥٬٠٠٠ ج.م). Arabic text needs more line height (about 1.8 for body).
2. **Phones first.** Most visitors arrive on a phone from WhatsApp or ads. Design each screen at **390 px** wide and at **1440 px**. Nothing may scroll sideways on a phone; tables become cards or scroll inside their own box.
3. **Accessible.** Text contrast at least 4.5:1 (3:1 for 24 px and larger), tap targets at least 44 px, visible keyboard focus, real buttons and links, labels on every form field.
4. **Real content, often missing.** Many projects come from Excel files and have **no photo and no description yet**. Every image needs a good-looking empty state (no broken boxes), and pages must still look complete with only a name, location, price and payment plan. Some developer logos are white and need a dark tile.
5. **Prices:** "EGP 6,672,800" in English, "٦٬٦٧٢٬٨٠٠ ج.م" in Arabic. Large numbers must not wrap awkwardly.
6. **Buildable:** plain CSS (no Tailwind, no UI kit), standard web fonts, no effects that need heavy JavaScript. Maps are MapLibre satellite maps.

## 4. Shared parts (every public page)

- **News ticker** (thin strip at the very top, scrolling short news lines, editable by admin; must stop for people who turn off motion).
- **Header:** wordmark, menu (Home, Projects, Developers, About, Contact), language switch (English ↔ العربية). Mobile menu.
- **Footer:** contact details (phone, email, address), social links (Facebook, Instagram, LinkedIn, YouTube), menu, copyright.
- **Floating contact buttons:** WhatsApp and Call, bottom corner (each can be switched off by admin).
- **Loading:** a thin gold bar across the top while a page loads (already built: design how it looks); **placeholder cards/text** while content loads (design these for the projects grid, a project page and the developers grid).
- **Form states:** sending (button with spinner, can't be pressed twice), thank you, "please enter your name and phone", "please wait for the security check under the form" (a Cloudflare Turnstile box sits under every public form), and "couldn't send, try again or call/WhatsApp us".
- **404 page** and **"something went wrong"** page, both in the site style with a way back.

## 5. Public website screens

### 5.1 Home
- **Hero:** kicker line (e.g. areas), big headline, subtitle (all editable by admin), background photo (may be missing), and a **search bar**: Area, Developer, Budget (Any / up to EGP 5M / 5–10M / above 10M) → Search.
- **Stats strip:** up to 3 editable numbers with labels (e.g. "12 years", "40+ developers").
- **"Selected this season":** featured project cards (up to 4).
- **Areas:** featured areas, each linking to the projects list filtered by area.
- **Developers:** featured developer logos with project counts.
- **About band:** title, short text, photo, link to About.
- **Call to action band:** big line + WhatsApp / Call / Contact.

### 5.2 Projects list (174 projects today)
- Title and intro line.
- **Filters:** search box (name, district), Area, Developer, Status (All / New launch / Under construction / Ready to move), Budget, Sort (recommended, price low→high, high→low), Clear. Filters apply as soon as a dropdown changes.
- **Grid view:** project cards, 9 per page, pagination.
- **Map view** (toggle Grid / Map): full-width satellite map with a pin per project, a side list of "Projects on the map", pin popup card (photo, status, name, area, price, "View project"), Street/Satellite switch, **Draw an area** tool to show only projects inside a drawn shape, and **master plans** (the project's plan image laid over the satellite photo).
- **Project card:** photo (or empty state), status label, optional "Cash discount up to X%" badge, name, developer · district · area, "Starting from" price, down payment / years.

### 5.3 Project page (the most important page: it must make people ask for the price list)
- **Gallery:** cover plus photos, opens full-screen with next/previous (arrow keys mirrored in Arabic); empty state when there are no photos.
- **Header facts:** status, name, developer (logo, link), district and area, starting price, sizes from, unit types, down payment from, installments up to N years, delivery year, cash discount up to X%. Share buttons.
- **Section nav** (sticky on desktop): Overview, Units & prices, Payment plans, Amenities, Location, Partner details.
- **Overview:** description, or an automatic summary when none is written ("Oro is a ready-to-move project by Ava Mina Group in R7, New Capital. Units start from…").
- **Units & prices (teaser):** 1–2 real sample units (type, size, price) shown, then **3 blurred/locked rows** and a box "+6 more units: get the full price list" that jumps to the enquiry form. This is the lead generator: make it tempting.
- **Payment plans:** cards (down payment %, years, notes).
- **Amenities:** list with simple line icons.
- **Location:** small map plus "nearby" list (place, minutes).
- **Partner details:** a locked "Partners only" teaser for brokers: title "Full pricing, availability and documents", short text, four blurred items (units available, price per m², commission, documents) and a "Partner sign-in" button.
- **Enquiry box** (sidebar on desktop, after the content on phones): title "Get the full price list", a short reason and a 5-item tick list (available units and prices, all payment plans and offers, exact cash discount, maintenance/club/garage fees, floor plans and brochure), form: full name, phone, unit type, best time to call, security check, button "Send me the full price list"; plus WhatsApp and Call buttons.
- **Similar projects:** 3 cards from the same area.
- **Admin preview bar** (only admins see it on unpublished projects): "Preview: this project is not published".

### 5.4 Developers list (133 developers)
- Search by name, grid of developer tiles (logo or name, number of projects), pagination (12 per page). Some logos are white and need a dark tile; many have no logo yet (name only).

### 5.5 Developer page
- Breadcrumb, logo, name, description, quick facts (projects, areas, ready projects), all their projects as cards.

### 5.6 About
- Intro, main text and photo, three values (title + text each), team (photo, name, role), stats. All editable.

### 5.7 Contact
- Intro, contact form (name, phone, email, message, security check), contact details (phone, WhatsApp, email, address, opening hours), office location map with "Get directions".

## 6. Portal (English only, light theme)

### 6.1 Sign-in screens
Login (email, password, error states, "Forgot password?"), Forgot password, Choose a new password.

### 6.2 Partner dashboard
- **Layout:** dark sidebar (wordmark "DOSE · Partner portal", menu: Market map, My shortlist, Compare, My account; admins also see Admin), light content area.
- **Market map:** search (project, developer or district) and filters (region, area, unit category, bedrooms, min and max price, finishing, status), result count, **list + satellite map side by side**, Satellite/Street switch, Draw an area, master plans on the map, star to shortlist, Export to Excel, "Compare" selection.
- **My shortlist:** the same view limited to starred projects.
- **Market project page:** name, developer, area/district, delivery, status, key numbers, master plan / map, **payment plans**, **full units table** (type, size, price, floor, etc.; long, sortable, must work on a phone), about the developer, facilities, licences, map links, star, add to compare.
- **Compare:** 2 to 4 projects side by side (lowest price and best plan highlighted), then **Client proposal**: a printable A4 PDF with the client's name, the chosen projects and the advisor's contact details. Design the proposal page too (print layout).
- **My account:** name and phone, change password.

### 6.3 Admin panel
- **Overview:** counts and quick links.
- **List screens** (projects, developers, areas, news lines, leads, team): searchable, sortable tables, drag to reorder, "Add new", publish toggle, featured toggle.
- **Edit screens:** long forms with English/Arabic field pairs side by side, photo upload with preview and drag-to-reorder gallery, nested rows (unit types & prices, payment plans), "unsaved changes" warning, Save with spinner, success and error messages.
- **Leads:** table (name, phone, project, source page, status New/Contacted/Closed, date), export to Excel.
- **Site settings:** contact details, WhatsApp, social links, home hero, about texts, values, stats, office location.
- **Media library**, **Users** (add partner/admin, deactivate), **Activity log**.
- **Market data import:** upload Excel files per area, preview of what will change, choose which areas to replace, progress, result summary, table "On the site now, by area" with last-updated time, "Find map locations" tool with progress.
- **Map master plans:** list, upload a plan image, then a **full-screen alignment editor**: the plan over the satellite map with move, rotate and resize handles on four corners, opacity slider, name, publish toggle, Save.

## 7. What to deliver

1. **Start with the public Home page**, English and Arabic, desktop (1440) and phone (390). Get the look approved before the rest.
2. Then: Project page, Projects list (grid and map), Developers list, Developer page, About, Contact, 404, plus the shared parts and states in section 4.
3. Then the portal: sign-in, partner dashboard screens, compare and proposal (print), then admin screens.
4. For each screen: one artboard per size and language, real content from this brief (projects such as Ravie, Bloomfields and Oro), and the empty/loading/error states where they apply.
5. Hand-off: each approved screen is exported (Share → Export → HTML or PNG) into `design/<page-name>/` in the project, where the developer converts it.

## 8. Sample content for mock-ups (real data)

| Project | Developer | Place | From | Plan | Status |
|---|---|---|---|---|---|
| Ravie (رافي) | Captain (كابتن) | R8, New Capital | EGP 2,795,000 | 5% down, 12 years, delivery 2030 | Under construction |
| Bloomfields (بلوم فيلدز) | Tatweer Misr (تطوير مصر) | Mostakbal City | EGP 6,598,000 | 5% down, 9 years, from 76 m² | Ready to move |
| Oro | Ava Mina Group | R7, New Capital | EGP 6,672,800 | 10% down, 8 years, from 138 m² | Ready to move |
| Sueno | SAK | R7, New Capital | EGP 3,120,000 | 15% down, 7 years, from 60 m² | Under construction |

Home description (EN): "Compare new projects in New Capital, New Cairo, Sheikh Zayed, 6th of October and the coast: prices, payment plans and delivery dates, with advice from our team."
(AR): "قارن المشروعات الجديدة في العاصمة الإدارية والقاهرة الجديدة والشيخ زايد وأكتوبر والساحل: الأسعار وخطط السداد ومواعيد الاستلام، مع نصيحة فريقنا."
