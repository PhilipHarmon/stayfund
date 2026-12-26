'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Nothing listens here, so any prediction-service call would fail loudly.
process.env.PREDICT_URL = 'http://127.0.0.1:1';
process.env.JWT_SECRET = crypto.randomBytes(16).toString('hex');

const { createApp } = require('../src/app');
const { loadSeed, SEED_PATH, RESCUER } = require('../scripts/seed');
const userModel = require('../src/models/User');
const animalModel = require('../src/models/Animal');
const { computePricing } = require('../src/lib/pricing');

let mongo;
let db;
let app;
let User;
let Animal;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  db = await mongoose.createConnection(mongo.getUri()).asPromise();
  app = createApp({ db });
  User = userModel(db);
  Animal = animalModel(db);
  await Promise.all([User.init(), Animal.init()]);
});

afterAll(async () => {
  await db?.close();
  await mongo?.stop();
});

const demo = (body) => request(app).post('/api/sessions/demo').send(body);
const browse = async () => {
  const response = await request(app).get('/api/animals');
  expect(response.status).toBe(200);
  return response.body.animals;
};
const detail = (id) => request(app).get(`/api/animals/${id}`);

function expectError(response, status) {
  expect(response.status).toBe(status);
  expect(response.body).toEqual({
    error: { code: expect.any(String), message: expect.any(String) },
  });
}

// Every [key, value] pair at any depth.
function* entries(value) {
  if (value === null || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value)) {
    yield [key, item];
    yield* entries(item);
  }
}
const numericDays = (value) => [...entries(value)]
  .filter(([key, item]) => /days/i.test(key) && !/^contributionDays$/.test(key)
    && typeof item === 'number');
const rawKeys = (value) => [...entries(value)].filter(([key]) => /^raw(Days|Plong)$/i.test(key));

const SUMMARY_KEYS = ['id', 'petId', 'name', 'type', 'breed', 'gender', 'ageMonths', 'size',
  'photoUrl', 'prediction', 'pricing', 'rescuerId', 'createdAt'].sort();

async function expectRankedAndSafe(summaries) {
  const stored = await Animal.find({}).lean();
  const byId = new Map(stored.map((animal) => [String(animal._id), animal]));
  const sortKey = ({ id }) => {
    const { pricing, prediction, createdAt, petId } = byId.get(id);
    return [-pricing.needScore, -prediction.calPlong, createdAt.getTime(), petId];
  };
  for (let i = 1; i < summaries.length; i += 1) {
    const [a, b] = [sortKey(summaries[i - 1]), sortKey(summaries[i])];
    const k = a.findIndex((value, j) => value !== b[j]);
    expect(k).toBeGreaterThanOrEqual(0);
    expect(a[k] < b[k]).toBe(true);
  }
  for (const summary of summaries) {
    expect(Object.keys(summary).sort()).toEqual(SUMMARY_KEYS);
    expect(Object.keys(summary.prediction).sort()).toEqual(['display', 'longWait']);
    expect(Object.keys(summary.pricing).sort())
      .toEqual(['dailyCost', 'fundsRaised', 'needScore', 'remainingCost']);
    expect(rawKeys(summary)).toEqual([]);
    expect(summary.prediction.longWait).toBe(summary.prediction.display.longWait);
    if (summary.prediction.longWait) {
      expect(summary.prediction.display.label).toBe('100+ days');
      expect(summary.prediction.display.days).toBeNull();
      expect(numericDays(summary)).toEqual([]);
    }
  }
}

test('T-A1 health', async () => {
  const response = await request(app).get('/health');
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: 'ok' });
});

describe('demo sessions', () => {
  test.each(['donor', 'rescuer', 'admin'])('T-A2 %s: each call makes a new user', async (role) => {
    const responses = [await demo({ role }), await demo({ role })];
    for (const { status, body } of responses) {
      expect(status).toBe(200);
      expect(Object.keys(body).sort()).toEqual(['token', 'user']);
      expect(Object.keys(body.user).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'role']);
      expect(body.user.role).toBe(role);
      expect(body.user.name.toLowerCase()).toBe(`demo ${role}`);
      expect(body.user.email).toMatch(new RegExp(`^demo-${role}-[0-9a-f]{8}@stayfund\\.demo$`));
      expect((await User.findById(body.user.id)).passwordHash).toBeNull();
    }
    expect(responses[0].body.user.id).not.toBe(responses[1].body.user.id);
    expect(responses[0].body.user.email).not.toBe(responses[1].body.user.email);
  });

  test.each([
    ['superuser', { role: 'superuser' }],
    ['missing', {}],
    ['numeric', { role: 1 }],
    ['list', { role: ['donor'] }],
    ['inherited key', { role: 'constructor' }],
  ])('T-A3 invalid role: %s', async (_, body) => {
    const before = await User.countDocuments();
    expectError(await demo(body), 400);
    expect(await User.countDocuments()).toBe(before);
  });

  test('T-A3 malformed JSON gets the same envelope', async () => {
    expectError(await request(app).post('/api/sessions/demo')
      .set('Content-Type', 'application/json').send('{"role":'), 400);
  });

  test('T-A4 the seed rescuer is never issued', async () => {
    await User.create(RESCUER);
    for (const role of ['donor', 'rescuer', 'admin', RESCUER.email, RESCUER.name, 'seed-rescuer']) {
      const { body } = await demo({ role });
      expect(body.user?.email).not.toBe(RESCUER.email);
    }
    await User.deleteOne({ email: RESCUER.email });
  });

  test('T-A5 token claims match the user and last 7 days', async () => {
    const { body: { token, user } } = await demo({ role: 'rescuer' });
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    expect(claims.sub).toBe(user.id);
    expect(claims.role).toBe(user.role);
    expect(claims.exp - claims.iat).toBe(7 * 24 * 60 * 60);
  });
});

