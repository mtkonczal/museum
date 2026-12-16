# Working Macro Museum

A desktop WebGL 2 museum with 65 published Working Questions charts across seven collections. GDP and PCE share a gallery. The other galleries cover employment, turnover, compensation, consumer prices and productivity. The visitor loads static assets only.

See [the 1.0 release checks and dusk lighting](VERSION_1.md). Start with Guide for a seven-stop tour or choose Latest releases. Press N anywhere for dusk. In the ECI Library, click a chair or press B next to it to sit and open the compensation exhibit.

## Visit locally

Use Node 22.12+ or a compatible newer version. From this folder run

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. The default visit starts in the seven-metre entrance facing Water Court. The raised plan marks the entrance in brass. Employment is west of the court and JOLTS is south of it. Use #jobs, #gdp, #cpi, #study, #entry, #eci or #jolts to start in a particular gallery.

- Turn with Q/E or look around with arrow keys. L toggles pointer lock in supported browsers. Drag to look, click a floor surface to glide, or walk with WASD. Hold Shift for speed. Controls includes both inversion switches.
- M opens the plan. Select a room to follow a fast route through the doors. Walk or drag to interrupt.
- V frames a nearby exhibit. Wall graphics target 56% of screen height on desktop, with a width limit on narrow windows. Angled tablets retain their reading distance. Left and right step through that room. Enter or a click opens the Reader. Escape returns one level.
- Copy places the chart image on the clipboard in a secure browser context (HTTPS or localhost). The other buttons save a PNG or CSV.

## River Terrace

Walk through Prices & Productivity to an open-air room overlooking the East River. A covered L-shaped passage with deep window openings connects it to the rear door of the Employment Cost Index gallery. On the plan, the right leg takes you to the ECI end. Click a bench to approach it, or press B when the prompt appears within one metre of a bench edge on your floor. B has no effect away from benches. Drag or use the arrow keys to look around. Click Stand up, press B or Escape, or start walking to leave the seat.

