# Museum 1.0 release notes

## Dusk

Press N or use the navigation button. Open `?dusk#eci` for the Library at dusk. The tour chooses dusk on arrival at the river. Walking back indoors preserves the setting. Visitors who prefer reduced motion get immediate light changes and direct travel to guide and map destinations from a standing start.

The current version shares one transition across the sky, city, water, skylights, chart paper, environment, directional light, exposure and gallery fills. The Reader and downloads keep the original colors. Floor reflections and Water Court reflections refresh during transitions. The Library uses three local task lights. The five area-light slots accommodate the largest active room without increasing the shader light count at doorways.

### Remaining lighting work

The current evening treatment compresses bright patches in the daytime diffuse maps. The sun direction and shadow map remain fixed. A single daytime map cannot separate direct sunlight from bounced light or reproduce shadows cast by new fixtures.

1. Pilot a second lighting pass in GDP, where daylight patterns are most visible. Keep geometry and lightmap UVs identical. Render the evening version with no overhead direct sun, cooler skylight and warm practical fixtures. Compare identical viewpoints on the ground floor, both stairs and the overlook.
2. If the pilot materially improves the floor and wall, blend two irradiance textures in linear space in `architecture/atrium.js`. Fetch the second map on demand and retain the current approximation until it loads. Store checksums and the geometry ID with both maps. Do not duplicate the GLB or chart assets.
3. Apply the same approach to the active entry, CPI and Employment shells. The Library, JOLTS, River Gallery and court use live geometry. Tune their local lights and window colors separately. The old stored shells for these rooms are obsolete.
4. Check the bridge, room thresholds, book spines and exterior benches in both directions. Verify stationary reflections, moving reflections and chart contrast. Compare cold-load bytes and median, p95 and worst frame intervals on the same machine before accepting a second set of maps.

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