describe('animal model', () => {
  test('T-A6 ranking and partial unique indexes exist', async () => {
    const indexes = await Animal.collection.indexes();
    expect(indexes).toContainEqual(expect.objectContaining({
      key: { listed: 1, 'pricing.needScore': -1, 'prediction.calPlong': -1, createdAt: 1 },
    }));
    expect(indexes).toContainEqual(expect.objectContaining({
      key: { petId: 1 }, unique: true, partialFilterExpression: { seed: true },
    }));
  });

  test('a string calDays fails validation', async () => {
    for (const calDays of ['52', 'soon']) {
      const animal = new Animal(synthetic({ prediction: { ...estimate(), calDays } }));
      await expect(animal.validate()).rejects.toThrow(/calDays/);
    }
    await expect(new Animal(synthetic()).validate()).resolves.toBeUndefined();
  });
});

// SYNTHETIC records: invented for these tests, not listings and not seed data.
const RAW_DAYS = 77.123456;
const RAW_PLONG = 0.654321;

function estimate({ calDays = 40, calPlong = 0.2 } = {}) {
  const longWait = calPlong >= 0.5;
  const days = longWait ? null : Math.round(calDays);
  return {
    features: { Age: 3 },
    derived: { hasName: 1 },
    rawDays: RAW_DAYS,
    rawPlong: RAW_PLONG,
    calDays,
    calPlong,
    display: { longWait, label: longWait ? '100+ days' : `~${days} days`, days },
    reasons: {
      up: [{ feature: 'Age', contributionDays: 2.5, text: 'Synthetic reason.' }],
      favor: [],
      softened: false,
    },
    modelVersion: 'synthetic',
    predictedAt: new Date(),
  };
}

let serial = 0;
function synthetic({ calDays = 40, calPlong = 0.2, fundsRaised = 0, ...fields } = {}) {
  serial += 1;
  return {
    petId: `synthetic-${serial}`,
    rescuerId: new mongoose.Types.ObjectId(),
    name: 'Synthetic', type: 1, breed: 'Synthetic', gender: 1, color: 'Black',
    ageMonths: 3, size: 2, furLength: 1, fee: 0, vaccinated: 1, dewormed: 1, sterilized: 1,
    health: 1, quantity: 1, state: 41326, description: 'Synthetic test record.',
    prediction: estimate({ calDays, calPlong }),
    pricing: {
      ...computePricing({ typeCode: 1, sizeCode: 2, calDays, calPlong, fundsRaised }),
      pricedAt: new Date(),
    },
    ...fields,
  };
}

