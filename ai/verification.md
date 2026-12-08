# Verification evidence

## 1. Bon-Bon and the Petstore validator

[Decision](README.md#1-bon-bon-and-the-petstore-validator) · [Original messages](transcript.md#1-bon-bon-and-the-petstore-validator)

The original conversation raised a hypothetical risk. A later offline experiment on 8 December 2026 tested that risk in disposable copies of Exercise 2. The [independent expectation](https://github.com/Melnioks/sqli-exercise-2-petstore-api/blob/31b7b162808b5a4eb89f255efa1807e6d1debbf6/tests/petstore.spec.js#L8) already existed in the tested revision. The shared validator and the injected fault were temporary changes in the experiment. [Source revision](https://github.com/Melnioks/sqli-exercise-2-petstore-api/commit/31b7b162808b5a4eb89f255efa1807e6d1debbf6)

Each run exercised the existing sold-pets scenario with a single HTTP GET to a local server. The five synthetic records had IDs 1 through 5 and status `sold`. The expected counts were `Барсик × 3`, `Мурка × 1` and `Бон-Бон × 1` (Bon-Bon).

| Run | Expected rows | Actual rows | Playwright result |
| --- | ---: | ---: | --- |
| Original code and independent check | 5 | 5 | Pass |
| Faulty rule shared by the projection and the test | 4 | 4 | Pass, despite the missing pet |
| Same faulty projection with the original independent check | 5 | 4 | Fail on the row count |
| Original projection restored | 5 | 5 | Pass |

The local server returned all five pets on every run. Both faulty versions of the code kept the same four pets. Only the calculation of the expected result changed between those runs. The [row-count assertion](https://github.com/Melnioks/sqli-exercise-2-petstore-api/blob/31b7b162808b5a4eb89f255efa1807e6d1debbf6/tests/petstore.spec.js#L57) reported the following error.

```text
Error: Processed sold-pet row count
Expected: 5
Received: 4
```

<details>
<summary><strong>Reproduce the four runs locally</strong></summary>

Use a disposable checkout of `31b7b162808b5a4eb89f255efa1807e6d1debbf6` with its locked dependencies. The replay used Node.js 24.23.0 and Playwright 1.65.2.

1. Start this fixture in a separate terminal. It serves only the sold-pets route on loopback.

```sh
node --input-type=module <<'JS'
import { createServer } from 'node:http';

const names = ['Барсик', 'Барсик', 'Барсик', 'Мурка', 'Бон-Бон'];
const rows = names.map((name, index) => ({ id: index + 1, name, status: 'sold' }));
createServer((req, res) => {
  if (req.method !== 'GET' || req.url !== '/v2/pet/findByStatus?status=sold') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(rows));
}).listen(18703, '127.0.0.1');
JS
```

2. In the disposable copy, set `use.baseURL` in `playwright.config.js` to `http://127.0.0.1:18703/v2/`. Run this command for each row of the table, starting with the original source and test.

```sh
./node_modules/.bin/playwright test tests/petstore.spec.js --grep 'projects sold pets and counts them by name' --workers=1 --retries=0
```

3. For the shared-rule run, add this deliberately faulty helper to [src/sold-pets.js](https://github.com/Melnioks/sqli-exercise-2-petstore-api/blob/31b7b162808b5a4eb89f255efa1807e6d1debbf6/src/sold-pets.js#L17).

```js
export function isValidSoldPet(pet) {
  return !(typeof pet?.name === 'string' && pet.name.includes('-'));
}
```

   Add `if (!isValidSoldPet(pet)) continue;` at the start of the loop in `soldPetPairs`. Import the helper from `../src/sold-pets.js` in the test. In `expectedSoldPets`, replace the [exclusion condition](https://github.com/Melnioks/sqli-exercise-2-petstore-api/blob/31b7b162808b5a4eb89f255efa1807e6d1debbf6/tests/petstore.spec.js#L39) with `if (blankName || !hasId || !isValidSoldPet(pet)) continue;`. Run the command again.

4. Restore only the original test file and repeat the run, keeping the faulty projection. Finally restore the original projection and run once more. Stop the local server.

</details>

The separate [GitHub Actions run for this revision](https://github.com/Melnioks/sqli-exercise-2-petstore-api/actions/runs/47953077791) passed all three API tests. The four results above came from the local experiment.

## 2. Choosing the right Wikipedia article

[Decision](README.md#2-choosing-the-right-wikipedia-article) · [Shared web review](transcript.md#shared-web-review) · [Original messages](transcript.md#2-choosing-the-right-wikipedia-article)

A local search page placed `Automation_(video_game)` before the intended article, `Automation`. The original selector clicked the game link. The revised selector matched the exact destination origin and path. Five temporary link checks passed, covering plain and encoded redirects, both query parameter names, an absolute redirect and a direct link with a query and fragment. The standard mock scenario also passed.

[Original selector](https://github.com/Melnioks/playwright-web-01/blob/c0a539d43914703853eb7ccd47adedc281fbb7ee/tests/web-01-page.ts#L77) · [Revised selector](https://github.com/Melnioks/playwright-web-01/blob/5bfcf34269ba7eab8a8200e94be57fc51b36096f/tests/web-01-page.ts#L90) · [Search fixture](https://github.com/Melnioks/playwright-web-01/blob/5bfcf34269ba7eab8a8200e94be57fc51b36096f/tests/local-search.ts#L54)

## 3. Mock data and manual CAPTCHA

[Decision](README.md#3-mock-data-and-manual-captcha) · [Shared web review](transcript.md#shared-web-review) · [Original messages](transcript.md#3-mock-data-and-manual-captcha)

The web test ran with mock data and manual CAPTCHA handling enabled together. A simulated challenge cleared after 6.2 seconds and the same test completed with a PNG attachment. Disabling manual completion produced the expected immediate failure. A separate timeout check used a shortened wait in a disposable copy. These checks used simulated pages.

[Configuration](https://github.com/Melnioks/playwright-web-01/blob/5bfcf34269ba7eab8a8200e94be57fc51b36096f/playwright.config.ts#L4) · [Challenge handling](https://github.com/Melnioks/playwright-web-01/blob/5bfcf34269ba7eab8a8200e94be57fc51b36096f/tests/web-01-page.ts#L40) · [Reviewed changes](https://github.com/Melnioks/playwright-web-01/commit/d694b8076321d9177062fc1a53659ed363f1583c)

[Back to the note](README.md) · [Original conversations](transcript.md)
