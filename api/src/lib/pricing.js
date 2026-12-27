'use strict';

// Spec §6: the only runtime implementation of the pricing math.
// Daily costs are illustrative demo assumptions, not shelter-verified figures.
// Nothing here rounds; presentation rounding belongs to the web UI.

const DAILY_COST = { Dog: 2.50, Cat: 1.90 };
const SIZE_MULT = { 0: 1.00, 1: 0.85, 2: 1.00, 3: 1.25, 4: 1.50 }; // 0 = "Not sure"
const LONG_WAIT_P = 0.5;
const LONG_WAIT_BASIS_DAYS = 100;
const TYPE_NAME = { 1: 'Dog', 2: 'Cat' };
const TIERS = [5, 10, 15, 25, 50];

function requireCode(name, value, table) {
  if (!Number.isInteger(value) || !Object.hasOwn(table, value)) {
    throw new RangeError(`Invalid ${name}: ${value}`);
  }
}

function requireAmount(name, value) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Invalid ${name}: ${value}`);
  }
}

function dailyCostFor(typeCode, sizeCode, quantity = 1) {
  requireCode('typeCode', typeCode, TYPE_NAME);
  requireCode('sizeCode', sizeCode, SIZE_MULT);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError(`Invalid quantity: ${quantity}`);
  }
  return DAILY_COST[TYPE_NAME[typeCode]] * SIZE_MULT[sizeCode] * quantity;
}

function computePricing({ typeCode, sizeCode, quantity = 1, calDays, calPlong, fundsRaised = 0 }) {
  requireAmount('calDays', calDays);
  requireAmount('calPlong', calPlong);
  requireAmount('fundsRaised', fundsRaised);
  const dailyCost = dailyCostFor(typeCode, sizeCode, quantity);
  const longWait = calPlong >= LONG_WAIT_P;
  // Spec §6.2: a long-wait animal is priced on a flat basis, never on its calibrated days.
  const costBasisDays = longWait ? LONG_WAIT_BASIS_DAYS : calDays;
  const remainingCost = dailyCost * costBasisDays;
  return {
    dailyCost,
    remainingCost,
    fundsRaised,
    needScore: Math.max(0, remainingCost - fundsRaised),
    longWait,
    costBasisDays,
  };
}

function suggestedTier(remainingCost, costBasisDays) {
  requireAmount('remainingCost', remainingCost);
  requireAmount('costBasisDays', costBasisDays);
  const months = Math.max(1, Math.ceil(costBasisDays / 30));
  const suggestedMonthly = remainingCost / months;
  return TIERS.find((tier) => tier >= suggestedMonthly) ?? TIERS[TIERS.length - 1];
}

module.exports = {
  DAILY_COST, SIZE_MULT, LONG_WAIT_P, LONG_WAIT_BASIS_DAYS, TYPE_NAME, TIERS,
  dailyCostFor, computePricing, suggestedTier,
};
