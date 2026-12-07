import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createUser, deleteUser, findSoldPets, getUser } from '../src/petstore.js';
import { parseSoldPetsJson, PetNameCounts, soldPetPairs } from '../src/sold-pets.js';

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
  await test.step('Synthetic data: verify exact pairs and counts by name', () => {
    const records = parseSoldPetsJson(`[
      { "id": 1, "name": "Milo", "status": "sold" },
      { "id": 2, "name": "Milo", "status": "sold" },
      { "id": 9223372036854775807, "name": "Luna", "status": "sold" },
      { "id": 4, "name": "Milo", "status": "available" },
      { "id": 5, "name": null, "status": "sold" }
    ]`);
    const pairs = soldPetPairs(records);
    expect(pairs).toEqual([
      { id: 1, name: 'Milo' },
      { id: 2, name: 'Milo' },
      { id: '9223372036854775807', name: 'Luna' },
    ]);

    const counts = new PetNameCounts(pairs).countByName();
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0), 'Synthetic total').toBe(3);
    expect(counts, 'Exact synthetic counts by name').toEqual({ Milo: 2, Luna: 1 });
  });

  await test.step('Live API: verify sold-pet response and counts by name', async () => {
    const response = await findSoldPets(request);
    expect(response.status(), 'Find sold pets HTTP status').toBe(200);
    const records = parseSoldPetsJson(await response.text());
    expect(Array.isArray(records), 'Sold-pets response is an array').toBe(true);

    const unexpectedStatuses = records.filter(pet => pet?.status !== 'sold').length;
    expect(unexpectedStatuses, 'Rows without the requested sold status').toBe(0);

    const pairs = soldPetPairs(records);
    const counts = new PetNameCounts(pairs).countByName();
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    expect(total, 'Every projected record contributes one count').toBe(pairs.length);

    testInfo.annotations.push({
      type: 'Live sold-pet result',
      description: `${pairs.length} pairs, ${Object.keys(counts).length} distinct names, `
        + `${records.length - pairs.length} rows excluded for unusable id/name, `
        + `${pairs.filter(pet => typeof pet.id === 'string').length} ids preserved as decimal strings`,
    });

    const groupsFromResponse = Object.groupBy(
      records.filter(({ name }) => typeof name === 'string'),
      ({ name }) => name,
    );
    const responseNames = Object.keys(groupsFromResponse);
    const mismatchedNameCount = responseNames.filter(
      name => !Object.hasOwn(counts, name) || counts[name] !== groupsFromResponse[name].length,
    ).length;
    expect(mismatchedNameCount, 'Names missing or miscounted against the API response').toBe(0);
    expect(Object.keys(counts).length, 'Distinct name count matches the API response').toBe(responseNames.length);

    if (!process.env.CI) {
      const timestamp = new Date().toISOString().replaceAll(':', '-');
      const path = testInfo.outputPath(`sold-pets-${timestamp}.json`);
      await writeFile(path, JSON.stringify(pairs, null, 2) + '\n');
    }
  });
});

test('returns 404 for a unique user that was never created', async ({ request }) => {
  const response = await getUser(request, `missing-${randomUUID()}`);
  expect(response.status(), 'Missing user HTTP status').toBe(404);
});
