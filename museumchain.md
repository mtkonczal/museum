# Chaining Museum Updates onto Working Questions Releases

Goal: get the museum updating automatically right after each data release (around 8:31 AM ET) instead of running four manual import scripts by hand.

## Architecture Decision

Chain `museum` onto `working_questions/scripts/release.sh` as a downstream post-publish hook rather than running an independent 8:31 AM cron job inside `museum`.

BLS and BEA releases do not land at 8:30:00 sharp. `working_questions/scripts/release.py` already handles agency polling (`collections/_shared/R/poll.R`), run verification, briefing publication, downstream question builds, `resolve.R` checks, and git push. A standalone timer in `museum` would race against slow agency posts and partial builds. Triggering `museum` only after `working_questions` publishes removes that race and guarantees both sites show the same frozen edition.

## Current Baseline

**Phase 1 below is done:** `scripts/update_release.py <release>` is the single entry point. The four paths it replaced:

| Target | Curation / Config | Script | Upstream Source in `../working_questions` |
| --- | --- | --- | --- |
| `cpi`, `jolts`, `pce`, `eci`, `study` | `curation/rooms.json` | `scripts/hang.py` | `content/releases/<collection>/<YYYY-MM>/` |
| `gdp` | `curation/gdp.json` | `scripts/import_gdp.py` | `content/releases/gdp/<YYYY-MM>/` |
| `jobs` + sunken relief | `curation/jobs.json` | `scripts/import_jobs.py` | `content/releases/jobs/<YYYY-MM>/` and `content/lab/labor-market/data/flows.json` |
| 3D walls & sculptures | CLI args | `scripts/update_cpi.py`, `scripts/import_installations.py`, `scripts/history.py`, `scripts/fetch_sculpture_data.py` | `collections/cpi/data/runs/`, `jolts-beveridge-curve`, `content/lab/labor-share/data/bls-share.json`, FRED (real GDP wall: BEA run, via `scripts/update_release.py`) |

After those run, `npm run build` executes `validate_release.py`, `test_cpi.mjs`, `test_trends.mjs`, `test_reliefs.mjs`, `vite build`, and `prepare_delivery.mjs`, then pushing `main` triggers `.github/workflows/deploy-pages.yml`.

## Next Steps

### Phase 1: Single per-collection entry point (`scripts/sync_release.py`)

Build one CLI in `museum` (`python3 scripts/sync_release.py <collection> [--period YYYY-MM] [--commit] [--push]`) so callers do not need to know which importer or curation file a collection uses.

1. Map each `working_questions` collection (`cpi`, `jobs`, `jolts`, `pce`, `gdp`, `eci`, `productivity`) to its museum room (`study` for `productivity`) and its importer (`hang.py`, `import_gdp.py`, or `import_jobs.py`).
2. Discover the latest published edition in `../working_questions/content/releases/<collection>/` by reading `edition.json` (`state == "published"`), or accept `--period YYYY-MM`.
3. Update `edition` and `build` in `curation/rooms.json`, `curation/gdp.json`, or `curation/jobs.json` only if they changed. Exit early with status 0 if the museum already pins that exact `build_id` and wall source hash.
4. Run the matching room importer for that room alone (no `--accept-renderer` flag: renderer pin mismatches must fail loudly and wait for manual review).
5. Run any paired release-day wall updater that uses local `working_questions` files already written by `release.py`:
   - `cpi` -> `python3 scripts/update_cpi.py --edition <YYYY-MM>`
   - `jolts` -> `python3 scripts/import_installations.py --jolts-edition <YYYY-MM>` (rebuilds `beveridge-wall.json` from the new JOLTS curve and keeps `labor-share-wall.json` intact)
6. Run `python3 scripts/validate_release.py --source ../working_questions` and `npm run build`.
7. If `--commit` is set, stage only `curation/*.json` and `public/exhibits/` and commit `"Release: <collection> <YYYY-MM>"`. Refuse to commit or push if anything outside those paths is dirty in `git status --porcelain`.

### Phase 2: Non-fatal hook in `working_questions/scripts/release.py`

After step 8 in `working_questions/scripts/release.py` commits and pushes the `working_questions` release, add a non-fatal step for collections that have a museum room (`cpi`, `jobs`, `jolts`, `pce`, `gdp`, `eci`, `productivity`):

