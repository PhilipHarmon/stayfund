'use strict';

const { computePricing, suggestedTier } = require('../src/lib/pricing');

const DOG = 1;
const CAT = 2;
const base = { typeCode: DOG, sizeCode: 2, calDays: 61.3, calPlong: 0.42, fundsRaised: 0 };

function expectPricing(input, expected) {
  const actual = computePricing({ ...base, ...input });
  for (const [key, value] of Object.entries(expected)) {
    if (typeof value === 'number') expect(Math.abs(actual[key] - value)).toBeLessThanOrEqual(0.01);
    else expect(actual[key]).toBe(value);
  }
  return actual;
}

test('T-P1 medium dog, unfunded', () => {
  expectPricing({}, {
    dailyCost: 2.50, remainingCost: 153.25, needScore: 153.25, longWait: false,
  });
});

test('T-P2 extra-large dog, part funded, stored unrounded', () => {
  const actual = expectPricing({ sizeCode: 4, fundsRaised: 20 }, {
    dailyCost: 3.75, remainingCost: 229.875, needScore: 209.875, longWait: false,
  });
  expect(actual.remainingCost).toBeCloseTo(229.875, 9);
});

test('T-P3 small cat', () => {
  expectPricing({ typeCode: CAT, sizeCode: 1, calDays: 88.4, calPlong: 0.31 }, {
    dailyCost: 1.615, remainingCost: 142.766, needScore: 142.766, longWait: false,
  });
});

test('T-P4 long wait starts at exactly 0.5', () => {
  expectPricing({ calDays: 100, calPlong: 0.50, fundsRaised: 50 }, {
    remainingCost: 250, needScore: 200, longWait: true,
  });
});

test('T-P5 calDays beyond the calibrated range still prices', () => {
  expectPricing({ typeCode: CAT, sizeCode: 3, calDays: 130, calPlong: 0.31 }, {
    dailyCost: 2.375, remainingCost: 308.75, needScore: 308.75, longWait: false,
  });
});

test('T-P6 just below the long-wait boundary', () => {
  expectPricing({ calPlong: 0.4999 }, { longWait: false });
});

test('T-P7 partial funding', () => {
  expectPricing({ fundsRaised: 100 }, { remainingCost: 153.25, needScore: 53.25 });
});

test.each([
  ['size code 5', { sizeCode: 5 }],
  ['type code 3', { typeCode: 3 }],
  ['quantity 0', { quantity: 0 }],
  ['negative calDays', { calDays: -1 }],
  ['calPlong NaN', { calPlong: NaN }],
  ['non-numeric size', { sizeCode: '2' }],
  ['missing calDays', { calDays: undefined }],
])('T-P8 invalid input throws RangeError: %s', (_, change) => {
  expect(() => computePricing({ ...base, ...change })).toThrow(RangeError);
});

test.each([
  [229.875, 61.3, 50],
  [153.25, 61.3, 50],
  [40, 20, 50],
  [40, 100, 10],
  [30, 90, 10],
  [142.766, 88.4, 50],
])('T-P9 suggestedTier(%d, %d) = %d', (remainingCost, costBasisDays, tier) => {
  expect(suggestedTier(remainingCost, costBasisDays)).toBe(tier);
});

test('T-P10 size 0 ("Not sure") prices at 1.00', () => {
  expectPricing({ sizeCode: 0 }, { dailyCost: 2.50, remainingCost: 153.25 });
});

test('T-P11 quantity multiplies the daily cost', () => {
  expectPricing({ quantity: 3 }, { dailyCost: 7.50, remainingCost: 459.75, needScore: 459.75 });
});

test('T-P12 a long-wait animal is priced on the 100-day basis, not its calDays', () => {
  expectPricing({ calPlong: 0.55 }, {
    longWait: true, costBasisDays: 100, remainingCost: 250, needScore: 250,
  });
});

test('defaults: quantity 1, fundsRaised 0, costBasisDays = calDays', () => {
  const { fundsRaised, ...input } = base;
  expect(computePricing(input)).toEqual({
    dailyCost: 2.5,
    remainingCost: 2.5 * 61.3,
    fundsRaised: 0,
    needScore: 2.5 * 61.3,
    longWait: false,
    costBasisDays: 61.3,
  });
});
