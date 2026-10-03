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

### Follow-up (2026-10-03): vocabulary expansion by inflection (option A)
Problem: catalog 0.3.0 still approves only 2/9; remaining OOV words are inflections of listed forms and new lexemes. User rejected an adult-subtitle corpus (SUBTLEX-ESP) and chose option A: expand the 1149 derived forms by regular Spanish inflection, with the largest safe flexibility.
Decisions: conservative verb inference (only forms with unequivocal verbal endings or infinitives), no broad denominal inference (prototype: 74k forms, no extra gain); add a closed-class adverb list (muy, mas, tambien, ...) to the vocabulary, NOT to `palabrasFuncionales` (that list also drives R7/R8 similarity); keep the 1149 base list versioned so the expansion is reproducible; R3 `umbral` 5 (prototype: expansion + N=4 -> 7/9, N=5 -> 8/9, remaining reject is R2 legibility; expansion alone N=2 -> 3/9).
- [x] T4 Expansion script in `bench/` + unit tests + versioned base list (route: delegated writer; trigger: 2+ non-trivial files). Commit `912738f`.
- [x] T5 Catalog 0.4.0: expanded vocabulary, R3 `umbral: 5`; default-catalog tests; probar table on the 9 items (same writer). Commit `35ed966`.
- [x] T6 ADR-0026, derivacion-de-vocabulario.md, calibracion-umbrales.md, README, GUIA-DE-USO, INTEGRACION-MATHE (same writer). Commit: see git log (`docs: record R3 vocabulary expansion decision`).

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

### Follow-up verification (T4-T6, 2026-10-03)
- Base list: `catalogos/derivacion/vocabulario-base-nivel-6.json` (1149 forms, equal to `niveles[0].vocabulario` of 0.3.0; verified against `git show HEAD`). Nothing in tests or loaders assumed `catalogos/` holds only catalogs.
- RED (T4): `node --test dist/test/bench/vocabulario-expandir.test.js` with a stub module: every test failed with `Error: pendiente`. RED (T5): default-catalog version/umbral test and "catalog vocabulary equals expansion of the base" failed (2 fail, 43 pass) before regenerating the catalog.
- GREEN: `npm run typecheck` clean; `npm test` 531 pass / 0 fail at T5.
- Counts: base 1149, nominal +2743, verbal +8142, closed-class +34 (49 listed, 15 already in base), total 12068. The prototype (20007 forms) generated about 8000 junk paradigms by matching every verb ending, not only the unequivocal one; the writer restricts candidates to the qualifying ending.
- Catalog 0.4.0: 184 KB (was 24 KB), `GET /reglas` 157 KB, startup to `/salud` about 52 ms, `POST /catalogo/verificar` valid with warnings only (`regla-no-bloqueante` R6, `umbral-permisivo` R3).
- 9 MathE items, catalog 0.4.0 (`npm run probar`): q29-q36 approved (R3 warnings of 0 to 5 words), q37 rejected by R2 legibility 63.34 < 70.
- R3 umbral vs approvals with the expanded vocabulary: N=2 3/9, N=3 4/9, N=4 7/9, N=5 8/9, N=6 8/9 (matches the prototype).
- Not measured: R3 recall on constructed negatives (`datos/` unavailable, `npm run evaluar` not run). Possible overfitting to the 9-item batch.
- Also changed: OpenAPI example in `src/http/rutas/especificacion.ts` (tolerance 5), GUIA-DE-USO example ("voz firme", verified with `probar`).

- Native review: whole branch (23 files, 3038 lines) refused with `lens_context_budget_exceeded` (generated catalog data). Reviewed as two slices in temporary worktrees, consent granted for each: master..530dcb2 (R3 bands) approved with no findings (lineage review-fbaa9679dcfb06f3); 530dcb2..912738f (expansion script) approved with 3 non-blocking findings (lineage review-750f1c1c7a6df4d1). Catalog data commit `35ed966` not natively reviewable; covered by the test that the catalog vocabulary equals the expansion of the base. Docs commit `159e2f9` passive.
- Follow-ups from review (non-blocking): R3-001 `bench/expandir-vocabulario.ts:17-18` a positional base path at index 0 is ignored when `--catalogo` is absent (confirmed: falls back to the default base); R3-002 `formatearLista` edge cases (empty list, word wider than the line); R3-003 `unirRaiz` `-cer/-cir` verbs get c->z (conoza) instead of the real zc alternation (conozca); harmless overgeneration.

## Next step
Push / PR / merge to `master` is a user decision (delivery strategy `single-pr`; the branch holds about 12k generated vocabulary lines as data in `catalogos/vak-primaria.json`, authored code is small). Then restart MVI and the backend (1h catalog cache) and re-validate #29-#37 plus a new smoke generation.