1. Check whether `../museum/scripts/sync_release.py` exists (skip cleanly if someone runs `working_questions` standalone).
2. Run `python3 ../museum/scripts/sync_release.py <collection> --period <period_month> --commit --push` (with `caffeinate` already held by `release.sh`).
3. Log stdout/stderr and timing into `work/release_handoff/<collection>-<period>.md`. If the museum sync fails (for example, because `renderer.js` changed or the museum working tree has local edits), record a warning in the handoff and keep `working_questions` at exit 0 or a non-blocking warning so a museum issue never holds back the primary briefing.

### Phase 3: Calendar-driven release scheduling

1. **Immediate (local Mac):** Write a generator that reads `working_questions` calendar data (`calendar/work/builds/*/calendar.json`) for the seven covered collections and installs macOS `launchd` agents plus `pmset schedule wake` at 8:28 AM ET on release days, firing `working_questions/scripts/release.sh <collection> <period>` at 8:30 AM. `release.sh` already wraps execution in `caffeinate -is`. Note that `gdp` and `productivity` require `--estimate` (`advance|second|third` or `preliminary|revised`) in `release.sh`, so the calendar generator must carry those labels from the schedule.
2. **Longer term (cloud):** Run `release.sh` in a scheduled GitHub Actions workflow (`ubuntu-latest` with R + `editor/.venv`), then send a `repository_dispatch` event to `museum` on success so `museum` runs `sync_release.py` in CI with Playwright + Chrome and deploys `dist/` to GitHub Pages without needing your laptop awake.

## Pitfalls to Design Around

1. **GDP estimate transitions (`advance` vs. `second`/`third`).** `curation/gdp.json` currently mounts six revision charts (`gdp-revisions-measures`, `gdp-revisions-contributions`, `gdp-estimates-by-component`, `gdp-revisions-price-nominal`, `gdp-revisions-ai-proxy`, `gdp-ai-net-revision`). In an `advance` release, those revision charts either are not built or represent a different comparison than `second`/`third` estimates. Before automating `gdp`, split `curation/gdp.json` into estimate-specific mount maps (`advance` vs. `revised`) or give `sync_release.py` a clean fallback list keyed off `edition['estimate']` / `manifest['estimate']`.
2. **Uncommitted edits in `working_questions/public/site/`.** `hang.py`, `import_gdp.py`, and `import_jobs.py` hash `../working_questions/public/site/*` directly from the working tree. Any local CSS or JS tweak left uncommitted in `working_questions` changes the renderer hash and aborts automated imports. Fix this either by having the importers read `public/site/*` from committed `HEAD` (`git -C ../working_questions show HEAD:public/site/...`) or by gating `sync_release.py` on a clean `public/site/` tree.
3. **Dirty working tree in `museum`.** If you are mid-edit on architecture or UI files in `museum` at 8:31 AM, an automated `git add`/`commit` would either fail or mix half-finished code into a release commit. Make `--commit` check `git status --porcelain` first and abort (or run in a separate clean `git worktree`) whenever unrelated files are modified.
4. **FRED and BLS workbook lag.** `scripts/history.py` (`UNRATE`, `CPIAUCNS`), `scripts/fetch_sculpture_data.py`, and the BLS Labor Share workbook (`content/lab/labor-share/data/bls-share.json` -> `labor-share-wall.json`) update anywhere from minutes to hours after the 8:30 AM agency API drop. Keep them out of the 8:31 AM critical path and refresh them in a later scheduled sweep (or alongside `working_questions`'s `month-end` run).
5. **Collection naming and cross-artifact dependencies.** Three mappings break a naive 1-to-1 loop:
   - `productivity` in `working_questions` maps to room `study` in `museum`.
   - `pce` has no room entry in `public/manifest.json`; it shares GDP's gallery using mounts `pce-1` through `pce-6` (`hang.py` now handles this explicitly).
   - `import_jobs.py` requires `../working_questions/content/lab/labor-market/data/flows.json` to match `reference_month`. Verify `release.py` keeps the `labor-market` lab update before the `museum` hook (currently step 4 runs before step 8), and only run `import_jobs.py` if `flows.json` updated cleanly.

## Verification Checklist (When Executing)

- Run `python3 scripts/sync_release.py <collection> --period <YYYY-MM>` in dry-run or non-push mode for one `hang.py` room (`cpi`), `gdp`, and `jobs`.
- Test idempotency: running `sync_release.py` a second time on the same `build_id` exits 0 with no file changes.
- Test the renderer-pin guard: temporarily alter a byte in a test copy of `public/site/style.css` and confirm `sync_release.py` fails without modifying `curation/*.json`.
- Test dirty-tree protection: with an unrelated file modified in `museum`, confirm `--commit` refuses to stage or commit.
- Run `python3 scripts/validate_release.py --source ../working_questions` and `npm run build` after any sync.
