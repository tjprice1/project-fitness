# Project Fitness v5.0

Personal gym and nutrition tracker, migrated from the v4.9 release. Static, installable PWA. No build tools, API keys, server or paid hosting needed.

## Deploy to GitHub Pages
1. On your iPhone, open the old app, go to More > Export JSON backup, and save the file to Files. Keep the old app until restoration has been verified.
2. On your computer, extract the ZIP. Open the extracted folder; index.html must be at its top level.
3. Sign in to https://github.com/new and create a public repository named project-fitness (GitHub Free Pages). If you already created one, use it.
4. In the repository use Add file > Upload files (or the upload existing files link for an empty repo). Upload all extracted files individually, not the ZIP or an enclosing folder. Include .nojekyll if visible; it is an optional empty marker to bypass Jekyll.
5. Commit to the main branch. In Settings > Pages, set Source to Deploy from a branch, choose main and / (root), then Save.
6. Wait for deployment to finish. Open the Pages URL shown in Settings, normally https://YOUR-USERNAME.github.io/project-fitness/. Use HTTPS. Confirm the header shows Project Fitness v5.0.
7. Open the URL in Safari on the iPhone, tap Share > Add to Home Screen. Launch the installed app.
8. In that installed app, open More > Import JSON backup, select the old backup, and confirm replacement. Verify workouts, foods, diary entries, recipes and measurements before retiring the old app.

Never upload your JSON backup, personal measurements, screenshots, API credentials or other private files into the public repository. The ZIP contains only app source/assets/documentation. The app code and website are public; records are local to the browser. Any later updates can be committed to the same repository.

Official reference: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Features preserved
- Workout routines, sets/reps/weights, automatic rest timer, history, strength charts.
- Date-selectable meal diary, custom foods, recipes, copy meals/day from other dates, edit saved recipes, calorie and macro goals.
- Barcode camera scanner (native detector where available, bundled EAN decoder fallback), manual barcode lookup using Open Food Facts, editable product details.
- HF/Fitdays+ Excel, CSV and JSON imports, date deduplication, monthly average weight and measurement trends. Screenshot import with OCR and review.
- Local storage and JSON backup/restore.

## Compatibility and limitations
- All app links, icons, script paths, manifest start URL and service worker scope are relative to the deployment folder, including /project-fitness/. Versioned assets are precached for offline use.
- The legacy browser storage key and backup data schema version 1 are retained intentionally. Old backups can be restored; new exports use the Project Fitness name. A new website address does NOT automatically share old local storage. Import the backup in the new installed app. Restoring replaces any data already entered there.
- Local data is not synced or encrypted by an account service. Export backups regularly.
- Barcode/PWA camera requires HTTPS and permission. Open Food Facts requires network; missing products or incomplete nutrition remain possible.
- Fitdays+ OCR executes locally after downloading Tesseract.js resources from public CDNs. Recognition can be imperfect or unavailable; review every value or enter values manually. Do not assume direct sync with either scale app.
- XLSX imports use browser-native decompression. Older browsers lacking deflate-raw support may require CSV instead. HF date/weight/BFR columns are supported; other exports may require column changes.
- The rest timer may be suspended by iOS in the background.
- Scanned foods are based on 100g; diary serving 0.32 means 32g. Use actual portions for manually created foods. Editing saved recipes affects future logging only.
- GitHub Pages is static hosting. External food and OCR services and personal iPhone camera behaviour cannot be guaranteed by a local test.

## Local test
From the parent directory of the extracted project-fitness folder, run python3 -m http.server 8000, then visit http://localhost:8000/project-fitness/. Service workers work on localhost or HTTPS.

## v5.0 verification
Validated JavaScript syntax, ZIP and static asset links. Automated JavaScript tests using simulated browser APIs checked real v4.9 export and v5 import with exact data equality, v5 export schema, diary quantities, recipe copy/edit, copy-date, mocked barcode lookup, workout logging, CSV import and deduplication, monthly weight averages, screenshot picker rendering, and scoped service-worker asset installation/offline retrieval. Full browser execution could not be run in the build environment. Real GitHub deployment, physical iPhone camera, live food API, actual Excel decompression and screenshot OCR still require device testing.
