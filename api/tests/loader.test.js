'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { loadSeed, SEED_PATH, RESCUER } = require('../scripts/seed');
const { computePricing } = require('../src/lib/pricing');
const userModel = require('../src/models/User');
const animalModel = require('../src/models/Animal');

const present = fs.existsSync(SEED_PATH);
const suite = present ? describe : describe.skip;

suite(`seed loader${present ? '' : ' [PROVISIONAL: scripts/seed.json not generated yet]'}`, () => {
  let mongo;
  let db;
  let User;
  let Animal;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    db = await mongoose.createConnection(mongo.getUri()).asPromise();
    User = userModel(db);
    Animal = animalModel(db);
  });

  afterAll(async () => {
    await db?.close();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Animal.deleteMany({})]);
    await loadSeed({ db });
  });

  const seeded = (sort) => Animal.find({ seed: true }).sort(sort).lean();

  test('T-L1 60 animals owned by the single seed rescuer', async () => {
    const rescuers = await User.find({ email: RESCUER.email });
    expect(rescuers).toHaveLength(1);
    expect(rescuers[0].passwordHash).toBeNull();
    const animals = await seeded({ seedOrder: 1 });
    expect(animals).toHaveLength(60);
    expect(new Set(animals.map((a) => String(a.rescuerId)))).toEqual(new Set([rescuers[0].id]));
  });

  test('T-L2 stored pricing matches the pricing library', async () => {
    for (const { type, size, quantity, prediction, pricing } of await seeded({ seedOrder: 1 })) {
      const expected = computePricing({
        typeCode: type, sizeCode: size, quantity,
        calDays: prediction.calDays, calPlong: prediction.calPlong,
        fundsRaised: pricing.fundsRaised,
      });
      expect(pricing.longWait).toBe(expected.longWait);
      for (const key of ['dailyCost', 'remainingCost', 'fundsRaised', 'needScore', 'costBasisDays']) {
        expect(Math.abs(pricing[key] - expected[key])).toBeLessThanOrEqual(1e-9);
      }
    }
  });

  test('T-L3 reseeding changes nothing else and repeats exactly', async () => {
    const demo = await User.create({
      name: 'Demo Donor', email: 'demo-donor-00000000@stayfund.demo', role: 'donor',
    });
    const { _id, __v, ...copy } = (await seeded({ seedOrder: 1 }))[0];
    const own = await Animal.create({
      ...copy, petId: 'synthetic-user-animal', rescuerId: demo._id, seed: false, seedOrder: null,
    });
    const snapshot = async () => ({
      animals: (await seeded({ seedOrder: 1 })).map(({ petId, pricing: { pricedAt, ...rest } }) => (
        { petId, ...rest })),
      own: await Animal.findById(own._id).lean(),
      demo: await User.findById(demo._id).lean(),
      demoUsers: await User.countDocuments({ email: /^demo-/ }),
      users: await User.countDocuments(),
    });
    const before = await snapshot();
    expect(before.animals).toHaveLength(60);
    expect(before.own).not.toBeNull();
    await loadSeed({ db });
    expect(await snapshot()).toEqual(before);
  });

  test('T-L4 createdAt order is seedOrder order', async () => {
    const animals = await seeded({ createdAt: 1 });
    expect(animals.map((a) => a.seedOrder)).toEqual([...Array(60).keys()]);
    expect(animals[59].createdAt.toISOString()).toBe('2026-01-01T00:00:59.000Z');
  });

  test('T-L5 a corrupt file aborts before anything is written', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stayfund-'));
    const seedPath = path.join(dir, 'seed.json');
    try {
      const records = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
      records[30].pricing.needScore += 1;
      fs.writeFileSync(seedPath, JSON.stringify(records));
      const before = await seeded({ seedOrder: 1 });
      await expect(loadSeed({ db, seedPath })).rejects.toThrow(/needScore/);
      expect(await seeded({ seedOrder: 1 })).toEqual(before);
    } finally {
      fs.rmSync(dir, { recursive: true });
    }
  });
});
