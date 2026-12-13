# Macro Desk | The Kahn Museum

A desktop WebGL 2 museum. GDP has 11 published Working Questions charts, an accounting tablet and a permanent real GDP installation. Employment has a walkable architectural proof with 20 Working Questions exhibits, a labor-flow relief table and an unemployment history. The other rooms and map update markers are illustrative. The visitor loads static assets only.

## Visit locally

Use Node 22.12+ or a compatible newer version. From this folder run

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Use #jobs, #gdp, #cpi, #study, #entry, #pce, #eci or #jolts to start in a particular gallery.

- Turn with Q/E or look around with arrow keys. L toggles pointer lock in supported browsers. Drag to look, click a floor surface to glide, or walk with WASD. Hold Shift for speed. Controls includes both inversion switches.
- M opens the plan. Select a room to follow a fast route through the doors. Walk or drag to interrupt.
- V frames a nearby exhibit. Left and right step through that room. Enter or a click opens the Reader. Escape returns one level.
- Copy places the chart image on the clipboard in a secure browser context (HTTPS or localhost). The other buttons save a PNG or CSV.

## Publish under /museum/

Run `npm run build`. Copy the **contents** of dist/ to the museum/ directory of the static site output. Preserve assets/ and all the adjacent models, lightmaps, material images and manifest.json. Vite uses relative URLs. The root project, references, Blender, npm and QA files stay out of the published directory.

## Employment hall proof

Visit `#jobs` at the top of the descent. Walk down toward the miniature districts. The left staircase leads to household data and the right to payroll data. Click the model or press T to inspect it. Drag to orbit, scroll toward a district to zoom, press F for the three stocks and six monthly flows, and use Escape to return. Press V at arrival to start with payroll revisions. Four headline exhibits line the entry passage and eight charts hang on each balcony.

The proof uses Three.js geometry in `architecture/employment.js` and dimensions in `architecture/employment-layout.js`. It retains the original court frontage. Beyond 18 metres the hall widens to 32 metres, with 21.1 metres from the sunken floor to the crown. The floor plan, collision tests and camera use the extended footprint. The old Employment shell and lightmap remain intact. Blender still describes the previous Employment shell. Do not use its jobs bake for this proof. Transfer the approved geometry to the bake pipeline before rendering final lightmaps.

The provisional hang is in [curation/jobs.json](curation/jobs.json). The importer matches the dated story’s explicit windows and otherwise uses each frozen chart’s default. PNG and CSV come from the same renderer instance. The relief uses the corresponding reference month of the Working Questions labor-market lab, whose saved run can differ from the briefing run. Its stocks and gross transitions are seasonally adjusted CPS counts in thousands. The same outline is scaled in both axes by the square root of relative population so district areas are proportional to stocks. Buildings are decorative. Colored lane widths and light frequencies are proportional to gross monthly flows. One light per second corresponds to 500,000 transitions that month. The bronze wall independently uses monthly BLS UNRATE via FRED from January 1948. A missing observation breaks the line.

To refresh, review the published jobs build, lab month and renderer hashes. Change the edition and build pins in the selection as needed. From the museum directory with local Chrome, Python Playwright and Pillow installed, run

```sh
python3 scripts/import_jobs.py
npm run build
```

With Vite running on port 5173, run `python3 scripts/employment_qa.py` to check both stairs, the table, map travel, View and downloads. This replaces the `qa/relief-*` proof shots only.

## Curate GDP

Visit `#gdp` to approach the tablet with the bronze wall behind it. Both overlooks also frame the installation through the round opening. In the Reader, click the artwork to toggle native resolution and scroll to inspect the details.

Edit [curation/gdp.json](curation/gdp.json). Keys in `mounts` are physical positions. Their order in the file controls View cycling. Keep every key once. Set a value to `null` for an empty backing, which View skips. A chart may appear only once.

| Mounts | Position | Opening selection |
| --- | --- | --- |
| gdp-3, gdp-2, gdp-1 | Ground floor from the door | Quarterly growth, contributions, four-quarter growth |
| gdp-4 | Slanted tablet | `identity` shows the expenditure identity and a worked example in the Reader |
| gdp-5 to gdp-8 | Level 2 | GDP and GDI, revisions by component, estimates, prices and spending |
| gdp-9 to gdp-12 | Level 3 | AI proxy, import adjustment, net contributions, private investment |

### Reorder installed exhibits

For each gallery, walk in from the court to verify the leading graphic comes first, followed by the decomposition and then longer-run context. Align the shortcut and map arrival with that approach. View should open on the lead graphic from the curated arrival. Walking away restores proximity selection.

To move the same charts without a new export, edit the mount assignments and key order, then run `python3 scripts/import_gdp.py --rehang` followed by `npm run build`. This checks all installed asset hashes and keeps their renderer pin. The installed November edition predates changes to Working Questions’ theme.css and style.css. Review those before accepting the next full import.

