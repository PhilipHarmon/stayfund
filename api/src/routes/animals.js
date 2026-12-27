'use strict';

const express = require('express');
const { isObjectIdOrHexString } = require('mongoose');
const { toSummary, toDetail } = require('../lib/serialize');

const BROWSABLE = { listed: true, prediction: { $ne: null }, pricing: { $ne: null } };
// petId makes the order total.
const RANKING = {
  'pricing.needScore': -1, 'prediction.calPlong': -1, createdAt: 1, petId: 1,
};

// Reads serve stored values only and never call the prediction service (spec §8.3).
module.exports = function animals({ Animal }) {
  const router = express.Router();

  router.get('/', async (req, res, next) => {
    try {
      const found = await Animal.find(BROWSABLE).sort(RANKING).lean();
      res.json({ animals: found.map(toSummary) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      const animal = isObjectIdOrHexString(id) ? await Animal.findById(id).lean() : null;
      if (!animal) {
        return res.status(404).json({ error: { code: 'not_found', message: 'Animal not found' } });
      }
      return res.json(toDetail(animal));
    } catch (error) {
      return next(error);
    }
  });

  return router;
};
