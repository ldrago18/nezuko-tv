# चिमणी · नेझुको TELEVISION — v24 audit

## Change made

- Fixed an offline-shell omission in `sw.js`: all four Radio wallpaper assets are now precached (`phone-scene.webp`, `phone-veranda.webp`, `wide-scene.webp`, `wide-veranda.webp`). The previous service-worker shell did not include them, even though the CSS uses them as the primary Radio backgrounds.
- Changed shell installation from one all-or-nothing `cache.addAll()` operation to independent `cache.add()` attempts via `Promise.allSettled()`. A single unavailable asset will no longer prevent every other shell asset from being cached.
- Bumped the service-worker cache name to `chimani-tv-v24`, so an updated deployment activates a fresh cache and removes the previous version on activation.
- Updated the app source version labels and project README. Existing localStorage keys and user data formats were deliberately left unchanged.

## Checks performed

- `node --check` passed for every JavaScript file in `js/`, `config/`, and `sw.js`.
- Parsed `index.html`: 241 IDs, no duplicate IDs.
- Checked `for`, `aria-controls`, `aria-labelledby`, and `aria-describedby` references: no unresolved references.
- Checked all service-worker shell paths against the extracted project: 24 entries, none missing.
- Checked local HTML/CSS/JS asset references. The only apparent CSS hit was `%23n` inside an embedded SVG data URI (not a missing file).

## Not certified in this audit

- A full interactive browser run could not be completed in this environment: headless Chromium stalled before returning a DOM snapshot.
- YouTube playback, regional availability in India, embedding permissions, playlist auto-advance, sound output, install prompts, and real-device responsive behavior still need testing in Chrome/Brave on the target devices.
- No channel is described as newly playback-verified by this v24 pass.

## Deployment

Deploy the contents of this folder at the site root. After deployment, open the site online once and reload it so the `chimani-tv-v24` service worker can install. The offline shell cannot cache third-party YouTube streams or remote Google Fonts for guaranteed offline playback.
