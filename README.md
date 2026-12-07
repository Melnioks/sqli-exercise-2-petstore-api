# Exercise 2 · Data Handling in APIs

[![Petstore API tests](https://github.com/Melnioks/sqli-exercise-2-petstore-api/actions/workflows/petstore-api.yml/badge.svg?branch=main)](https://github.com/Melnioks/sqli-exercise-2-petstore-api/actions/workflows/petstore-api.yml)

## Run locally

Use Node.js 24.

```sh
npm ci
npm test
npm run report
```

Playwright Test uses its HTTP request context against the public Swagger Petstore v2. The suite needs an internet connection and runs without a browser. [Swagger Petstore v2 contract](https://petstore.swagger.io/v2/swagger.json) · [Playwright API testing](https://playwright.dev/docs/api-testing)

## Required coverage

| Requirement | Source | Test or artifact |
|---|---|---|
| Create a user and read it by name | SQLI Exercise 2, pp. 2–3, and Swagger v2 | **Creates and reads a unique user** expects POST and GET to return 200 and compares every submitted field. |
| Use unique test data and clean up | Implementation brief and Swagger v2 DELETE operation | The test generates a synthetic UUID-based username. After a successful POST, `finally` attempts DELETE for that username and expects 200. If both checks fail, the test preserves the main error and reports the cleanup error separately. |
| Project sold pets to `{id, name}` and count by name | SQLI Exercise 2, Swagger v2 and implementation brief | **Projects sold pets and counts them by name** checks exact pairs and counts on fixed data and compares live counts to the GET response. |
| Include an independent negative case | SQLI Exercise 2 and Swagger v2 | **Returns 404 for a unique user that was never created** uses a fresh UUID-based username. |
| Run three tests in CI and publish an HTML report | SQLI Exercise 2 and implementation brief | [GitHub Actions workflow](.github/workflows/petstore-api.yml), lockfile and report. |
| Demonstrate test sensitivity and describe how to stabilize the suite | SQLI Exercise 2 and implementation brief | The mutation log and restored test run are listed below. The stability recommendation follows the coverage table. |

Swagger v2 specifies 200 for both successful GET operations and 404 for an absent user. The public demo returned 200 for POST and DELETE in the verified run. The v2 document gives no explicit success code for those two operations. [Swagger Petstore v2 contract](https://petstore.swagger.io/v2/swagger.json)

The fixed array covers empty and whitespace-only strings, a missing name, null, a number, a one-character name and repeated names. It also checks that case and surrounding spaces are preserved, an available pet is excluded and a wide ID keeps its digits. The live step checks HTTP 200, a JSON array, the status of each row and the projected total. It independently groups the valid names in that same response and checks for missing or unexpected names and incorrect counts.

`src/petstore.js` handles HTTP calls. `src/sold-pets.js` parses, projects and counts data without performing I/O. A sold row needs an integer ID and a string name with at least one non-whitespace character to form a pair. Trimming determines whether the name is usable. The projection preserves each accepted name exactly, including case and surrounding whitespace. The report counts rows excluded for unusable IDs or names and gives separate counts for blank names and missing or non-string names. A usable name with an unusable ID still contributes to the expected live count, so dropping that row causes a mismatch. IDs wider than JavaScript's safe integer range are written as exact decimal strings to preserve their digits. The live test accepts an empty list and places no expectations on specific names, IDs or dataset size.

## Recommended approach to stability

For a deterministic suite, run a dedicated Petstore instance in CI and reset it to a versioned seed before each run. Keep the public endpoint as a separate availability check, since other users can change its data and the service can reset independently of our synthetic inputs.

## Reports and CI

- Open the HTML report at `playwright-report/index.html` with `npm run report`. GitHub Actions uploads the report when it exists, including after a test failure.
- Find the local sold-pet result at `test-results/**/sold-pets-<UTC timestamp>.json`. Its contents are the projected pairs from that run. Use `new PetNameCounts(pairs).countByName()` to reproduce the grouped counts from those pairs.
- The HTML contains test results, named checks and aggregate diagnostics. The report omits automatic HTTP steps because their URLs include generated usernames. Tracing is disabled and the local projection stays outside the uploaded directory.
- CI runs on pushes to `main` and on manual dispatch. The limits are 8 seconds per HTTP request, 30 seconds per test, 75 seconds for Playwright and 5 minutes for the job. The suite uses one worker and zero retries.

## Verification

The bundled local run started on 7 December 2026 at 21:27:40 UTC and used Node.js 24.23.0. `npm ci` succeeded and all three tests passed against the public Petstore. The live response produced 294 pairs across 17 names. Seven IDs needed decimal strings and zero rows were excluded.

The expanded name checks passed in a full local run on 8 December 2026 CET. The report at `evidence/pet-name-validation/index.html` records 398 pairs across 22 names and zero blank names in that response.

The mutation check in `evidence/mutation-check.txt` used the original fixed array and swapped `Milo` and `Luna` in the count map. The total stayed at 3 and the exact per-name assertion failed before the HTTP step. The full live run passed after the original source was restored.

The bundled HTML uses the report filter. A separate local failure probe confirmed that the filter keeps named checks and removes automatic HTTP steps.

`actionlint` validated the workflow locally. The badge displays the GitHub Actions status for `main`.
