'use strict';

// The only API projections. rawDays/rawPlong are audit-only and never leave the database.
// Both functions take plain (lean) Animal records.

function toSummary(animal) {
  const { display } = animal.prediction;
  const { longWait, dailyCost, remainingCost, fundsRaised, needScore } = animal.pricing;
  return {
    id: String(animal._id),
    petId: animal.petId,
    name: animal.name,
    type: animal.type,
    breed: animal.breed,
    gender: animal.gender,
    ageMonths: animal.ageMonths,
    size: animal.size,
    photoUrl: animal.photoUrl,
    prediction: { display, longWait },
    pricing: { dailyCost, remainingCost, fundsRaised, needScore },
    rescuerId: String(animal.rescuerId),
    createdAt: animal.createdAt,
  };
}

function toDetail({ _id, __v, rescuerId, prediction, pricing, ...rest }) {
  const detail = {
    id: String(_id), rescuerId: String(rescuerId), ...rest, prediction: null, pricing: null,
  };
  if (pricing) detail.pricing = { ...pricing };
  if (prediction) {
    const { rawDays, rawPlong, ...safe } = prediction;
    detail.prediction = safe;
    if (safe.display?.longWait || pricing?.longWait) {
      safe.calDays = null;
      // Long-wait responses carry no day count at all, so the pricing basis is hidden too.
      if (detail.pricing) detail.pricing.costBasisDays = null;
    }
  }
  return detail;
}

module.exports = { toSummary, toDetail };
