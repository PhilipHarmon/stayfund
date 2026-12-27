'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { computePricing } = require('../src/lib/pricing');

const SEED = path.join(__dirname, '../../scripts/seed.json');
const present = fs.existsSync(SEED);
const suite = present ? describe : describe.skip;

// Written out separately from the loader's allowlist so that each checks the other.
const RECORD = ['Name', 'Type', 'Breed1', 'Breed2', 'Gender', 'Color1', 'Color2', 'Color3', 'Age',
  'MaturitySize', 'FurLength', 'Vaccinated', 'Dewormed', 'Sterilized', 'Health', 'Quantity', 'Fee',
  'State', 'PhotoAmt', 'VideoAmt', 'Description',
  'petId', 'seedOrder', 'prediction', 'pricing',
  'name', 'breed', 'color', 'ageMonths', 'size', 'gender', 'furLength', 'fee', 'vaccinated',
  'dewormed', 'sterilized', 'health', 'quantity', 'state', 'description', 'type'];
const PREDICTION = ['features', 'derived', 'rawDays', 'rawPlong', 'calDays', 'calPlong', 'display',
  'reasons', 'modelVersion', 'predictedAt'];
const PRICING = ['dailyCost', 'remainingCost', 'fundsRaised', 'needScore', 'longWait',
  'costBasisDays', 'pricedAt'];
const FEATURES = ['Type', 'Breed1', 'Breed2', 'Gender', 'Color1', 'Color2', 'Color3', 'Age',
  'MaturitySize', 'FurLength', 'Vaccinated', 'Dewormed', 'Sterilized', 'Health', 'Quantity', 'Fee',
  'State', 'PhotoAmt', 'VideoAmt', 'has_name', 'is_mixed_breed', 'color_count', 'breed1_freq',
  'desc_unique_ratio', 'desc_has_contact'];
const DERIVED = ['hasName', 'isMixedBreed', 'colorCount', 'breed1Freq', 'descUniqueRatio',
  'descHasContact'];

const expectKeys = (value, keys) => expect(Object.keys(value).sort()).toEqual([...keys].sort());

suite(`seed file${present ? '' : ' [PROVISIONAL: scripts/seed.json not generated yet]'}`, () => {
  const records = present ? JSON.parse(fs.readFileSync(SEED, 'utf8')) : [];

  test('T-S1 60 records with 60 distinct petIds', () => {
    expect(records).toHaveLength(60);
    expect(new Set(records.map((r) => r.petId)).size).toBe(60);
  });

  test('T-S2 only allowlisted keys, at every depth', () => {
    for (const record of records) {
      const { prediction, pricing } = record;
      expectKeys(record, RECORD);
      expectKeys(prediction, PREDICTION);
      expectKeys(prediction.features, FEATURES);
      expectKeys(prediction.derived, DERIVED);
      expectKeys(prediction.display, ['longWait', 'label', 'days']);
      expectKeys(prediction.reasons, ['up', 'favor', 'softened']);
      for (const reason of [...prediction.reasons.up, ...prediction.reasons.favor]) {
        expectKeys(reason, ['feature', 'contributionDays', 'text']);
      }
      expectKeys(pricing, PRICING);
    }
  });

  test('T-S3 names, reasons and value ranges', () => {
    for (const { name, prediction, pricing } of records) {
      expect(name.trim()).not.toBe('');
      expect(Array.isArray(prediction.reasons.up)).toBe(true);
      expect(Array.isArray(prediction.reasons.favor)).toBe(true);
      expect(prediction.calPlong).toBeGreaterThanOrEqual(0);
      expect(prediction.calPlong).toBeLessThanOrEqual(1);
      expect(prediction.calDays).toBeGreaterThan(0);
      expect(pricing.needScore).toBeGreaterThanOrEqual(0);
    }
  });

  test('T-S4 both long-wait and shorter-wait animals are present', () => {
    expect(new Set(records.map((r) => r.pricing.longWait))).toEqual(new Set([true, false]));
  });

  test('T-S5 pricing and pipeline agree on longWait', () => {
    for (const { petId, Type, MaturitySize, Quantity, prediction } of records) {
      const { longWait } = computePricing({
        typeCode: Type, sizeCode: MaturitySize, quantity: Quantity,
        calDays: prediction.calDays, calPlong: prediction.calPlong,
      });
      expect([petId, longWait]).toEqual([petId, prediction.display.longWait]);
    }
  });
});
