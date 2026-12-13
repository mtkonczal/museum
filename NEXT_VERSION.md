# Macro Desk Museum · December 13, 2026 handoff

River Walk now completes a circuit below River Terrace on a fictional widening of Roosevelt Island. Take either staircase or press M and choose River Walk to see the south overlook. Review these in the enhanced preview. No deployment or replacement bake.

## Resume from the current working tree

- Read project instructions and README.md. Run `git status --short`. HEAD at handoff was `142ec1b`. The overnight rendering checkpoint is `dc614bb`. The current museum includes substantial uncommitted edits and untracked code, data, models and QA images. Preserve them all. Checking out either commit alone would lose the current preview.
- Keep the eight overnight pairs in `.bakes/20261213-014043` intact. No deployment or new bake took place. Leave Working Questions unchanged. Use grill-me for consequential unresolved choices, one at a time.
- Start `npm run dev` if needed. Open [the enhanced preview](http://localhost:5173/?edition=20261213-014043) and reload. Plain URLs and the static build use older architectural surfaces. The entrance is the default. Existing gallery hashes still work.
- Press M and choose River Terrace, or walk to the back of Prices & Productivity or ECI and follow the sign. There is no separate terrace hash. For the [CPI wall](http://localhost:5173/?edition=20261213-014043#cpi), use the same edition with `#cpi`.

## Decisions and implementation

- The name is **Macro Desk Museum**. Big Questions became a seven-metre entrance with a side desk, raised plan and no demo charts. Employment is west, JOLTS south. Keep the uninterrupted Employment hall, relief, quieter windows and frozen economics. GDP remains the architectural reference.
- The first walkthrough pass covered glass markings, doors, circulation, gallery seating, the CPI skylight and landing, and vault soffits. View mode targets 56% screen height for wall graphics, subject to available width. Employment end mounts clear the piers. Walking uses a constant 64° lens and fixed sunlight. Local fill, reflections and Employment exposure ease across thresholds. See `qa/walkthrough-20261213/` and `qa/cpi-20261213/{employment,court}.jpg`.
- **The Cost of Living** replaces the Energy and Transportation demo frames. The slender recessed brass line and numeric axis show monthly 12-month percent changes in U.S. all-items CPI-U NSA, BLS CUUR0000SA0. The goods are decorative. The boombox was removed. The latest pin and current bay update from the data. Calendar positions stay fixed for 1965–2034, then roll each January starting in 2035. The November 2026 edition has 743 slots, including gaps in October 2025 and October 2026. See `qa/cpi-20261213/slim/`. README documents the offline updater and source checks. No monthly rebake is needed.
- **River Terrace** faces the UN from a fictional site inspired by Four Freedoms Park. Retain the L-shaped walk to ECI, the open roof over the two benches, framed views along the return and the lower promenade. The city is modeled geometry. See README for the source query and approximations. The earlier Chicago settings are retired.
- Click any of the seventeen benches or press B when within one metre of the bench edge on the same floor. Hide the prompt and ignore B farther away. Seated eye height is 1.22 m above the local floor. Drag or use arrows to look. B, Escape, Stand up or walking releases the seat. GDP and Employment benches now clear the stairs. Reading chairs and stools remain decorative.
- Room downloads already ran in the background. The renderer now keeps light counts stable across thresholds, limits shadow refreshes, warms shaders and uploads offscreen textures incrementally. In one local enhanced Chrome comparison, frames over 100 ms fell from 29 to 2 across five map trips and first turns. The longest frame fell from 1450 to 150 ms. This did not reproduce the reported 45 seconds of settling. Measure again on the visitor’s hardware before judging.
- `architecture/terrace.js` opens the study and ECI walls in memory. `architecture/river.js` builds the East River, trees, ferry and 864 simplified buildings from `public/midtown.json`. `architecture/promenade.js` and `architecture/walk.js` define the lower promenade, stair heights and planting. Keep the walk limited to the two waterfront edges for now. Water Court keeps its own pool. Reduced motion freezes the ferry and river ripples. The old lightmaps still predate the new doors. Review before any future bake.
- See [the River Terrace walkthrough](qa/river-terrace/). Earlier designs remain in [qa/offshore/](qa/offshore/), [qa/promontory-point/](qa/promontory-point/), [qa/terrace-loop/](qa/terrace-loop/) and [qa/lake-terrace/](qa/lake-terrace/).

## Validation and deferred work

The enhanced and plain terrace runs passed both bench clicks, looking around, stand controls and map return. The production build and a static /museum/ smoke test passed. The 66-exhibit walkthrough passed with the terrace loop. The terrace runs also checked the route audit. To repeat with Vite on port 5173, local Chrome and Python Playwright, run

```sh
python3 scripts/river_walk.py
python3 scripts/terrace.py
python3 scripts/terrace.py --edition plain
python3 scripts/benches.py
python3 scripts/room_timing.py
python3 scripts/walkthrough.py
node scripts/test_cpi.mjs
python3 scripts/update_cpi.py --edition 2026-11 --check
npm run build
python3 scripts/static.py
```

The CPI check needs the sibling Working Questions published run. Use a newer reference month when the installed edition changes.

Before the terrace, first-visit transfers measured about 25 MB for the static build and 39.5 MB for the enhanced preview. Estimated WebGL allocations after touring all galleries were about 1.57 GiB, including about 30 MiB for the CPI wall. These are different measures. The new panorama adds roughly 1.8 MB on disk. Remeasure later. Keep individual JOLTS, PCE and ECI redesigns deferred unless requested.

---

<details>
<summary>Original overnight brief for reference only. The status above supersedes its task list.</summary>

# Kahn Museum · next session

Start from local checkpoint `dc614bb`. This supersedes the task list in NEXT_SESSION.md. Preserve all work. No deployment. Read project instructions and relevant README sections. Use grill-me for consequential open choices, one at a time. Keep the conversation short.

**Review the right build.** Run `npm run dev` if needed. Open http://localhost:5173/?edition=20261213-014043#jobs and reload. This Vite preview uses committed .bakes pairs. Plain URLs and production builds still use older surfaces. All eight rooms/spaces finished at 04:30 Eastern with no failures. Hashes, full-resolution loading, route audit and Water Court visit passed. GDP remains the reference. Keep the uninterrupted Employment hall, quieter windows, proportional relief table and frozen economics. No changes to Working Questions.

## First priority · agreed gallery swap

Move Employment to the west JOLTS site and JOLTS to the former Employment frontage. The earlier recommendation to keep both in place is superseded. See qa/relief-map.jpg. The 7 m entrance ends at z = 30. Just 2 m farther out, the Employment hall spans x = −28 to +4, blocking the full entrance approach. The swap clears that axis and preserves one uninterrupted hall.

Use Employment at (−20, 0), turn −1, and JOLTS at (−12, 14), turn 0. Both frontages are 16 m. Preserve each room’s local door offset. The widened hall should occupy x = −64 to −38 and z = −16 to +16. Update the map bounds, rotated hall, table, stairs, arrival markers, lighting target and world-space collision checks. Check the entrance sightline from outside the footprint, both doors, both stairs and the relief controls. Prototype before rebaking courtyard shadows. Preserve the checkpoint pairs.

## First pass

1. Make openings unmistakable from both sides. Start with Water Court. Compare glass extents in architecture/court.js with path.js, especially the off-centre bridge at x = -7. Use one set of measurements for drawing and collision. Bronze shoes and paired rows of small contrasting ceramic dots belong only on closed panes. Carry a pale paving joint and warm light through openings. At close range subtly increase the edge reflection. Test walking, strafing, click-to-walk and map routes in both directions with the HUD hidden. Repeat at gallery doors and stair guards.
2. Inspect qa/review/*.png. In architecture/halls.js the CPI skylight bottom coincides with the 9 m ceiling and overhangs the opening. Recess it and detail its reveal. Check the white fascia flush with the deck top and the glass termination at the landing. For JOLTS, PCE and ECI check the east/west court soffits ending at x = ±20 against the vault front walls. Test the north side’s 2 cm setback. These are diagnostic leads. Check camera motion at grazing angles and update the actual preview geometry, including baked surfaces. Compare matched views before another bake.
3. Add at least one seat per room. Reference the thin steel and leather [Simon bench](https://davidchipperfield.com/projects/simon-bench) and [MoMA’s portable seating](https://www.moma.org/visit/accessibility/). Use warm oak with recessed bronze feet in JOLTS, PCE and ECI at the quiet end of each partition. Face the GDP history from the side aisle. Place two short backed seats under the Employment balconies facing the relief. Retain CPI’s existing bench and the study’s reading chairs. Offer a backed seat and nesting stools beside reception. Put one stone seat in a sheltered court bay. Preserve sightlines, side space and chart approach routes. Test with the route audit before baking.

## Design proposals for discussion

- Big Questions should be the default arrival. Keep deep links. Try a short vestibule opening toward Water Court. Offset a low welcome desk with a tactile plan, three questions and at most two graphics.
- Try a Chicago lakefront horizon framed by a stone overlook inspired by Four Freedoms Park. Show open water in one direction and a distant skyline obliquely through a framed view. Use sky, haze, reflections and separate distant layers. Compare with an East River view before choosing. No exterior navigation.
- Defer individual redesigns of JOLTS, PCE and ECI. Do not change economic specifications. The gallery swap is settled. Confirm the skyline before producing final assets.

</details>
