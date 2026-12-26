'use strict';

const { Schema } = require('mongoose');

// Build sheet Appendix A. Numbers are strict: "52" is a type error, not a 52.
const number = (options) => ({ type: Number, cast: false, ...options });
const requiredNumber = () => number({ required: true });
const requiredString = () => ({ type: String, required: true });
const embedded = (definition) => new Schema(definition, { _id: false });

const reason = embedded({ feature: String, contributionDays: number(), text: String });

const prediction = embedded({
  features: Object,
  derived: embedded({
    hasName: number(),
    isMixedBreed: number(),
    colorCount: number(),
    breed1Freq: number(),
    descUniqueRatio: number(),
    descHasContact: number(),
  }),
  rawDays: number(), // audit only, never serialized
  rawPlong: number(), // audit only, never serialized
  calDays: number(),
  calPlong: number(),
  display: embedded({ longWait: Boolean, label: String, days: number() }),
  reasons: embedded({ up: [reason], favor: [reason], softened: Boolean }),
  modelVersion: String,
  predictedAt: Date,
});

const pricing = embedded({
  dailyCost: number(),
  remainingCost: number(),
  fundsRaised: number(),
  needScore: number(),
  longWait: Boolean,
  costBasisDays: number(),
  pricedAt: Date,
});

const animalSchema = new Schema({
  petId: requiredString(),
  rescuerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name: requiredString(),
  type: requiredNumber(),
  breed: requiredString(),
  gender: requiredNumber(),
  color: requiredString(),
  ageMonths: requiredNumber(),
  size: requiredNumber(),
  furLength: requiredNumber(),
  fee: requiredNumber(),
  vaccinated: requiredNumber(),
  dewormed: requiredNumber(),
  sterilized: requiredNumber(),
  health: requiredNumber(),
  quantity: requiredNumber(),
  state: requiredNumber(),
  photoUrl: { type: String, default: null },
  description: requiredString(),
  listed: { type: Boolean, required: true, default: true },
  adoptedAt: { type: Date, default: null },
  seed: { type: Boolean, required: true, default: false },
  seedOrder: number({ default: null }),
  prediction: { type: prediction, default: null }, // null = estimate pending (spec §8.3)
  pricing: { type: pricing, default: null },
}, { timestamps: true });

animalSchema.index({
  listed: 1, 'pricing.needScore': -1, 'prediction.calPlong': -1, createdAt: 1,
});
animalSchema.index({ petId: 1 }, { unique: true, partialFilterExpression: { seed: true } });

module.exports = (db) => db.models.Animal || db.model('Animal', animalSchema);
