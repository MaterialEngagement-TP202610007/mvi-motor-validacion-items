# Feature: OpenAPI + Swagger UI for MVI

## Objective
Expose the HTTP contract of MVI as an OpenAPI 3 document and an interactive Swagger UI on the service port, so the MathE backend agent can explore and try the API.

## Problem / Why
No Swagger/OpenAPI exists (verified: no `swagger`/`openapi` matches in the repo). The contract lives only in README prose, which is harder for the backend integrator to consume.

## Scope
- `GET /openapi.json`: public, hand-written OpenAPI 3.x document covering every route (`/salud`, `/reglas`, `/validar`, `/catalogo/verificar`, `/banco/verificar`, plus the two new routes), bearer auth scheme, error envelope.
- `GET /docs`: public HTML page rendering Swagger UI against `/openapi.json`, with "Authorize" for `Bearer <MVI_TOKEN>`.
- ADR + README/GUIA-DE-USO updates.

## Constraints
- Zero production dependencies, `typescript` only devDependency (`test/proyecto.test.ts`): Swagger UI assets load in the browser from a pinned CDN version (cdn.jsdelivr.net `swagger-ui-dist`), never from npm.
- No `JSON.parse` in `src/`; spec is a TS constant.
- Layering: `src/http/` may import core only via `src/nucleo/index.js`.
- Spanish without accents in code/docs; strict TS flags.
- Pipeline order (ADR-0015) unchanged; new routes are `autenticada: false`.

## Decisions
- Same port as the service (no second listener): simpler deploy on Render, one `PORT`.
- Public docs: the spec carries no secrets; protected endpoints still require the token when invoked from the UI.
- CDN instead of vendoring swagger-ui-dist: keeps the repo and zero-dependency invariant; tradeoff is that `/docs` needs browser internet access.
- Delivery strategy: `single-pr` (small feature; forecast ~600 authored lines, mostly the spec).

## TDD
- Mode: strict (source: user global CLAUDE.md "Strict TDD Mode: enabled").
- Runner: `npm test` (build + `node --test "dist/test/**/*.test.js"`); focused: `npm run build && node --test dist/test/http/<file>.test.js`.

## Tasks
- [x] T1 HTTP layer supports non-JSON responses + `GET /openapi.json` + `GET /docs`, with a drift test asserting every registered route appears in the spec (route: delegated writer; trigger: 2+ non-trivial files).
- [x] T2 ADR-0024 + README (contract section, ADR list) + GUIA-DE-USO mention (route: delegated writer, same worker).

## Acceptance criteria
- `npm run typecheck` and `npm test` pass.
- `curl localhost:$PORT/openapi.json` returns valid OpenAPI JSON without token; `curl localhost:$PORT/docs` returns HTML without token.
- Every route in `crearServidor` is documented in the spec (test-enforced).
- Zero-dependency and layering tests still pass.

## Progress / Evidence
- Branch `feat/openapi-swagger` created from `master` @ 6630ebb.
- T1 done, commit 6b64681 `feat(http): serve OpenAPI spec and Swagger UI`. Route: delegated writer. swagger-ui-dist pinned 5.33.1 (npm latest at the time). Spec: `src/http/rutas/especificacion.ts`; routes table: `src/http/rutas/indice.ts` (`crearRutas`); response model: `RespuestaTexto` in `enrutador.ts`; `node:crypto` minimal declaration in `tipos/node.d.ts`.
- RED observed: `npm run build` failed (TS2307 missing `rutas/indice.js` and `rutas/docs.js`) before implementation; GREEN afterwards.
- Evidence: `npm run typecheck` clean; `npm test` 494 pass / 0 fail; smoke on PORT=3998: `/openapi.json` 200 JSON, `/docs` 200 text/html with CSP (script hash sha256), `/reglas` 401 without token.
- T2 done: ADR-0024, README (auth note, contract section, run section, ADR list), GUIA-DE-USO mention (commit: see git log, `docs: document OpenAPI and Swagger UI endpoints`).
- Parent check: `npm test` 494/494 re-run; Swagger UI rendered in real browser (Playwright) under CSP, only favicon 404.
- Native review: high risk (process_boundary in tipos/node.d.ts), consent granted, 4 lenses, approved and acknowledged (lineage review-1111177c05cd9f17). Non-blocking follow-ups: no SRI on CDN assets, hardcoded spec version duplicated with package.json, error schemas not test-covered, CDN dependency for /docs.
- Delivery: single-pr; nothing pushed.

## Next step
Push / PR / merge to master: user decision. Optional follow-up: SRI hashes for CDN assets.
