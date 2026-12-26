'use strict';

const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');

const NAMES = { donor: 'Demo Donor', rescuer: 'Demo Rescuer', admin: 'Demo Admin' };
const MAX_ATTEMPTS = 5;

// Every call makes its own user, so visitors never share a demo identity.
async function createDemoUser(User, role) {
  for (let attempt = 1; ; attempt += 1) {
    const suffix = crypto.randomBytes(4).toString('hex');
    try {
      return await User.create({
        name: NAMES[role], email: `demo-${role}-${suffix}@stayfund.demo`, role, passwordHash: null,
      });
    } catch (error) {
      if (error.code !== 11000 || attempt === MAX_ATTEMPTS) throw error;
    }
  }
}

module.exports = function sessions({ User }) {
  const router = express.Router();

  router.post('/demo', async (req, res, next) => {
    try {
      const role = req.body?.role;
      if (typeof role !== 'string' || !Object.hasOwn(NAMES, role)) {
        return res.status(400).json({
          error: { code: 'invalid_role', message: 'role must be donor, rescuer or admin' },
        });
      }
      const user = await createDemoUser(User, role);
      const id = String(user._id);
      const token = jwt.sign({ sub: id, role: user.role }, config.jwtSecret, { expiresIn: '7d' });
      return res.json({
        token,
        user: {
          id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
};
