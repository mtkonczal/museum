# Working Macro Museum

An interactive 3D museum of U.S. macroeconomic data, live at [museum.workingmacro.org](https://museum.workingmacro.org/).

Built with Three.js, Vite, and Blender Cycles lightmaps, the museum houses 66 published charts across seven collections alongside architectural data installations: a bronze GDP trend wall, a 12-month CPI wire sculpture, a sunken Employment hall with a miniature labor-flows district model, a Beveridge curve wall, a labor share installation, and outdoor visiting exhibits overlooking the East River and Midtown Manhattan. Everything runs statically in the browser with no backend API calls.

## Run locally

Requires Node 22.12+.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints (usually `http://localhost:5173`). You start at the entrance facing Water Court. Append a hash to jump straight into a gallery: `#jobs`, `#jolts`, `#cpi`, `#gdp`, `#eci`, `#study`, or `#entry`.

To build the static bundle into `dist/`:

```sh
npm run build
```

`npm run build` runs release validation and unit checks (`prebuild`), bundles with Vite, and prepares static delivery assets (`postbuild`). To host under a subpath like `/museum/`, copy the contents of `dist/` as-is—Vite builds with relative URLs.

## What is inside

The museum sits on a fictional widening of the southern tip of Roosevelt Island, inspired by [Four Freedoms Park](https://fdr4freedoms.org/franklin-d-roosevelt-four-freedoms-park/). Six galleries wrap around an open-air Water Court, with an exterior riverfront promenade looking west toward the UN and Midtown:

| Space | Contents |
| --- | --- |
| **Entrance & Garden Path** | Orientation court, raised brass floor plan, and a garden spur back to [workingmacro.org](https://www.workingmacro.org) |
| **Employment Situation** (`#jobs`) | Sunken two-level hall (household survey on the left balcony, payroll survey on the right), CPS gross-flow district model, entrance reliefs, and a bronze unemployment wall (`UNRATE`, 1948–present) |
| **Job Openings & Labor Turnover** (`#jolts`) | JOLTS gallery and Beveridge curve installation |
| **Consumer Price Index** (`#cpi`) | CPI gallery and *The Cost of Living* rear wall tracing 12-month CPI-U inflation (`CUUR0000SA0`) |
| **Gross Domestic Product** (`#gdp`) | Three-level atrium shared by GDP and PCE charts, an expenditure-identity tablet, and a logarithmic bronze real GDP wall (BEA NIPA Table 1.1.6) with 2002–2007 and 2014–2019 trend lines |
| **Employment Cost Index** (`#eci`) | Reading room with table seating and compensation exhibits |
| **Prices & Productivity** (`#study`) | Prices, productivity, and labor share wall, opening onto the riverfront |
| **River Terrace, East Loggia & River Walk** | Open-air circuit overlooking the East River and Midtown skyline, featuring visiting **Yield Curve** and **Phillips Curve** sculptures and waterside benches |

## Controls

- **Walk & look:** Click or tap the floor to walk there, drag anywhere to look around, or use `WASD` (`Shift` to move faster) and arrow keys (`Q`/`E` also turn).
- **`L` (Mouse look):** Toggle pointer-lock free look (`Esc` to exit).
- **`?` (How to move):** Opens the control reference and the **Invert vertical look (Y-axis)** option (saved in `localStorage`).
- **`V` (View exhibits):** Frame the nearest exhibit and step through the room with `←`/`→`. Click any chart (or press `Enter`) to open the Reader with commentary, native-resolution zoom, and **COPY / PNG / CSV** exports.
- **`M` (Floor map) or location menu:** Fast travel to any gallery or exterior overlook.
- **`N` (Dusk):** Switch between daylight and dusk lighting.
- **`B` (Sit):** Sit on a nearby bench or at an ECI reading table, or click a bench directly.
- **`Z` (DOOM mode):** Lazy-loaded FPS easter egg inside the museum (`R` reloads, `1`/`2` switches weapons, `Z` exits; can also be launched with `?doom`).

## Project layout

```text
index.html          Entry page, HUD, floor map dialog, and chart reader
main.js             Three.js scene setup, lighting, progressive asset loading, render loop
navigation.js       Movement, pointer lock, click-to-walk, exhibit framing, and Reader state
floorplan.js        Interactive SVG floor map and HUD location menu
materials.js        Procedural surface finishes (grain, seams, bump, roughness)
charts.js           Chart texture loading and COPY / PNG / CSV export
detail.js           Full-resolution exhibit loading
path.js             Walkable floor geometry and routing across rooms and stairs
zombies.js          Lazy-loaded DOOM mode
studio.html / .js   Standalone studio viewer for inspecting 3D sculptures
architecture/       Three.js geometry for rooms, halls, court, riverfront, skyline, and sculptures
curation/           Room mount assignments and release pins (gdp.json, jobs.json, rooms.json)
public/             Static GLB shells, lightmaps, textures, skyline.json, manifest.json, exhibits/
scripts/            Data importers, Blender bake pipeline, and Playwright visual QA scripts
```

## Updating data and exhibits

Exhibits are frozen static exports (PNG + CSV + metadata) under `public/exhibits/`. Updating chart data or adding a new monthly release does **not** require re-exporting 3D models or rebaking lighting.

**On a release day, run `scripts/release.sh museum <release>` in `working_questions`.** It calls `scripts/update_release.py` here, which updates the room, its bronze wall and sculptures from the live edition, runs the tests and build, and commits. It pushes only rooms marked true in `curation/auto-push.json`; `--approve` marks one after its first reviewed run.

The individual importers it uses, for changing what hangs where:

- **CPI, JOLTS, PCE, ECI, and Prices & Productivity:** Edit release pins in `curation/rooms.json` and run `python3 scripts/hang.py` (or `python3 scripts/hang.py <room>`).
- **CPI rear wall:** Run `python3 scripts/update_cpi.py --edition YYYY-MM --check`, then without `--check`, and verify with `node scripts/test_cpi.mjs`.
- **Employment (`#jobs`):** Edit `curation/jobs.json` and run `python3 scripts/import_jobs.py`.
- **GDP (`#gdp`):** Edit `curation/gdp.json` and run `python3 scripts/import_gdp.py` (or `--rehang` to reorder existing mounts without re-exporting).
- **Real GDP bronze wall:** `python3 scripts/update_release.py` writes it from the BEA run behind the pinned GDP edition and archives the input in `history/<retrieval date>/A191RX.csv`.
- **Unemployment and CPI bronze walls (`UNRATE`, `CPIAUCNS`):** Rebuild offline from archived FRED vintages with `python3 scripts/history.py --vintage YYYY-MM-DD`, or fetch a fresh archive with `--download`.
- **Skyline:** `public/skyline.json` holds the buildings and shorelines a visitor can see from the river, packed by `scripts/skyline.py` from [NYC Open Data building footprints](https://data.cityofnewyork.us/resource/5zhs-2jue) and drawn by `architecture/river.js`. Wall colors are illustrative. Rendering approach inspired by [Ride a bike through New York](https://bikenyc.netlify.app/).
- **Wealth prototype:** `public/wealth/` is a built copy of the 2025 Survey of Consumer Finances prototype, served at `/wealth/`. Nothing in the museum links to it and it asks search engines not to index it.

The room importers read from a sibling `../working_questions` checkout (pass `--source PATH` if located elsewhere), verify `SHA256SUMS`, and require Python 3, Playwright, Pillow, and local Chrome.

## Architecture, lightmaps, and QA

Building shells, stairs, and diffuse lightmaps are pre-baked in Blender Cycles (`scripts/bake.py`) and denoised with Open Image Denoise (`scripts/lights.py`). Three.js adds the frames, glazing, furniture, dynamic reflections, water, and data sculptures at runtime. Surface textures come from CC0 sources on [Poly Haven](https://polyhaven.com/license) (including the daylight sky `kloofendal_48d_partly_cloudy_puresky`) and [ambientCG](https://ambientcg.com/view?id=Travertine009) (`Travertine009`, `Bark007`, and `LeafSet015`, packed via `scripts/exterior_assets.py`).

To rebuild geometry and lightmaps after an architectural change (requires Blender, Node, Python Pillow, NumPy, and OIDN):

```sh
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/bake.py
python3 scripts/lights.py
npm run build
```

Pass `-- <room>` (for example `-- gdp`) to rebake a single gallery.

To run the automated test and Playwright walkthrough suite (with `npm run dev` running on port 5173):

```sh
npm test
python3 scripts/walkthrough.py
python3 scripts/static.py
```

Additional targeted QA scripts live in `scripts/` (`employment_qa.py`, `gdp_qa.py`, `terrace.py`, `river_walk.py`, `benches.py`, `room_timing.py`). See [VERSION_1.md](VERSION_1.md) for the 1.0 release checklist and lighting notes.