### Refresh the framed exhibits

Use the sibling `../working_questions` checkout read-only. Choose a published `content/releases/gdp/YYYY-MM/edition.json`. Copy its reference month and build ID into `edition` and `build`. Select IDs from that edition’s `build/manifest.json` results. Revisit revision charts when switching to an advance estimate. A new estimate can replace a previous build within the same quarter.

From this repository, with Python 3, Playwright, Pillow and local Chrome installed, run

```sh
python3 scripts/import_gdp.py
npm run build
```

The importer checks SHA256SUMS, release and run metadata, IDs, chart types and full data windows. It runs Working Questions’ JobsChart and MacroDeskPng in an isolated Chrome page with requests fulfilled from local files. It uses the pinned current renderer, since the original November bundle is absent. After reviewing a changed renderer, explicitly update the pin with `python3 scripts/import_gdp.py --accept-renderer`. A pin detects changes. Recreating a past export requires a checkout with those same renderer files. The importer adjusts category margins to fit full labels. The package CSV is copied unchanged.

Review the Reader’s commentary before release. It uses the paragraph immediately preceding a chart in the frozen story when available. Check the briefing link, especially if the publication host changes. Assets live in content-addressed directories under `public/exhibits/`. The last step atomically replaces `public/exhibits/gdp.json`, independently of `scripts/catalog.py`. Preserve old directories while older catalogs are in use. No Working Questions publish or Blender job is involved.

### Refresh the permanent installation

The November 25, 2026 second-estimate briefing and December 12 FRED extract are independent. The briefing packages lack the 1947 onward level history. Rebuild from the saved vintage offline with

```sh
python3 scripts/history.py --vintage 2026-12-12
npm run build
```

To archive a fresh FRED extract on its actual retrieval day, use `python3 scripts/history.py --download` and inspect the archived dates and the printed ranges and latest values before building. The script writes all three series. GDP and Employment are mounted. GDPC1 is quarterly SAAR in billions of chained 2017 dollars, divided by 1,000 once. The archive starts in 1947 Q1. The wall begins in 1980 Q1 and maps levels to logarithmic heights with no smoothing.

The brass dots show equal six-year log-linear trends from 2002 Q1 through 2007 Q4 and 2014 Q1 through 2019 Q4. Each is a separate OLS regression of log real GDP on an intercept and quarterly time, with 24 equally weighted observations. Each dotted line begins at the first fitted quarter and extends the fitted path through the latest observation without rebasing. The implied annual growth rate is 100 × (exp(4 × quarterly slope) − 1). These paths depend on the estimation windows and describe departures from past trends. They do not estimate potential GDP or identify causal losses. Missing quarters break the line. The date range, ticks and bronze geometry come from the data at load time.

### Verify the pilot

With Vite on localhost port 5173, run

```sh
python3 scripts/test_gdp_import.py
python3 scripts/gdp_qa.py
python3 scripts/compare_gdp.py pilot-performance --walk
python3 scripts/static.py
```

The import test changes selections in a temporary folder and simulates failure. The GDP walkthrough tests the opening selection, the three sightlines, View, native zoom, intercepted clipboard writes and exact downloads. It writes `qa/gdp-trends-*`. Use a new comparison name to preserve earlier shots.

## Architecture

The distributed GLBs and lightmaps are ready for use. scripts/catalog.py regenerates the **demo** public/manifest.json and overwrites any custom catalog. Back up edits before using it. The browser and Blender consume the same JSON. Room dimensions are metres, local z runs inward from the court frontage, turn is in quarter turns, and view contains local camera and target x/z. Keep portal positions aligned with the bay openings. Changes to the number of exhibit slots require updating the mounting logic in architecture/rooms.js or architecture/halls.js or architecture/special.js.

The three flagship sections are in scripts/halls.py. Employment has a 2.1 m sunken concourse with two stairs. CPI has a 4.4 m overlook. GDP has galleries 4.2 and 8.4 m above the atrium floor. To reach level three take the main stair, turn left at the landing and follow the oak gallery past the second flight, then turn back to climb it. JOLTS inherits the previous Employment vault. The concepts/ images are design references only.

Each flight in the manifest stores centre x, top z, width, signed run, top elevation, bottom elevation and tread count. Deck rectangles store elevation, minimum/maximum x and minimum/maximum z. The fifth value of view optionally sets target height. Changes to the structural layout require rebaking the affected room and running the route tests.

Blender 5.3 Cycles produces the building shells, floors, stairs and diffuse lighting. Three.js adds the frames, furniture, courtyard, glazing, trusses, skylights, GPU water reflections and dynamic illumination. To rebuild the geometry and lighting with Blender, Node, Python Pillow, NumPy and Open Image Denoise installed

```sh
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/bake.py
python3 scripts/lights.py
npm run build
```