The site is a fictional widening of the southern tip of Roosevelt Island, inspired by [Four Freedoms Park](https://fdr4freedoms.org/franklin-d-roosevelt-four-freedoms-park/). The open room faces west toward the UN. Take the stairs at the north end of the terrace or near ECI to reach River Walk, 1.8 metres below the upper floor. The two paths form a circuit. The floor plan’s River Walk button takes you to the southern overlook. Three oak benches on each leg face the water. The museum’s service side remains closed. Reduced motion freezes the river ripples and ferry. The Water Court pool and the river reflect the same sky. Both rear gallery walls are opened in memory. The original models and lightmaps remain intact.

### Skyline geometry

The browser loads `public/midtown.json` and constructs the buildings locally. No NYC API call or panorama is required at runtime. The installed file uses buildings derived from [NYC Open Data building footprints](https://data.cityofnewyork.us/resource/5zhs-2jue). The reference point is 40.74972° N, 73.96139° W. In the exterior coordinate system +X is south and +Z west. A local tangent plane, bounding boxes aligned to the Manhattan grid, integer metre rounding and a height-to-distance filter keep the file small. The source query selects roofs over 100 feet. The conversion to metres uses 0.3048. The model simplifies footprints, roof profiles, setbacks, materials and windows. Landmark crowns, the low UN complex, shorelines, road and ferry route are illustrative.

To refresh, run `python3 scripts/river_buildings.py` from the root. This replaces the packed JSON from the live API. To replay a saved response, append its local JSON path. The packed file records the query and SHA-256 of the raw response. A later API response may differ. The shipped file suffices to reproduce the installed view.

`architecture/river.js` draws the city in batches. The exterior uses a longer camera range near the two approaches and a separate reflection camera that sees the waterfront and sky. The old lake images remain available for reference. Vite copies them into dist/ but the current walkthrough does not request them.

With Vite on port 5173, run `python3 scripts/terrace.py` for both terrace seats, the corner, the ECI threshold and the map. Use `--edition plain` for the base shell or `--shots PATH` for screenshots. Run `python3 scripts/river_walk.py` for both staircases, the outer railing, map travel and the seven lower benches. Run `python3 scripts/benches.py` for the other nine benches.

## First visit performance

Gallery assets load after the initial room. The renderer holds the area light count steady across doors, updates static shadows on construction and stages offscreen texture uploads one per frame. The museum is navigable during warmup. In the browser, `document.body.dataset.ready` marks completed construction and `document.body.dataset.warm` marks completion of the texture queue.

Run `python3 scripts/room_timing.py` alone with Vite on port 5173. It measures animation frame intervals during map travel and a four-second turn in each of five galleries in a fresh 1280 × 800 Chrome context. Each interval includes any browser delays between callbacks. Compare repeated runs on the same hardware and browser. The script does not measure GPU time or simulate a slow network.

## Publish under /museum/

Run `npm run build`. Copy the **contents** of dist/ to the museum/ directory of the static site output. Preserve assets/ and all the adjacent models, lightmaps, material images and manifest.json. Vite uses relative URLs. The root project, references, Blender, npm and QA files stay out of the published directory.

## CPI wall

Open `#cpi` for *The Cost of Living*. On the rear wall the brass wire traces the 12-month percent change in the all-items CPI-U, U.S. city average, NSA (BLS CUUR0000SA0). The pin marks the newest available release when a comparison exists. An absent level breaks the line twice, that month and one year later. The fixed 1965–2034 calendar slides forward one year with each January observation starting in 2035. Reserved space contains no projections.

The objects are a visual motif. Their mix and count have no statistical meaning. A completed year's stack fits beneath its June reading. The current bay and brass clamp respond to the latest month. The two former demo frames (Energy and Transportation services) are omitted from the hang and View sequence. The [Poly Haven models](https://polyhaven.com/license) are stored locally under public/cpi-objects. See [source URLs and checksums](concepts/cpi-wall/webgl/sources.json).

The original URLs and checksums cover the design study. The installed set omits the boombox. To regenerate the runtime assets, run `python3 scripts/pack_cpi.py PATH_TO_ORIGINAL_CACHE` with Pillow installed. The packer preserves glTF paths, including the original 1k filenames, but stores color at 512 px and surface maps at 256 px. Only repack when changing the collection.

After Working Questions publishes the monthly CPI edition, replace the example month below. The updater reads the sibling checkout offline. Use `--source PATH` for another checkout.

```sh
python3 scripts/update_cpi.py --edition 2026-11 --check
python3 scripts/update_cpi.py --edition 2026-11
node scripts/test_cpi.mjs
```

The first command validates without writing. The second replaces only public/exhibits/cpi-wall.json. The updater verifies run hashes, checks common levels against the December 12, 2026 FRED archive, fills the earlier history from that archive and rejects changes to previously installed rates. It records the source run, retrieval time and raw file hash. Each rate is 100 × (index this month / index twelve months earlier − 1). Reload the preview after updating. Publish the new JSON with the static site. No model export or lighting bake is needed.

Walking uses a 64° vertical field of view throughout the museum. The sun and shadow projection stay fixed. Interior fill and reflections ease in over four metres, with ten metres for Employment exposure and sky fill. The 20261213-014043 preview softens residual baked shadows below the CPI installation. Fresh bakes exclude the monthly geometry. With Vite on port 5173, run `python3 scripts/walkthrough.py` to check the doors and exhibit views.

## Hang CPI, JOLTS, PCE and ECI

[curation/rooms.json](curation/rooms.json) names the current Working Questions edition and build for each room and assigns chart IDs to the manifest's mount IDs. A mount left out stays an empty frame. Walls take line, column, stacked, grouped, category bar and scatter charts, not tables. Each Reader note is the story paragraph just before the chart.

```sh
python3 scripts/hang.py            # all four rooms
python3 scripts/hang.py jolts      # one room
```

The script reads the sibling checkout without changing it, verifies the published edition and SHA256SUMS, renders with Working Questions' own renderer and writes `public/exhibits/<room>.json` with a content-addressed folder. The museum keeps only the current month, so the room's older folders are deleted. If the renderer pin fails, review the Working Questions styling change, then rerun with `--accept-renderer`. GDP and Employment keep their own importers.

## Employment entrance reliefs

Choose **View exhibits** on arrival in Employment, then **Across the hall** to compare jobs with people. Press Enter for the original exhibit. [Open monthly payrolls locally](http://localhost:5173/?relief=payroll#jobs) or [see prime-age employment at dusk](http://localhost:5173/?dusk&relief=people#jobs). See [the data definitions and lighting rebuild](VERSION_1.md).

## Employment hall proof

Visit `#jobs` at the top of the descent. Walk down toward the miniature districts. The left staircase leads to household data and the right to payroll data. Click the model or press T to inspect it. Drag to orbit, scroll toward a district to zoom, press F for the three stocks and six monthly flows, and use Escape to return. Press V at arrival to start with payroll revisions. Four headline exhibits line the entry passage and eight charts hang on each balcony.

The proof uses Three.js geometry in `architecture/employment.js` and dimensions in `architecture/employment-layout.js`. It has a 16 m west frontage. Beyond 18 metres the hall widens to 32 metres, with 21.1 metres from the sunken floor to the crown. The floor plan, collision tests and camera use the extended footprint. The old Employment shell and lightmap remain intact. Blender still describes the previous Employment shell. Do not use its jobs bake for this proof. Transfer the approved geometry to the bake pipeline before rendering final lightmaps.

The provisional hang is in [curation/jobs.json](curation/jobs.json). The importer matches the dated story’s explicit windows and otherwise uses each frozen chart’s default. PNG and CSV come from the same renderer instance. The relief uses the corresponding reference month of the Working Questions labor-market lab, whose saved run can differ from the briefing run. Its stocks and gross transitions are seasonally adjusted CPS counts in thousands. The same outline is scaled in both axes by the square root of relative population so district areas are proportional to stocks. Buildings are decorative. Colored lane widths and light frequencies are proportional to gross monthly flows. One light per second corresponds to 500,000 transitions that month. The bronze wall independently uses monthly BLS UNRATE via FRED from January 1948. A missing observation breaks the line.

To refresh, review the published jobs build, lab month and renderer hashes. Change the edition and build pins in the selection as needed. From the museum directory with local Chrome, Python Playwright and Pillow installed, run

```sh
python3 scripts/import_jobs.py
npm run build
```

With Vite running on port 5173, run `python3 scripts/employment_qa.py` to check both stairs, the table, map travel, View and downloads. This replaces the `qa/relief-*` proof shots. With an edition argument, shots use the `qa/edition-<edition>-*` prefix instead. Run from a fresh directory with a qa/ folder and a symlink to the project’s public/ directory to retain existing shots.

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


## Walkthrough prototype, December 13

[Open the local walkthrough](http://localhost:5173/?edition=20261213-014043) and reload. The west hall occupies x = −64 to −38 and z = −16 to +16 beyond the descent. The prototype adapts the original entrance shell and court soffits in memory. Existing lightmaps still reflect the previous furniture, entrance and courtyard arrangement. Review [matched views](qa/walkthrough-20261213/) before making a new edition. The before/after Employment screenshots use V and the arrow keys at 1440 × 900. The first balcony exhibit is jobs-5.

Run `python3 scripts/walkthrough.py 20261213-014043` with Vite running. The script checks the three active promoted shells, entrance approach, doors, stairs, center and corner sightlines, framing, map travel and crossing the bridge in both directions. It leaves saved proof shots alone.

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