describe('controlled synthetic records', () => {
  beforeEach(() => Animal.deleteMany({}));

  test('T-A8 an empty collection returns an empty list', async () => {
    expect(await browse()).toEqual([]);
  });

  test('T-A8 adopted, unlisted and pending animals are excluded', async () => {
    await Animal.create([
      synthetic({ petId: 'shown' }),
      synthetic({ petId: 'adopted', listed: false, adoptedAt: new Date() }),
      synthetic({ petId: 'pending', prediction: null, pricing: null }),
      synthetic({ petId: 'no-prediction', prediction: null }),
      synthetic({ petId: 'no-price', pricing: null }),
    ]);
    expect((await browse()).map((animal) => animal.petId)).toEqual(['shown']);
  });

  test('T-A8 need, then calPlong, then createdAt, then petId', async () => {
    const early = new Date('2026-01-01T00:00:00Z');
    const late = new Date('2026-01-02T00:00:00Z');
    // Inserted in scrambled order; each neighbouring pair is decided by the next sort key.
    await Animal.create([
      synthetic({ petId: 'funded', calDays: 90, calPlong: 0.9, fundsRaised: 9999, createdAt: early }),
      synthetic({ petId: 'tie-b', calPlong: 0.2, createdAt: late }),
      synthetic({ petId: 'older', calPlong: 0.2, createdAt: early }),
      synthetic({ petId: 'low-need', calDays: 1, calPlong: 0.1, createdAt: early }),
      synthetic({ petId: 'tie-a', calPlong: 0.2, createdAt: late }),
      synthetic({ petId: 'riskier', calPlong: 0.6, createdAt: late }),
      synthetic({ petId: 'top-need', calDays: 80, calPlong: 0.1, createdAt: late }),
    ]);
    const animals = await browse();
    expect(animals.map((animal) => animal.petId)).toEqual(
      ['top-need', 'riskier', 'older', 'tie-a', 'tie-b', 'low-need', 'funded'],
    );
    expect(animals.at(-1).pricing.needScore).toBe(0);
    await expectRankedAndSafe(animals);
  });

  test('T-A9 long-wait detail carries no day count and no raw prediction', async () => {
    const animal = await Animal.create(synthetic({ calDays: 93.7, calPlong: 0.5 }));
    const { status, body } = await detail(animal.id);
    expect(status).toBe(200);
    expect(body.prediction).toMatchObject({
      calDays: null, calPlong: 0.5, display: { longWait: true, label: '100+ days', days: null },
    });
    expect(body.prediction.reasons.up[0]).toEqual(
      { feature: 'Age', contributionDays: 2.5, text: 'Synthetic reason.' },
    );
    expect(body.pricing).toMatchObject({ longWait: true, costBasisDays: null });
    expect(numericDays(body)).toEqual([]);
    expect(rawKeys(body)).toEqual([]);
    expect(body).toMatchObject({ id: animal.id, description: animal.description });
    // The stored record keeps what the response hides.
    expect((await Animal.findById(animal.id).lean()).prediction.calDays).toBe(93.7);
  });

  test('T-A9 ordinary detail keeps its estimate; pending detail does not fail', async () => {
    const [ready, pending] = await Animal.create([
      synthetic({ calDays: 40.4 }), synthetic({ prediction: null, pricing: null }),
    ]);
    const { body } = await detail(ready.id);
    expect(body.prediction).toMatchObject({ calDays: 40.4, display: { days: 40 } });
    expect(body.pricing.costBasisDays).toBe(40.4);
    expect((await detail(pending.id)).body).toMatchObject({ prediction: null, pricing: null });
  });

  test('no raw prediction value appears in any response, under any key', async () => {
    const animal = await Animal.create(synthetic());
    for (const body of [await browse(), (await detail(animal.id)).body]) {
      expect(body).toBeTruthy();
      const values = [...entries(body)].map(([, value]) => value);
      expect(values).not.toContain(RAW_DAYS);
      expect(values).not.toContain(RAW_PLONG);
      expect(rawKeys(body)).toEqual([]);
    }
  });

  test('T-A9 unknown and malformed ids are 404', async () => {
    expectError(await detail(new mongoose.Types.ObjectId()), 404);
    expectError(await detail('abc'), 404);
    expectError(await detail('twelve-chars'), 404);
    expectError(await request(app).get('/api/nothing-here'), 404);
  });

  test('a database failure is a 500 without internals', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    const broken = jest.spyOn(Animal, 'find').mockImplementation(() => {
      throw new Error('secret detail');
    });
    try {
      const response = await request(app).get('/api/animals');
      expectError(response, 500);
      expect(response.body.error.code).toBe('internal');
      expect(response.text).not.toContain('secret detail');
    } finally {
      broken.mockRestore();
      quiet.mockRestore();
    }
  });

  test('T-A10 reads make no outbound HTTP call', async () => {
    const animal = await Animal.create(synthetic());
    const fetched = jest.spyOn(globalThis, 'fetch');
    try {
      expect(await browse()).toHaveLength(1);
      expect((await detail(animal.id)).status).toBe(200);
      expect(fetched).not.toHaveBeenCalled();
    } finally {
      fetched.mockRestore();
    }
  });
});

const present = fs.existsSync(SEED_PATH);
const seededSuite = present ? describe : describe.skip;

seededSuite(`seeded set${present ? '' : ' [PROVISIONAL: scripts/seed.json not generated yet]'}`, () => {
  beforeAll(async () => {
    await Animal.deleteMany({});
    await loadSeed({ db });
  });

  test('T-A7 T-A10 browse returns all 60, ranked and safe', async () => {
    const animals = await browse();
    expect(animals).toHaveLength(60);
    await expectRankedAndSafe(animals);
    expect(animals.some((animal) => animal.prediction.longWait)).toBe(true);
  });

  test('T-A9 T-A10 every seeded detail is safe and has reasons', async () => {
    for (const { id, prediction } of await browse()) {
      const { status, body } = await detail(id);
      expect(status).toBe(200);
      expect(body.prediction.display).toEqual(prediction.display);
      const { up, favor } = body.prediction.reasons;
      expect(up.length + favor.length).toBeGreaterThan(0);
      expect(rawKeys(body)).toEqual([]);
      if (prediction.longWait) {
        expect(body.prediction.calDays).toBeNull();
        expect(numericDays(body)).toEqual([]);
      } else {
        expect(body.prediction.calDays).toEqual(expect.any(Number));
      }
    }
  });
});
