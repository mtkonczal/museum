# Macro Desk | The Kahn Museum

A desktop WebGL 2 prototype. All 50 charts, the update markers and their accompanying text are illustrative. The dashboard and publication site are separate projects. No live economic feeds are included.

## Visit locally

Use Node 22.12+ or a compatible newer version. From this folder run

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Use #jobs, #gdp, #cpi, #study, #entry, #pce, #eci or #jolts to start in a particular gallery.

- Drag to look, click a floor surface to glide, or walk with WASD. Hold Shift for speed. Controls includes both inversion switches.
- M opens the plan. Select a room to follow a fast route through the doors. Walk or drag to interrupt.
- V frames a nearby exhibit. Left and right step through that room. Enter or a click opens the Reader. Escape returns one level.
- Copy places the chart image on the clipboard in a secure browser context (HTTPS or localhost). The other buttons save a PNG or CSV.

## Publish under /museum/

Run `npm run build`. Copy the **contents** of dist/ to the museum/ directory of the static site output. Preserve assets/ and all the adjacent models, lightmaps, material images and manifest.json. Vite uses relative URLs. The root project, references, Blender, npm and QA files stay out of the published directory.

## Connect the dashboard

Use public/manifest.json as the gallery template. Have the dashboard merge by stable chart ID, preserving room coordinates, item count and array order. Place the resulting manifest and referenced files in the deployed museum directory after the Vite build, or update public/ before building. Example exhibit record

```json
{
  "id": "jobs-1",
  "title": "Nonfarm payroll growth",
  "unit": "Monthly change, thousands",
  "imageUrl": "./releases/jobs/vintage-id/payroll.png",
  "csvUrl": "./releases/jobs/vintage-id/payroll.csv",
  "commentary": "Replace with the release commentary.",
  "sourceNote": "Replace with the series ID, source, adjustment and release vintage."
}
```

Use same-origin paths and version the files. Each page load fetches the manifest. The wall display fits the source to 1024 × 720 without cropping. The Reader and exports use native resolution. When imageUrl is null the deterministic canvas renderer generates illustrative data and a matching CSV. When supplying real images supply the matching CSV too. The button is disabled if absent. Broken image URLs are loading errors. Set each room's updated flag from the release workflow. Dashboard refreshes require no new Blender bake.

## Architecture

The distributed GLBs and lightmaps are ready for use. scripts/catalog.py regenerates the **demo** public/manifest.json and overwrites any custom catalog. Back up edits before using it. The browser and Blender consume the same JSON. Room dimensions are metres, local z runs inward from the court frontage, turn is in quarter turns, and view contains local camera and target x/z. Keep portal positions aligned with the bay openings. Changes to the number of exhibit slots require updating the mounting logic in architecture/rooms.js or architecture/special.js.

Blender 5.3 Cycles produces the building shells, floors, stairs and diffuse lighting. Three.js adds the frames, furniture, planted court, glazing, trusses, skylights, GPU water reflections and dynamic illumination. To rebuild the geometry and lighting with Blender and Python Pillow installed

```sh
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/bake.py
python3 scripts/lights.py
npm run build
```

Append `-- jobs` to the Blender command to rebuild one gallery. Raw intermediate maps go to .bakes/. The production maps use JPEG. The small GLB shells are uncompressed.

Surface photographs are from [Poly Haven](https://polyhaven.com/license) under CC0. The five included diffuse sources are [Wood Textured Concrete](https://polyhaven.com/a/wood_textured_concrete), [Marble 01](https://polyhaven.com/a/marble_01), [Natural Walnut Veneer](https://polyhaven.com/a/natural_walnut_veneer), [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet) and [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01). Run `python3 scripts/assets.py` only to refresh them. materials.js synthesizes additional grain, seams, pores, tie holes, bump and roughness in the browser.

## Verify

Install Python Playwright and Pillow and have Chrome installed. With Vite at localhost port 5173 run

```sh
npm test
python3 scripts/adapter.py
python3 scripts/interact.py
npm run build
python3 scripts/static.py
```

The first check captures the four main galleries in qa/, checks routes, chart sightlines, the pool crossing and stairs, and samples 90 animation frames per stationary view. Rates depend on GPU, viewport, display scale and browser. The adapter test intercepts requests in memory. The interaction test uses the clipboard and temporary browser downloads. The static smoke test serves a temporary copy of dist/ at /museum/. Diagnostic hooks are enabled only in development with ?audit.

The focus is desktop. Touch-first navigation, actual release ingestion, mobile performance tuning and public deployment remain outside this prototype.
