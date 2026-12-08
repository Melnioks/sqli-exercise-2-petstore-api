import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { expect, test } from '@playwright/test';
import { createUser, deleteUser, findSoldPets, getUser } from '../src/petstore.js';
import { parseSoldPetsJson, PetNameCounts, soldPetPairs } from '../src/sold-pets.js';

function expectedSoldPets(body) {
  let rows;
  try {
    // Read every integer ID from the wire independently of the projection parser.
    rows = JSON.parse(body, (key, value, { source } = {}) => (
      key === 'id' && typeof value === 'number' && /^-?\d+$/.test(source)
        ? BigInt(source)
        : value
    ));
  } catch {
    throw new Error('Sold-pets response must be valid JSON');
  }
  if (!Array.isArray(rows)) throw new Error('Sold-pets response must be an array');

  const pairs = [];
  let blankNames = 0;
  let missingIds = 0;
  for (const [index, pet] of rows.entries()) {
    const row = `Sold-pet row ${index + 1}`;
    if (pet?.status !== 'sold') throw new Error(`${row} must have sold status`);
    if (typeof pet.name !== 'string') throw new Error(`${row} must have a string name`);

    const hasId = Object.hasOwn(pet, 'id');
    const { id, name } = pet;
    if (hasId && (typeof id !== 'bigint' || id < -9223372036854775808n || id > 9223372036854775807n)) {
      throw new Error(`${row} must have a signed int64 ID when present`);
    }

    const blankName = name.trim().length === 0;
    if (blankName) blankNames++;
    if (!hasId) missingIds++;
    if (blankName || !hasId) continue;

    const safeId = id >= Number.MIN_SAFE_INTEGER && id <= Number.MAX_SAFE_INTEGER;
    pairs.push({ id: safeId ? Number(id) : id.toString(10), name });
  }

  return { pairs, rawCount: rows.length, blankNames, missingIds };
}

function verifySoldPets(body) {
  const { pairs: expectedPairs, ...stats } = expectedSoldPets(body);
  const pairs = soldPetPairs(parseSoldPetsJson(body));
  const counts = new PetNameCounts(pairs).countByName();
  const groups = Object.groupBy(expectedPairs, ({ name }) => name);
  const expectedCounts = Object.fromEntries(
    Object.entries(groups).map(([name, rows]) => [name, rows.length]),
  );

  expect(pairs.length, 'Processed sold-pet row count').toBe(expectedPairs.length);
  const firstMismatch = pairs.findIndex((pair, index) => !isDeepStrictEqual(pair, expectedPairs[index]));
  expect(firstMismatch, 'First mismatched id/name pair index (zero-based)').toBe(-1);
  expect(Object.keys(counts).length, 'Distinct sold-pet name count').toBe(Object.keys(expectedCounts).length);
  expect(isDeepStrictEqual(counts, expectedCounts), 'Exact sold-pet counts by name').toBe(true);

  return { pairs, counts, ...stats };
}

test('creates and reads a unique user', async ({ request }) => {
  const username = `qa-${randomUUID()}`;
  const user = {
    username,
    firstName: 'Synthetic',
    lastName: 'Tester',
    email: `${username}@example.invalid`,
    userStatus: 0,
  };
  let created = false;
  let mainFailed = false;

  try {
    await test.step('POST /user returns 200', async () => {
      const response = await createUser(request, user);
      expect(response.status(), 'Create user HTTP status').toBe(200);
      created = true;
    });

    await test.step('GET /user/{username} returns 200 and the submitted fields', async () => {
      const response = await getUser(request, username);
      expect(response.status(), 'Read user HTTP status').toBe(200);
      const stored = await response.json().catch(() => {
        throw new Error('User response could not be read as JSON');
      });
      const differences = Object.keys(user).filter(field => stored?.[field] !== user[field]);
      expect(differences, 'Submitted fields with different or missing values').toEqual([]);
    });
  } catch (error) {
    mainFailed = true;
    throw error;
  } finally {
    if (created) {
      try {
        await test.step('Cleanup: DELETE the created user and expect 200', async () => {
          const response = await deleteUser(request, username);
          expect(response.status(), 'Cleanup HTTP status').toBe(200);
        });
      } catch (error) {
        if (!mainFailed) throw error;
        console.error('Cleanup failed after the main check failed:', error.message);
      }
    }
  }
});

