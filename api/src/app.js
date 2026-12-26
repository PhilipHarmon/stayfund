'use strict';

const express = require('express');
const userModel = require('./models/User');
const animalModel = require('./models/Animal');
const sessions = require('./routes/sessions');
const animals = require('./routes/animals');

const envelope = (code, message) => ({ error: { code, message } });

// db is an open (or opening) Mongoose connection.
function createApp({ db }) {
  const User = userModel(db);
  const Animal = animalModel(db);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/sessions', sessions({ User }));
  app.use('/api/animals', animals({ Animal }));

  app.use((req, res) => res.status(404).json(envelope('not_found', 'Not found')));

  // Express identifies error handlers by their four arguments.
  app.use((error, req, res, next) => {
    if (error.status >= 400 && error.status < 500) {
      // Raised by Express itself: malformed JSON, an oversized body, a bad URL.
      return res.status(error.status)
        .json(envelope('bad_request', 'The request could not be processed'));
    }
    console.error(error);
    return res.status(500).json(envelope('internal', 'Internal server error'));
  });

  return app;
}

module.exports = { createApp };
