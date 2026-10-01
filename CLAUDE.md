# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`mvi`: HTTP service that validates items of VAK (visual/auditory/kinesthetic) learning-style questionnaires in Spanish. Each item is checked against nine literature-backed construction rules plus one instrument-design check (`composicion-dimensiones`); a separate endpoint analyzes positional distribution of dimensions over a whole bank. Items have no correct answer — every option is an equally valid preference, so there is no key/distractor logic anywhere.

`README.md` is the authoritative spec (API contract, env vars, calibration, known limitations). `docs/GUIA-DE-USO.md` is the integrator guide. `docs/adr/` records every implementation decision; `docs/metodo/` records how catalog values were calibrated.

## Commands

Node >= 22 (`.node-version`). TypeScript compiles everything (`src`, `test`, `bench`, `tipos`) into `dist/`; tests and scripts run from `dist/`, so **always build first**.

```
npm ci
npm run build            # tsc -> dist/
npm run typecheck        # tsc --noEmit
npm test                 # build + node --test "dist/test/**/*.test.js"

# single test file / single test (after npm run build)
node --test dist/test/nucleo/reglas/redaccion-positiva.test.js
node --test --test-name-pattern="concordancia" dist/test/nucleo/reglas/redaccion-positiva.test.js

# run locally (MVI_TOKEN is mandatory)
MVI_TOKEN=token-local-de-prueba-0123456789abcdef PORT=3000 node dist/src/main.js

# bench scripts (need build; data lives in gitignored datos/)
npm run probar -- datos/items.json [--todas] [--catalogo ruta.json]   # which rules fire, no server
npm run evaluar -- --catalogo catalogos/vak-primaria.json             # labeled-set metrics + threshold sweep
npm run latencia -- --catalogo <catalogo> --items datos/items-aprobados.json
```

Other env vars: `MVI_CATALOGO` (default `catalogos/vak-primaria.json`), `MVI_LIMITE_CUERPO_BYTES` (default 1 MiB). Invalid values or a catalog with errors abort startup.

## Hard constraints (enforced by tests)

- **Zero production dependencies; `typescript` is the only devDependency** (`test/proyecto.test.ts`). No `@types/node`: `tsconfig` sets `types: []` and Node APIs are hand-declared in `tipos/node.d.ts`. Using a new Node API means adding its minimal declaration there (ADR-0001).
- Tests use only `node:test` and `node:assert/strict`.
- JSON parsing is hand-written (`src/nucleo/json.ts`, rejects duplicate keys, reports line/column); `src/` never uses `JSON.parse` (only `bench/` does). Tokenizer, syllable counter, similarity, schema validation, routing, body parsing and token comparison are all hand-written.
- **Layering** (`test/arquitectura.test.ts`): `src/nucleo/` must never import `node:http` or anything under `/http/`; code outside the core may import the core only through `src/nucleo/index.js`.
- `test/despliegue.test.ts` checks `render.yaml` invariants (start with `node dist/src/main.js`, not `npm`, so SIGTERM reaches the process for graceful shutdown).

## Architecture

```
src/main.ts         env parsing, catalog load, server start, SIGTERM/SIGINT graceful shutdown
src/http/           node:http server, exact route table, auth (constant-time token compare), body reading, error envelope
src/nucleo/         pure domain core: no I/O except reading the catalog file
bench/              evaluation & calibration tooling (not shipped behavior)
catalogos/          the active catalog JSON (all calibration lives here, not in code)
```

Request pipeline order (ADR-0015): resolve route (404/405) → auth (401) → read/parse body (413/415/400) → handler. Handlers in `src/http/rutas/` are thin wrappers over core functions.

### Catalog: raw vs verified (ADR-0003)

`catalogo/esquema.ts` turns JSON into a `CatalogoCrudo` (structure only, accumulates all errors with exact paths, rejects unknown fields). `catalogo/verificador.ts` performs static content analysis — missing/duplicate rule ids, unreachable thresholds (derived analytically per rule, ADR-0005), contradictory ranges, `PENDIENTE` placeholders (ADR-0004), neutralizable rules as warnings — and only then yields a typed `Catalogo`. The engine accepts only `Catalogo`, so the compiler prevents evaluating against an unverified catalog. The same verification runs at startup, in `POST /catalogo/verificar`, and when a request ships its own `catalogo`.

Asymmetry (ADR-0013): unknown fields in **item input** are ignored and returned as `avisos`; unknown fields in a **catalog** are errors.

### Rules

- Each rule in `src/nucleo/reglas/` exports a `Regla { id, medir(itemPreparado, contexto): Medicion }` (ADR-0009). `Medicion` carries `dispara`, `valorMedido`, `umbral`, `severidad`, `mensaje`, and optional `evaluada: false` when the rule cannot apply (e.g. text too short for readability).
- `reglas/index.ts` holds the ordered `REGLAS` array; rule ids live in `IDS_REGLAS`/`IDS_COMPROBACION` in `tipos.ts`. `porRegla` in responses always contains every id. Adding a rule touches ids, the registry, `catalogo/verificador.ts` (typed params + reachability), `descripcion.ts`, the catalog JSON and the test fixtures.
- `motor.ts`: `validarLote` = input validation → `medirLote` (per-rule measurements) → results + summary. `medirLote` is also what `bench/` evaluation uses directly, bypassing HTTP.
- `independencia-banco` (R8) compares each item against the bank **and only earlier items in the batch** (ADR-0012): results are order-dependent by design.
- Rules compare the **rounded** reported value against the threshold (4 decimals; 2 for `legibilidad-nivel`).
- Text normalization keeps Spanish accents (NFC + `toLocaleLowerCase("es")`, ADR-0006); a word without its accent is a different form. No lemmatization.
- Every claim about Spanish (syllabification, function-word lists, negative concord, readability formula) carries a citation in `src/nucleo/fundamentos.ts`; rules carry their literature source in the catalog. Keep these sources when changing linguistic behavior.

## Conventions

- Code, identifiers, comments, docs, ADRs and error messages are in **Spanish without accents/ñ in source** (e.g. `validacion`, `espanol`). Match this.
- Strict TS: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` (use `import type`), NodeNext ESM with explicit `.js` import suffixes.
- Tests mirror `src/` under `test/`; shared helpers in `test/apoyo/` (`rutaRepo()` resolves paths from `dist/test/...` back to repo root); fixture catalogs in `test/fixtures/` (`catalogo-prueba.json` is the default test catalog).
- A new implementation decision gets a new ADR in `docs/adr/` (Contexto / Decision / Alternativas descartadas / Consecuencias) and a link in the README list.
- Changing calibration: edit the catalog, verify it, sweep thresholds with `npm run evaluar`, bump `version` (echoed in every response), commit.
- `datos/`, `evaluacion/resultados/`, and spreadsheet/CSV files are gitignored instrument data — never commit them.