test('projects sold pets and counts them by name', async ({ request }, testInfo) => {
  await test.step('Synthetic data: verify integrity and validation boundaries', () => {
    const result = verifySoldPets(String.raw`[
      { "id": 1, "name": "", "status": "sold" },
      { "id": 2, "name": "   ", "status": "sold" },
      { "id": 3, "name": "\t\n", "status": "sold" },
      { "name": "No ID", "status": "sold" },
      { "name": "", "status": "sold" },
      { "id": -9223372036854775808, "name": "A", "status": "sold" },
      { "id": 8, "name": "Milo", "status": "sold" },
      { "id": 9, "name": "Milo", "status": "sold" },
      { "id": 9223372036854775807, "name": " Milo ", "status": "sold" },
      { "id": 9223372036854775806, "name": "milo", "status": "sold" }
    ]`);
    expect(result.pairs).toEqual([
      { id: '-9223372036854775808', name: 'A' },
      { id: 8, name: 'Milo' },
      { id: 9, name: 'Milo' },
      { id: '9223372036854775807', name: ' Milo ' },
      { id: '9223372036854775806', name: 'milo' },
    ]);
    expect(result.counts).toEqual({ A: 1, Milo: 2, ' Milo ': 1, milo: 1 });
    expect(result).toMatchObject({ rawCount: 10, blankNames: 4, missingIds: 2 });

    const empty = verifySoldPets('[]');
    expect(empty).toEqual({ pairs: [], counts: {}, rawCount: 0, blankNames: 0, missingIds: 0 });

    const invalidResponses = [
      ['[', 'must be valid JSON'],
      ['{}', 'must be an array'],
      ['[{"id": 1, "status": "sold"}]', 'must have a string name'],
      ['[{"name": null, "status": "sold"}]', 'must have a string name'],
      ['[{"id": null, "name": "", "status": "sold"}]', 'must have a signed int64 ID'],
      ['[{"id": "1", "name": "A", "status": "sold"}]', 'must have a signed int64 ID'],
      ['[{"id": 9007199254740991.1, "name": "A", "status": "sold"}]', 'must have a signed int64 ID'],
      ['[{"id": 9223372036854775808, "name": "A", "status": "sold"}]', 'must have a signed int64 ID'],
      ['[{"name": "A", "status": "available"}]', 'must have sold status'],
    ];
    for (const [body, reason] of invalidResponses) {
      expect(() => verifySoldPets(body)).toThrow(reason);
    }
  });

  await test.step('Live API: verify every sold-pet pair and name count', async () => {
    const response = await findSoldPets(request);
    expect(response.status(), 'Find sold pets HTTP status').toBe(200);
    const { pairs, counts, rawCount, blankNames, missingIds } = verifySoldPets(await response.text());

    testInfo.annotations.push({
      type: 'Live sold-pet result',
      description: `${rawCount} source rows, ${pairs.length} processed, ${rawCount - pairs.length} excluded `
        + `(${blankNames} blank names, ${missingIds} missing IDs; reasons can overlap), `
        + `${Object.keys(counts).length} distinct names`,
    });

    const timestamp = new Date().toISOString().replaceAll(':', '-');
    for (const [name, data] of Object.entries({ 'sold-pets': pairs, 'pet-name-counts': counts })) {
      const body = JSON.stringify(data, null, 2) + '\n';
      await writeFile(testInfo.outputPath(`${name}-${timestamp}.json`), body);
      await testInfo.attach(`${name}.json`, { body, contentType: 'application/json' });
    }
  });
});

test('returns 404 for a unique user that was never created', async ({ request }) => {
  const response = await getUser(request, `missing-${randomUUID()}`);
  expect(response.status(), 'Missing user HTTP status').toBe(404);
  const contentType = response.headers()['content-type'] ?? '';
  expect(/^application\/json(?:\s*;|$)/i.test(contentType), 'Missing-user response is application/json').toBe(true);
  const errorBody = await response.json().catch(() => {
    throw new Error('Missing-user response must be valid JSON');
  });
  expect(typeof errorBody?.message === 'string' && errorBody.message.trim().length > 0,
    'Missing-user response contains a non-empty error message').toBe(true);
});
