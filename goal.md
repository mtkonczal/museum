I am building "Macro Desk — The Kahn Museum," an interactive 3D economics museum in Three.js to host on GitHub Pages. I have attached 5 reference images:
1. Master Floor Plan (layout of the 8 spaces around the sunken Water Court)
2. Employment Situation (Kahn double-vaulted concrete & travertine gallery with arched glass lunette)
3. Gross Domestic Product (Two-story monumental concrete hall with coffered pyramid skylight, stairs, and mezzanine)
4. Consumer Price Index (Arched Victorian iron-and-glass botanical conservatory with freestanding easels)
5. Prices & Productivity (Dark walnut-paneled study with coffered skylight ceiling, brass pendants, bookshelves, and dark-mode charts)

### Goal
Build a high-craft Three.js prototype that nails the architectural realism, material warmth, and daylighting of these attached images—not flat CAD boxes.

### Technical Requirements
- Use **modern Three.js (r170+)** via ES modules (`importmap` if single-file, or a clean Vite project if building in a terminal). Do NOT use legacy r128.
- **Lighting & Realism (Critical):**
  - Initialize `PMREMGenerator` with `RoomEnvironment` so glass, brushed brass, dark bronze, and water have realistic reflections.
  - Enable `ACESFilmicToneMapping` (exposure ~0.95) and soft PCF shadows.
  - Use `RectAreaLight` (via `RectAreaLightUniformsLib`) inside the vault skylights, GDP pyramid skylight, and study coffers to cast soft, museum-grade downward daylight.
  - Generate procedural **bumpMap and roughnessMap** textures alongside color maps for board-formed concrete (with tie-holes), honed travertine, inlaid oak/travertine floors, and herringbone walnut.
  - Add subtle dark ambient-occlusion contact strips (soft gradient decals/planes) where walls and plinths meet the floor so geometry feels grounded.

### Architectural Fidelity (Match the Attached Images)
1. **Employment Situation (Hero Room — Start Here):** Double barrel vaults with skylight slits and suspended aluminum light baffles; a true **arched glass lunette window** with bronze mullions framing the view across the Water Court to opposing curved vaults; freestanding double-sided travertine center partition with frieze title; angled travertine reading plinth.
2. **Gross Domestic Product:** Two-story concrete hall with a **coffered glass pyramid skylight** overhead, walkable concrete stairs with bronze handrails leading to the mezzanine overlook, clerestory windows, and angled travertine display plinths on the main floor.
3. **Consumer Price Index:** True **arched iron-and-glass conservatory** (curved glass barrel roof with dark-green/charcoal lattice iron trusses, lush potted trees/ferns, wooden slatted benches, and freestanding metal/wood chart easels).
4. **Prices & Productivity:** Intimate **dark walnut study** with a deep coffered wood-beam skylight ceiling, warm brass pendant lamps, herringbone wood floor, recessed bookshelves, study tables with brass banker lamps, and **dark-slate framed charts** (matching the reference image).
5. **Central Water Court:** Sunken reflecting pool with a subtle animated normal-map water surface, walkable stepping stones, layered greenery (avoid primitive single-blob trees), and wide glass-curtain portals from the travertine promenade.
6. **Remaining Galleries (Entrance, JOLTS, Personal Income & Outlays, ECI):** Clean Kahn single- and double-vaulted travertine galleries matching the Master Floor Plan.

### Interaction & Data Pipeline
- Keep all 4 navigation modes: Click-to-Glide, Curator Walk (← / → arrows), WASD + non-inverted mouse-drag look (with Invert X/Y toggles), and a clickable 2D SVG Floorplan drawer (`M` key) with a "Just Updated" pulse on Employment & CPI.
- Drive all rooms and charts from a single `MANIFEST` JSON object, rendering crisp 1024×720 HTML5 Canvas placeholder charts (matching my teal `#0f5c6e`, amber `#d95f02`, and slate `#2c3254` palette) that can be swapped for real PNGs later.
- Clicking any focused chart opens a crisp 2D HTML Reader overlay with commentary and working `COPY`, `PNG`, and `CSV` export buttons.
### Craft & QA Guardrails (Do Not Skip)
- **Chart Crispness:** Set `tex.anisotropy = renderer.capabilities.getMaxAnisotropy()` and `tex.colorSpace = THREE.SRGBColorSpace` on every chart and sign texture so they stay razor-sharp at oblique angles.
- **Lighting Balance:** Set `scene.environmentIntensity = 0.4` so `RoomEnvironment` gives realistic reflections on glass, bronze, and water without washing out the directional sunlight and skylight contrast. Remember to call `RectAreaLightUniformsLib.init()` before creating `RectAreaLight`s.
- **Scale & Zero Z-Fighting:** Eye height = `1.72m`; chart vertical centers = `1.75m`; all gallery doorways `>= 3.6m` wide. Offset all wall-mounted frames, friezes, and floor AO strips by at least `0.03m` from their host surfaces to eliminate z-fighting.
- **Single Source of Truth for Geometry & Collisions:** Derive room walls, doorway cutouts, collision bounds, and the 2D SVG floorplan from one shared layout config so no doorway, Water Court step, or GDP stair is ever accidentally blocked.
- **Hero Starting View:** Spawn the camera inside the **Employment Situation** double-vault bay, angled so the first frame immediately shows the center partition charts, the angled reading plinth, and the arched glass lunette looking out across the Water Court.
- **If running in a terminal:** Scaffold as a clean Vite + Three.js project (separate `architecture/`, `materials.js`, `charts.js`, `manifest.json`). Before finishing, spin up the dev server, capture headless browser screenshots of the 4 signature rooms (Employment, GDP, CPI Conservatory, Walnut Study), and verify there are no console errors, blocked sightlines, or blown-out lighting.


### Future Steps

This will eventually live as a standalone /museum/ sub-route inside an existing static GitHub Pages site that already exports chart PNGs and a manifest.json. Configure Vite with base: './' so all asset paths are relative, and load every chart through a single manifest.json adapter that renders imageUrl when present and falls back to Canvas placeholders when null. But for now, we're building it in this folder.