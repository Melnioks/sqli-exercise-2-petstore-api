export function parseSoldPetsJson(text) {
  try {
    return JSON.parse(text, (key, value, context) => {
      if (key !== 'id' || typeof value !== 'number') return value;
      // Check the wire token before a fraction can round to a safe integer.
      if (!/^-?\d+$/.test(context.source)) return NaN;
      if (Number.isSafeInteger(value)) return value === 0 ? 0 : value;
      return BigInt(context.source);
    });
  } catch {
    throw new Error('Sold-pets response could not be read as JSON');
  }
}

export function soldPetPairs(pets) {
  const pairs = [];
  for (const pet of pets) {
    if (pet?.status !== 'sold' || typeof pet.name !== 'string' || pet.name.trim().length === 0) {
      continue;
    }

    const { id, name } = pet;
    if (Number.isSafeInteger(id)) {
      pairs.push({ id, name });
    } else if (typeof id === 'bigint' && BigInt.asIntN(64, id) === id) {
      pairs.push({ id: String(id), name });
    }
  }
  return pairs;
}

export class PetNameCounts {
  constructor(pairs) {
    this.pairs = pairs;
  }

  countByName() {
    const counts = new Map();
    for (const { name } of this.pairs) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Object.fromEntries(counts);
  }
}
