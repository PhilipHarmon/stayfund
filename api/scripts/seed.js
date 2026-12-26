'use strict';

const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const config = require('../src/config');
const userModel = require('../src/models/User');
const animalModel = require('../src/models/Animal');
const { computePricing } = require('../src/lib/pricing');

const ROOT = path.resolve(__dirname, '../..');
const SEED_PATH = path.join(ROOT, 'scripts/seed.json');
const SEED_COUNT = 60;
const SEED_EPOCH = Date.parse('2026-01-01T00:00:00.000Z');
const RESCUER = {
  email: 'seed-rescuer@stayfund.demo',
  name: 'StayFund Seed (system)',
  role: 'rescuer',
  passwordHash: null,
};

const words = (text) => text.trim().split(/\s+/);
const leaves = (text) => Object.fromEntries(words(text).map((key) => [key, true]));

const RAW_FIELDS = `Name Type Breed1 Breed2 Gender Color1 Color2 Color3 Age MaturitySize
  FurLength Vaccinated Dewormed Sterilized Health Quantity Fee State PhotoAmt VideoAmt
  Description`;
const DISPLAY_FIELDS = `name type breed gender color ageMonths size furLength fee vaccinated
  dewormed sterilized health quantity state description`;
const REASON = leaves('feature contributionDays text');

// Appendix B allowlist: true = a value, [shape] = a list of shape, object = exactly these keys.
function seedShape() {
  const { features } = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'models/frozen_config.json'), 'utf8'),
  );
  return {
    ...leaves(`${RAW_FIELDS} ${DISPLAY_FIELDS} petId seedOrder`),
    prediction: {
      ...leaves('rawDays rawPlong calDays calPlong modelVersion predictedAt'),
      features: leaves(features.join(' ')),
      derived: leaves(
        'hasName isMixedBreed colorCount breed1Freq descUniqueRatio descHasContact',
      ),
      display: leaves('longWait label days'),
      reasons: { up: [REASON], favor: [REASON], softened: true },
    },
    pricing: leaves(
      'dailyCost remainingCost fundsRaised needScore longWait costBasisDays pricedAt',
    ),
  };
}

function checkShape(value, shape, where) {
  const isObject = value !== null && typeof value === 'object';
  if (shape === true) {
    if (isObject) throw new Error(`${where}: expected a plain value`);
  } else if (Array.isArray(shape)) {
    if (!Array.isArray(value)) throw new Error(`${where}: expected a list`);
    value.forEach((item, i) => checkShape(item, shape[0], `${where}[${i}]`));
  } else {
    if (!isObject || Array.isArray(value)) throw new Error(`${where}: expected an object`);
    const extra = Object.keys(value).filter((key) => !Object.hasOwn(shape, key));
    const missing = Object.keys(shape).filter((key) => !Object.hasOwn(value, key));
    if (extra.length) throw new Error(`${where}: keys not allowed: ${extra.join(', ')}`);
    if (missing.length) throw new Error(`${where}: missing keys: ${missing.join(', ')}`);
    Object.keys(shape).forEach((key) => checkShape(value[key], shape[key], `${where}.${key}`));
  }
}

function checkPricing(record, where) {
  const { calDays, calPlong } = record.prediction;
  const expected = computePricing({
    typeCode: record.Type, sizeCode: record.MaturitySize, quantity: record.Quantity,
    calDays, calPlong, fundsRaised: record.pricing.fundsRaised,
  });
  for (const [key, value] of Object.entries(expected)) {
    const stored = record.pricing[key];
    const agrees = typeof value === 'number'
      ? typeof stored === 'number' && Math.abs(stored - value) <= 1e-9
      : stored === value;
    if (!agrees) throw new Error(`${where}: pricing.${key} is ${stored}, expected ${value}`);
  }
}

function validateSeed(records) {
  if (!Array.isArray(records) || records.length !== SEED_COUNT) {
    throw new Error(`expected exactly ${SEED_COUNT} records`);
  }
  const shape = seedShape();
  records.forEach((record, i) => {
    const where = `record ${i} (${record?.petId})`;
    checkShape(record, shape, where);
    if (record.seedOrder !== i) throw new Error(`${where}: seedOrder is ${record.seedOrder}`);
    checkPricing(record, where);
  });
  if (new Set(records.map((record) => record.petId)).size !== SEED_COUNT) {
    throw new Error('petIds are not distinct');
  }
}

function toAnimal(record, now) {
  const display = Object.fromEntries(words(DISPLAY_FIELDS).map((key) => [key, record[key]]));
  return {
    ...display,
    petId: record.petId,
    seedOrder: record.seedOrder,
    prediction: { ...record.prediction, predictedAt: now },
    pricing: { ...record.pricing, pricedAt: now },
    photoUrl: null,
    listed: true,
    adoptedAt: null,
    seed: true,
    createdAt: new Date(SEED_EPOCH + record.seedOrder * 1000),
  };
}

async function loadSeed({ db, seedPath = SEED_PATH }) {
  const User = userModel(db);
  const Animal = animalModel(db);

  // Everything that can reject the file runs before the first write.
  const records = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  validateSeed(records);
  const now = new Date();
  const animals = records.map((record) => new Animal(toAnimal(record, now)));
  await Promise.all(animals.map((animal) => animal.validate({ pathsToSkip: ['rescuerId'] })));

  await Promise.all([User.init(), Animal.init()]);
  const rescuer = await User.findOneAndUpdate(
    { email: RESCUER.email }, { $set: RESCUER }, { upsert: true, new: true },
  );
  animals.forEach((animal) => animal.set('rescuerId', rescuer._id));
  await Animal.deleteMany({ seed: true });
  await Animal.insertMany(animals);
  return animals.length;
}

async function main() {
  config.requireEnv('MONGODB_URI');
  await mongoose.connect(config.mongoUri);
  try {
    const count = await loadSeed({ db: mongoose.connection });
    console.log(`Loaded ${count} seeded animals`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Seed load failed: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { loadSeed, validateSeed, SEED_PATH, RESCUER };
