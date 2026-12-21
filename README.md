# VuokraPaska

A map of rental housing complaints in Helsinki. Tenants put a pin on the building, tell what went wrong (mould, pests, cold flats, leaks, noise, lost deposits) and add photos, video or sound bites. Future renters can check the map before they sign a lease.

Live: https://robbertgroenendijk.github.io/VuokraPaska/

## Features

- **Map of Helsinki**: a minimal vector map (MapLibre GL + OpenFreeMap Positron, recoloured in `src/lib/mapStyle.js`) that follows light/dark mode, limited to the city area.
- **Address search** inside Helsinki (OpenStreetMap Nominatim).
- **Report a problem**: tap the building or search its address, drag the pin to adjust, and the street address fills in by itself.
- **Report form**: one or more problem types, title, one month or a period (or still ongoing), story, staircase/apartment, optional agency, and up to 3 files: photos, 1 video (max 30 s, 15 MB) or sound clips (recorded at speech quality, max 2 min). Photos are re-saved as WebP at max 1600 px (~150–250 KB), which also strips hidden GPS data.
- **Report view** with photo lightbox, video and audio players, and a list of other reports at the same address (within 40 m).
- **Filter** the map by problem type.
- Works on phones (bottom sheet) and desktops (side panel), light and dark mode.

## Demo mode

The app is currently front-end only. Reports and their media are saved in the visitor's browser (IndexedDB), so other people can't see them yet. To share reports between users, connect a backend such as Supabase (database + file storage). Only `src/lib/db.js` needs to change.

## Development

```bash
npm install
npm run dev     # dev server with live rebuild at http://localhost:5173
npm run build   # production build into docs/
```

Built with React 19 and esbuild. MapLibre GL 5.24.2 is loaded from cdnjs in `index.html`. Map tiles come from OpenFreeMap (free, no API key). Source code is in `src/`.

## Hosting on GitHub Pages

The built app is committed in `docs/`. In the repo, go to **Settings → Pages**, choose **Deploy from a branch**, then pick `main` and the `/docs` folder.

After making changes, run `npm run build` and commit the updated `docs/` folder.

## Posting and anti-spam

- Nobody needs an account: the site signs people in with an invisible **Supabase anonymous account** the first time they post or report a post. Their posts are tied to that browser, so they can delete them there.
- Everyone can post at most **3 reports per 12 months**, checked by the database (trigger `reports_yearly_limit`) both per anonymous account and per IP address. Clearing browser data or using a private window doesn't reset it.
- IP addresses are only stored as salted SHA-256 hashes in `private.post_log`, which the website can't read. Deleted posts still count towards the limit.
- Recommended before launch: turn on CAPTCHA (Cloudflare Turnstile) under Authentication → Attack Protection, so bots can't mass-create anonymous accounts.
