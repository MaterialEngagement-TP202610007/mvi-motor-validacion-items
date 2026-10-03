# Feature: R3 two-band tolerance

## Objective
Let R3 (`vocabulario-nivel`) report 1..N out-of-vocabulary (OOV) distinct words as `advertencia` (item stays approved) and block only above N, like R4. Catalog default N = 2.

## Problem / Why
The MathE backend integration got 9/9 independent generated items rejected only by R3 (`umbral: 0`, blocking): 2-6 OOV words per item, mostly inflections of listed forms and common words missing from the 1149-form list derived from 44 items.

## Scope
- Rule, verifier message, bench metrics, catalog 0.3.0, tests, ADR-0025, docs.
- `descripcion` and `fuente` of R3 untouched. `umbral: 0` keeps legacy behavior.

## Constraints
- Zero production dependencies; Spanish without accents in code/docs; strict TS; ADR for the decision (CLAUDE.md).
- No push; `master` auto-deploys on Render.

## Decisions
- Two bands, reuse of the R4 pattern; N lives in the catalog `umbral`.
- N = 2 chosen from the measured table (below); single number, easy to retune.
- Delivery strategy: `single-pr` (small, ~300 authored lines).

## TDD
- Mode: strict (source: user global CLAUDE.md). Runner: `npm test`; focused: `npm run build && node --test dist/test/<path>.test.js`.

## Tasks
- [x] T1 Rule + verifier message + bench metrics + tests (route: single writer; trigger: 2+ non-trivial files). Commit `b457113`.
- [x] T2 Catalog 0.3.0 with R3 `umbral: 2` + default-catalog test. Commit `91dce7a`.
- [x] T3 ADR-0025, calibration doc, README, GUIA-DE-USO, INTEGRACION-MATHE, OpenAPI example, this document. Commit: see git log (`docs: record R3 two-band tolerance decision`).

## Evidence (batch of 9 MathE items, 2026-10-02, catalog 0.2.0 rejected all by R3 only)
| R3 umbral | approved |
|---|---|
| 0 | 0/9 |
| 1 | 0/9 |
| 2 | 2/9 |
| 3 | 3/9 |
| 4 | 3/9 |

## Progress / Verification
- RED observed before each behavior: rule tests (band, limit, above band) failed with `[false, 2, 2, "bloqueante"]` vs expected advertencia; bench metrics and verifier message tests failed against the old code; motor test failed against the old rule; default-catalog tests failed until the catalog changed.
- `npm test`: 500 pass / 0 fail at each commit.
- `npm run probar` on the 9 items with `catalogos/vak-primaria.json` (0.3.0): 2 approved, 7 rejected; the approved items (q32, q33) show `ADVIERTE vocabulario-nivel: medido 2, umbral 2`.

## Next step
Push / PR / merge to `master` is a user decision. Then restart MVI and the backend (1h catalog cache) and re-validate #29-#37 plus a new smoke generation.