Append `-- cpi` to rebuild one legacy gallery. The legacy jobs shell is obsolete. Raw intermediate maps go to .bakes/. The production maps use JPEG. The small GLB shells are uncompressed.

Surface photographs are from [Poly Haven](https://polyhaven.com/license) under CC0. The five included diffuse sources are [Wood Textured Concrete](https://polyhaven.com/a/wood_textured_concrete), [Marble 01](https://polyhaven.com/a/marble_01), [Natural Walnut Veneer](https://polyhaven.com/a/natural_walnut_veneer), [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet) and [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01). Run `python3 scripts/assets.py` only to refresh them. materials.js synthesizes additional grain, seams, pores, tie holes, bump and roughness in the browser.

## GDP atrium

The GDP shell uses a 3072² Cycles lightmap at 128 samples with seed 42. The bake runs Node to collect shadow casters from the gallery layout. Keep the walls, fixtures, frame sizes and positions fixed when updating chart images. New observations and chart artwork do not require a new bake.

To rebuild GDP lighting after an architectural change, run these commands from the project root after installing npm dependencies. The second step uses [Open Image Denoise](https://www.openimagedenoise.org/documentation.html) in linear color space. It defaults to Blender's bundled macOS library. On other installations set OIDN_LIBRARY to the absolute path of the OIDN 2 shared library. Publish the GLB and JPEG together since their UV coordinates must match.

```sh
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/bake.py -- gdp
python3 scripts/lights.py gdp
npm run build
```

The GDP surface maps are already in public/atrium. To refresh them, run `python3 scripts/atrium_assets.py` and then `python3 scripts/finish_materials.py`. Sources are the CC0 Poly Haven concrete and oak listed above and [ambientCG Travertine 009](https://ambientcg.com/view?id=Travertine009). Source downloads are cached in .bakes/pbr.

With Vite running, `python3 scripts/compare_gdp.py new-comparison --walk` captures the ground floor, both upper levels and the return trip. It checks routes and chart sightlines and writes separate still and turning frame timings to qa/gdp-new-comparison.json. The test measures browser animation callbacks in headless Chrome at 1320 × 810. Use `--scale 2` to request a high-density display.

## Verify

Install Python Playwright and Pillow and have Chrome installed. With Vite at localhost port 5173 run

```sh
npm test
python3 scripts/levels.py
python3 scripts/adapter.py
python3 scripts/interact.py
npm run build
python3 scripts/static.py
```

These checks overwrite the original QA images. Run the screenshot scripts from a temporary directory with a qa/ subdirectory to preserve those images. The first check captures the four main galleries in qa/, checks routes, chart sightlines, the pool crossing and stairs, and samples 90 animation frames per stationary view. Rates depend on GPU, viewport, display scale and browser. The adapter test intercepts requests in memory. The interaction test intercepts clipboard writes and temporary browser downloads. The static smoke test serves a temporary copy of dist/ at /museum/. Diagnostic hooks are enabled only in development with ?audit.

The focus is desktop. Touch-first navigation, mobile performance tuning and public deployment remain outside this pilot.


## Overnight architectural review

Keep Vite on port 5173. Use a fresh directory for each run. The browser supplies the new Employment and courtyard surfaces, the other galleries’ current shells, area lights and opaque shadow casters. The Employment table casts a simplified shadow independent of the data. Capture checks routes and mounted art before rendering. GDP stays in place as the reference.

```sh
edition=$(date +%Y%m%d-%H%M%S)
folder=".bakes/$edition"
python3 scripts/capture_shells.py "$folder" cpi jobs court jolts pce eci study entry
python3 scripts/start_edition.py "$folder" cpi jobs court jolts pce eci study entry
tail -f "$folder/render.log"
```

The macOS job runs once in the logged-in user session. Leave the lid open and the machine plugged in. Closing the terminal is fine. Each space gets its own Blender process, six threads, 128 samples, seed 42, seven bounces and five diffuse bounces. Employment and the courtyard use 4096² atlases. Other rooms use 3072². Each worker has a three-hour timeout. Individual failures are logged and the next room proceeds. A .ready file records hashes of the input, GLB and denoised JPEG after validation. Per-space logs are in the same folder. To retry failed rooms after completion, run `caffeinate -i python3 "$folder/overnight.py" "$folder" cpi jobs court jolts pce eci study entry`. Completed pairs with matching hashes are skipped.

Open `http://localhost:5173/?edition=YYYYMMDD-HHMMSS#jobs` with the actual edition and reload to pick up completed pairs. This Vite-only preview applies GDP’s metric surface maps, baked-light shader and gallery reflection treatment. The courtyard keeps its live pool and Employment keeps its own floor reflector. Use `?windows=full#jobs` for the previous window count on the unbaked hall. Run `python3 scripts/employment_qa.py "$edition"` after all eight pairs finish. Check side-by-side views before promoting anything. Neither the queue nor the preview changes published assets.
