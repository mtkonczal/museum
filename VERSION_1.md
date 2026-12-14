# Museum 1.0 release notes

## Dusk

Press N or use the navigation button. Open `?dusk#eci` for the Library at dusk. The tour chooses dusk on arrival at the river. Walking back indoors preserves the setting. Visitors who prefer reduced motion get immediate light changes and direct travel to guide and map destinations from a standing start.

The current version shares one transition across the sky, city, water, skylights, chart paper, environment, directional light, exposure and gallery fills. The Reader and downloads keep the original colors. Floor reflections and Water Court reflections refresh during transitions. The Library uses three local task lights. The five area-light slots accommodate the largest active room without increasing the shader light count at doorways.

### Evening lighting

The Entrance, GDP, CPI and Employment blend separate daylight and evening lightmaps in linear space. The first request for dusk loads four JPEGs (1.95 MB total). Daylight stays active until all four load. If loading fails, press N again to retry. The Library, JOLTS, Prices & Productivity, court and terrace use live lighting. The direct sun fades to zero. The two fixed lighting states do not simulate a moving sun.

To rebuild with Blender and the project's Open Image Denoise setup, run both commands from the project root. Keep the mesh paths in both scripts aligned with the shipped edition. Rebuild after any geometry or lightmap UV change. The release check verifies each mesh and JPEG against `public/dusk/manifest.json`.

```sh
blender -b -t 6 --python-exit-code 1 -P scripts/dusk_bake.py -- gdp jobs cpi entry
python3 scripts/pack_dusk.py
```

## Employment entrance

Use **View exhibits** on arrival in Employment and **Across the hall** to switch sides. Open `?relief=payroll#jobs` or `?dusk&relief=people#jobs` for a direct view. Enter opens the original release chart and its downloads.

The household wall draws the seasonally adjusted employment-population ratio for ages 25 to 54 from `jobs-4` (`epop_pct`). The scale begins at the printed lower bound. Missing months break the brass contour, including October 2025. The payroll wall draws seasonally adjusted monthly changes in thousands from `jobs-1`. Each bar uses the latest available estimate in that edition, taking `sa_3rd`, then `sa_2nd`, then `sa_1st` in order of availability. The headline converts thousands to jobs. The original Reader chart also includes revisions.

After a release update, check the wall scale, month labels and Reader against the new CSVs. The reliefs assume a single calendar year of payroll changes and a multiyear household series. Review the placement and labels before changing these two slots.

## Delivery and page weight

Run `npm run build` to validate the frozen editions, build the app and run `scripts/prepare_delivery.mjs`. The last step writes distance previews under `dist/nearby/` and strips retired assets from the build only. Vite development mode uses the originals. Use `npx vite preview --port 5182` to exercise the production loading behavior.

The daylight entrance budget is 8,000,000 transferred bytes including the document, galleries visible through the court and all requests before interaction. Run `python3 scripts/page_weight.py http://localhost:5182/` locally or `python3 scripts/page_weight.py` against Pages. Chrome reports transfer sizes including estimated headers. Compare cold loads on the same server because compression varies. Room deep links and dusk request additional assets.

The map, guide, focused exhibits and doorway proximity trigger original textures and prints. Through distant doorways, small previews stand in for the original assets. The CPI packages use simplified box silhouettes at a distance. Procedural wood and cement use the green channel at its original resolution. Reader and download actions always use the published originals. Keep the archived editions pinned until a manual release update.

## Release checks

Run from a clean checkout with Node, Python 3, Playwright and local Chrome.

```sh
npm ci
npm run build
python3 scripts/static.py
npm run dev -- --port 5173 --strictPort
```

In a second terminal run the following checks individually. Timing includes routes and turns. Use an otherwise idle machine.

```sh
python3 scripts/visit_v1.py
python3 scripts/walkthrough.py
python3 scripts/passage.py
python3 scripts/benches.py
python3 scripts/terrace.py
python3 scripts/river_walk.py
python3 scripts/room_timing.py
```

The build checks the seven edition pins, selected charts, file hashes, Beveridge dates and rates, labor share axis and chronology, CPI calendar and GDP trend windows. With the corresponding frozen source checkout, run `python3 scripts/validate_release.py --source ../working_questions` to compare all exported CSV windows and the labor share series. This verifies consistency with those packages. It does not independently reproduce the agency estimates.

The virtual gallery titles, guide questions, featured chart IDs and interpretive notes should be reviewed together after each change of selection. Edit `curation/guide.json` for the tour and Reader content. The tour groups PCE with GDP. The release list links directly to the featured PCE chart.

## Additional acceptance checks

- Give a first-time visitor the entrance URL. Can they find the latest employment release, explain the difference between a payroll job and a person, download the data and return to the court unaided?
- Test a second browser and an integrated-GPU laptop on a cold connection. Local Chrome timing does not measure network performance.
- Offer a lightweight text index of the seven briefings for visitors who cannot run WebGL. Keep the same edition and source links as the galleries.
