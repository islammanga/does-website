# Project photos and texts

One file per project (`<slug>.json`, the slug is the end of the project's web address).
Each file lists:

- `source_page`: the developer's official page the photos come from. Only use developers' own
  websites and brochures, never listing sites (Nawy, Property Finder, Aqarmap…).
- `cover`, `gallery`, `master_plan`: photo addresses on that site. A gallery entry can be
  `{ "url": "…", "crop": "landscape-top" }` to cut a tall photo to a wide one from the top.
- `description_en/_ar`, `amenities_en/_ar` (one per line): our own words, never copied.
  Keep prices, sizes and payment plans out of the description: the price import updates those.
- `keep_text: true` leaves an existing description alone.

Run:

```
npm run project-media -- --all            # test copy (.env.test.local); copies missing projects from live first
npm run project-media -- --live hyde-park # live site, one project
npm run project-media -- --live --all --dry   # show what would change, save nothing
```

Photos are shrunk to at most 2000 px WebP (about 230 KB each) and stored in the `media`
bucket under `projects/<slug>/`. On live, real photos and filled-in texts are never replaced
unless `--replace` is given. Everything stays editable in Admin → Projects afterwards.
