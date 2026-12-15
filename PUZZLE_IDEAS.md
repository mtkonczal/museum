# Myst-style economic puzzles

Design notes for interactive gallery puzzles to build on a future branch.

## Core design principles
- Favor physical, Myst-style mechanisms over multiple-choice trivia.
- Every puzzle should require reading the room's actual charts, wall text, or reliefs so solving it teaches real macroeconomics.
- Use the existing raycaster interaction pattern (clickable 3D pedestals/consoles in each room, with tactile mechanical clicks/chimes and `localStorage` persistence).
- Meta-payoff: each solved room lights a brass marker on the Entrance architectural scale model and around the Water Court; solving all rooms unlocks a museum-wide reward.

## Gallery concepts
1. **Prices & Productivity — The ULC Dial (recommended first pilot):** Three machined-metal dials (`Wage Growth`, `Productivity Growth`, `Price Target`) built around `ULC = Wage Growth - Productivity Growth`, or a 3-slider corporate price decomposition (`study-6`: labor costs, non-labor costs, profits).
2. **GDP — Balance the National Accounts:** Four stone/bronze sliders (`C`, `I`, `G`, `NX`) on a pedestal to match headline growth and private domestic demand (`gdp-2` / `gdp-3`).
3. **JOLTS — The Beveridge Observatory:** Two-axis brass pin-and-wire instrument (`Vacancies` vs. `Unemployment`) in front of the Beveridge Curve wall (`jolts-3`) to cool vacancies without crossing an unemployment threshold or dial in a target `V/U` ratio.
4. **CPI — The Five-Shelf Basket:** Five ceramic dials (`Food`, `Energy`, `Core Goods`, `Shelter`, `Other Core Services`, matching `cpi-1`) to isolate what drove the wedge between Headline, Core, and Supercore.
5. **Employment Situation — Reconcile the Two Surveys:** Walnut-and-brass switchboard between the Household and Payroll reliefs toggling the factors that explain survey divergence (multiple jobholders, self-employment, population controls).
6. **PCE — The Three Horizons:** Three rotating etched-glass lenses (`1-month`, `3-month`, `6-month` annualized core PCE, matching `pce-3`) aligned to separate monthly noise from trend.
7. **ECI Library — The Archive Ledger:** Interactive ledger at the library table (`sit` mechanic) cross-referencing wages vs. CPI across two spreads to judge real wage changes.
